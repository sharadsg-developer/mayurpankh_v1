"""MayurPankh FastAPI backend service.

Run locally:
    uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any, Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.hotels_catalog import JAIPUR_HOTELS

load_dotenv()

AVIATIONSTACK_API_KEY = os.getenv("AVIATIONSTACK_API_KEY", "").strip()
APP_URL = os.getenv("APP_URL", "").strip()

FlightCategory = Literal["jaipur", "delhi", "mumbai", "bengaluru", "hyderabad", "all"]
HotelCategory = Literal["jaipur", "delhi", "mumbai", "udaipur", "all"]
FlightDirection = Literal["arrivals", "departures", "all"]

FLIGHT_IATA_MAP: dict[str, str] = {
    "jaipur": "JAI",
    "delhi": "DEL",
    "mumbai": "BOM",
    "bengaluru": "BLR",
    "hyderabad": "HYD",
    "all": "",
}

HOTEL_CITY_MAP: dict[str, str] = {
    "jaipur": "Jaipur",
    "delhi": "Delhi",
    "mumbai": "Mumbai",
    "udaipur": "Udaipur",
    "all": "",
}

ALLOWED_ORIGINS = [
    origin
    for origin in [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        APP_URL,
    ]
    if origin
]


class FlightEndpoint(BaseModel):
    airport: str = ""
    iata: str = "---"
    terminal: str | None = None
    gate: str | None = None
    baggage: str | None = None
    scheduled: str | None = None
    estimated: str | None = None
    delay: int | None = None


class FlightAirline(BaseModel):
    name: str = "Unknown Airline"
    iata: str = ""


class FlightMeta(BaseModel):
    iata: str
    icao: str = ""
    number: str = ""


class FlightRecord(BaseModel):
    flight_status: str = "unknown"
    flight_date: str | None = None
    airline: FlightAirline
    flight: FlightMeta
    departure: FlightEndpoint
    arrival: FlightEndpoint
    aircraft: dict[str, Any] = Field(default_factory=dict)
    live: dict[str, Any] | None = None


class FlightsResponse(BaseModel):
    category: str
    direction: str
    source: str
    count: int
    fetched_at: str
    flights: list[FlightRecord]


class HotelRecord(BaseModel):
    id: str
    name: str
    city: str
    neighborhood: str
    address: str | None = None
    star_rating: float | None = None
    guest_rating: float | None = None
    review_count: int | None = None
    price_per_night: float | None = None
    currency: str = "INR"
    distance_from_airport_km: float | None = None
    amenities: list[str] = Field(default_factory=list)
    availability: Literal["available", "limited", "sold_out", "check_rates"] = "check_rates"
    room_type: str | None = None
    image_url: str | None = None
    booking_url: str | None = None
    description: str | None = None


class HotelsResponse(BaseModel):
    category: str
    city: str
    source: str
    count: int
    fetched_at: str
    hotels: list[HotelRecord]


app = FastAPI(
    title="MayurPankh Aviation & Hospitality API",
    version="1.0.0",
    description="FastAPI backend serving Mumbai-Jaipur live flights and Jaipur hotels for MayurPankh.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["Accept", "Content-Type", "Authorization"],
)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _fetch_aviationstack_flights(
    category: FlightCategory,
    direction: FlightDirection,
    limit: int = 40,
) -> list[FlightRecord]:
    if not AVIATIONSTACK_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="AVIATIONSTACK_API_KEY is not configured in the FastAPI server environment.",
        )

    params: dict[str, str | int] = {
        "access_key": AVIATIONSTACK_API_KEY,
        "limit": limit,
    }
    iata = FLIGHT_IATA_MAP[category]
    if category == "jaipur" and direction == "arrivals":
        params["dep_iata"] = "BOM"
        params["arr_iata"] = "JAI"
    elif iata:
        if direction == "departures":
            params["dep_iata"] = iata
        else:
            params["arr_iata"] = iata

    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.get("https://api.aviationstack.com/v1/flights", params=params)
            response.raise_for_status()
        except httpx.HTTPError:
            response = await client.get("http://api.aviationstack.com/v1/flights", params=params)
            response.raise_for_status()

    payload = response.json()
    if isinstance(payload, dict) and payload.get("error"):
        err_msg = payload["error"].get("message", "AviationStack API returned an error.")
        raise HTTPException(status_code=502, detail=str(err_msg))

    raw_items = payload.get("data", []) if isinstance(payload, dict) else []
    records: list[FlightRecord] = []
    for idx, item in enumerate(raw_items):
        if not isinstance(item, dict):
            continue
        flight_obj = item.get("flight") or {}
        airline_obj = item.get("airline") or {}
        dep_obj = item.get("departure") or {}
        arr_obj = item.get("arrival") or {}
        flight_iata = str(flight_obj.get("iata") or flight_obj.get("number") or f"FL-{idx + 1}")
        records.append(
            FlightRecord(
                flight_status=str(item.get("flight_status") or "unknown"),
                flight_date=item.get("flight_date"),
                airline=FlightAirline(
                    name=str(airline_obj.get("name") or "Unknown Airline"),
                    iata=str(airline_obj.get("iata") or ""),
                ),
                flight=FlightMeta(
                    iata=flight_iata,
                    icao=str(flight_obj.get("icao") or ""),
                    number=str(flight_obj.get("number") or ""),
                ),
                departure=FlightEndpoint(
                    airport=str(dep_obj.get("airport") or ""),
                    iata=str(dep_obj.get("iata") or "---"),
                    terminal=dep_obj.get("terminal"),
                    gate=dep_obj.get("gate"),
                    scheduled=dep_obj.get("scheduled"),
                    estimated=dep_obj.get("estimated") or dep_obj.get("actual"),
                    delay=dep_obj.get("delay"),
                ),
                arrival=FlightEndpoint(
                    airport=str(arr_obj.get("airport") or ""),
                    iata=str(arr_obj.get("iata") or "---"),
                    terminal=arr_obj.get("terminal"),
                    gate=arr_obj.get("gate"),
                    baggage=arr_obj.get("baggage"),
                    scheduled=arr_obj.get("scheduled"),
                    estimated=arr_obj.get("estimated") or arr_obj.get("actual"),
                    delay=arr_obj.get("delay"),
                ),
                aircraft=item.get("aircraft") or {},
                live=item.get("live"),
            )
        )
    return records


@app.get("/")
async def dashboard_root() -> dict[str, Any]:
    return {
        "service": "MayurPankh FastAPI",
        "status": "running",
        "routes": {
            "health": "/health",
            "mumbai_jaipur_flights": "/mumbai-jaipur",
            "flights_by_category": "/api/flights/{category}",
            "jaipur_hotels": "/api/hotels/jaipur",
            "hotels_by_category": "/api/hotels/{category}",
            "openapi_docs": "/docs",
        },
        "timestamp": _utc_now_iso(),
    }


@app.get("/health")
async def health_check() -> dict[str, Any]:
    return {
        "status": "healthy",
        "aviationstack_configured": bool(AVIATIONSTACK_API_KEY),
        "timestamp": _utc_now_iso(),
    }


@app.get("/mumbai-jaipur", response_model=FlightsResponse)
async def mumbai_jaipur_flights(
    direction: FlightDirection = Query(default="arrivals"),
    limit: int = Query(default=40, ge=1, le=100),
) -> FlightsResponse:
    flights = await _fetch_aviationstack_flights("jaipur", direction, limit)
    return FlightsResponse(
        category="jaipur",
        direction=direction,
        source="aviationstack",
        count=len(flights),
        fetched_at=_utc_now_iso(),
        flights=flights,
    )


@app.get("/api/flights", response_model=FlightsResponse)
@app.get("/api/flights/{category}", response_model=FlightsResponse)
@app.get("/flights/{category}", response_model=FlightsResponse)
async def flights_by_category(
    category: FlightCategory = "jaipur",
    direction: FlightDirection = Query(default="arrivals"),
    limit: int = Query(default=40, ge=1, le=100),
) -> FlightsResponse:
    flights = await _fetch_aviationstack_flights(category, direction, limit)
    return FlightsResponse(
        category=category,
        direction=direction,
        source="aviationstack",
        count=len(flights),
        fetched_at=_utc_now_iso(),
        flights=flights,
    )


@app.get("/api/hotels", response_model=HotelsResponse)
@app.get("/api/hotels/{category}", response_model=HotelsResponse)
async def hotels_by_category(category: HotelCategory = "jaipur") -> HotelsResponse:
    """Serve the local hotel catalogue immediately; no OpenStreetMap/Overpass calls."""
    city = HOTEL_CITY_MAP[category] or "All Cities"
    hotels = JAIPUR_HOTELS if category in ("jaipur", "all") else []
    return HotelsResponse(
        category=category,
        city=city,
        source="local_catalog",
        count=len(hotels),
        fetched_at=_utc_now_iso(),
        hotels=[HotelRecord(**hotel) for hotel in hotels],
    )
