"""Python client helper for the MayurPankh FastAPI service."""

from __future__ import annotations

import os
from typing import Any

import requests

API_BASE_URL = "http://127.0.0.1:8000"
LOCAL_API_BEARER_TOKEN = os.getenv("LOCAL_API_BEARER_TOKEN", "").strip()


def _build_headers() -> dict[str, str]:
    headers: dict[str, str] = {}
    if LOCAL_API_BEARER_TOKEN:
        headers["Authorization"] = f"Bearer {LOCAL_API_BEARER_TOKEN}"
    return headers


def fetch_jaipur_hotels() -> dict[str, Any]:
    url = "http://127.0.0.1:8000/api/hotels/jaipur"

    headers = _build_headers()
    response = requests.get(
        url,
        headers=headers,
        timeout=30,
    )

    response.raise_for_status()
    hotel_data = response.json()
    return hotel_data


def fetch_mumbai_jaipur_flights() -> dict[str, Any]:
    headers = _build_headers()
    response = requests.get(
        f"{API_BASE_URL}/mumbai-jaipur",
        headers=headers,
        timeout=30,
    )
    response.raise_for_status()
    flight_data = response.json()
    return flight_data


if __name__ == "__main__":
    hotel_data = fetch_jaipur_hotels()
    print("Hotels found:", hotel_data["count"])
