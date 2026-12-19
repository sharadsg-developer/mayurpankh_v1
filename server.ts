import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  DataSourcePreference,
  FlightCategory,
  FlightDirection,
  FlightRecord,
  FlightsApiResponse,
  HealthApiResponse,
  HotelCategory,
  HotelRecord,
  HotelsApiResponse,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const RAW_LOCAL_BASE = (process.env.LOCAL_API_BASE_URL || 'http://127.0.0.1:8000').trim();
const LOCAL_API_BEARER_TOKEN = (process.env.LOCAL_API_BEARER_TOKEN || '').trim();
const AVIATIONSTACK_API_KEY = (process.env.AVIATIONSTACK_API_KEY || '').trim();

function validateLocalBaseUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'http://127.0.0.1:8000';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return 'http://127.0.0.1:8000';
  }
}

const LOCAL_API_BASE = validateLocalBaseUrl(RAW_LOCAL_BASE);

const FLIGHT_CATEGORY_META: Record<FlightCategory, { city: string; iata: string }> = {
  jaipur: { city: 'Jaipur', iata: 'JAI' },
  delhi: { city: 'Delhi', iata: 'DEL' },
  mumbai: { city: 'Mumbai', iata: 'BOM' },
  bengaluru: { city: 'Bengaluru', iata: 'BLR' },
  hyderabad: { city: 'Hyderabad', iata: 'HYD' },
  all: { city: '', iata: '' },
};

const HOTEL_CATEGORY_META: Record<HotelCategory, { city: string }> = {
  jaipur: { city: 'Jaipur' },
  delhi: { city: 'Delhi' },
  mumbai: { city: 'Mumbai' },
  udaipur: { city: 'Udaipur' },
  all: { city: '' },
};

const VALID_FLIGHT_CATEGORIES = new Set<string>(Object.keys(FLIGHT_CATEGORY_META));
const VALID_HOTEL_CATEGORIES = new Set<string>(Object.keys(HOTEL_CATEGORY_META));
const VALID_DIRECTIONS = new Set<string>(['arrivals', 'departures', 'all']);
const VALID_SOURCES = new Set<string>(['auto', 'localhost', 'aviationstack']);

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const CACHE_TTL_MS = 3_000;
const flightsCache = new Map<string, CacheEntry<FlightsApiResponse>>();
const hotelsCache = new Map<string, CacheEntry<HotelsApiResponse>>();

function asSafeString(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return fallback;
}

function asNullableString(val: unknown): string | null {
  const s = asSafeString(val, '');
  return s.length > 0 ? s : null;
}

function asNullableNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const direct = Number(val);
    if (Number.isFinite(direct)) return direct;
    const cleaned = val.replace(/[,₹$€£\s]/g, '').match(/-?\d+(\.\d+)?/);
    if (cleaned) {
      const parsed = Number(cleaned[0]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function sanitizeHttpUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeFlightStatus(raw: unknown, delayMin: number | null): FlightRecord['status'] {
  const s = asSafeString(raw, '').toLowerCase();
  if (s.includes('cancel')) return 'cancelled';
  if (s.includes('divert')) return 'diverted';
  if (s.includes('incident')) return 'incident';
  if (s.includes('land') || s.includes('arriv')) return 'landed';
  if (s.includes('active') || s.includes('air') || s.includes('en-route') || s.includes('enroute')) {
    return delayMin && delayMin >= 15 ? 'delayed' : 'active';
  }
  if (s.includes('delay')) return 'delayed';
  if (s.includes('sched') || s.includes('on time') || s.includes('ontime')) {
    return delayMin && delayMin >= 15 ? 'delayed' : 'scheduled';
  }
  return 'unknown';
}

function extractArray(payload: unknown, candidateKeys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const key of candidateKeys) {
      if (Array.isArray(obj[key])) {
        return obj[key] as unknown[];
      }
    }
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      const nested = obj.data as Record<string, unknown>;
      for (const key of candidateKeys) {
        if (Array.isArray(nested[key])) {
          return nested[key] as unknown[];
        }
      }
    }
  }
  return [];
}

function normalizeFlight(item: unknown, idx: number): FlightRecord | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  const flightObj = (raw.flight && typeof raw.flight === 'object' ? raw.flight : {}) as Record<string, unknown>;
  const airlineObj = (raw.airline && typeof raw.airline === 'object' ? raw.airline : {}) as Record<string, unknown>;
  const depObj = (raw.departure && typeof raw.departure === 'object' ? raw.departure : {}) as Record<string, unknown>;
  const arrObj = (raw.arrival && typeof raw.arrival === 'object' ? raw.arrival : {}) as Record<string, unknown>;
  const aircraftObj = (raw.aircraft && typeof raw.aircraft === 'object' ? raw.aircraft : {}) as Record<string, unknown>;
  const liveObj = (raw.live && typeof raw.live === 'object' ? raw.live : {}) as Record<string, unknown>;

  const flightNumber =
    asSafeString(flightObj.iata) ||
    asSafeString(flightObj.number) ||
    asSafeString(raw.flight_iata) ||
    asSafeString(raw.flight_number) ||
    asSafeString(raw.flightNumber) ||
    asSafeString(raw.number) ||
    `FL-${idx + 1}`;

  const flightIcao =
    asSafeString(flightObj.icao) ||
    asSafeString(raw.flight_icao) ||
    asSafeString(raw.flightIcao) ||
    '';

  const airlineName =
    asSafeString(airlineObj.name) ||
    asSafeString(raw.airline_name) ||
    asSafeString(raw.airlineName) ||
    (typeof raw.airline === 'string' ? raw.airline.trim() : '') ||
    'Unknown Airline';

  const airlineIata =
    asSafeString(airlineObj.iata) ||
    asSafeString(raw.airline_iata) ||
    flightNumber.replace(/[0-9]/g, '').slice(0, 2) ||
    '';

  const depDelay = asNullableNumber(depObj.delay ?? raw.departure_delay ?? raw.departureDelay);
  const arrDelay = asNullableNumber(arrObj.delay ?? raw.arrival_delay ?? raw.arrivalDelay);
  const maxDelay = Math.max(depDelay ?? 0, arrDelay ?? 0) || null;

  const status = normalizeFlightStatus(raw.flight_status ?? raw.status, maxDelay);

  return {
    id: `${flightNumber}-${asSafeString(raw.flight_date ?? raw.date, 'live')}-${idx}`,
    flightNumber,
    flightIcao,
    airlineName,
    airlineIata,
    status,
    departureAirport:
      asSafeString(depObj.airport) ||
      asSafeString(raw.departure_airport) ||
      asSafeString(raw.origin_airport) ||
      asSafeString(raw.from) ||
      'Departure Airport',
    departureIata:
      asSafeString(depObj.iata) ||
      asSafeString(raw.departure_iata) ||
      asSafeString(raw.origin) ||
      '---',
    departureTerminal: asNullableString(depObj.terminal ?? raw.departure_terminal),
    departureGate: asNullableString(depObj.gate ?? raw.departure_gate),
    departureScheduled: asNullableString(depObj.scheduled ?? raw.departure_scheduled ?? raw.departure_time),
    departureEstimated: asNullableString(depObj.estimated ?? depObj.actual ?? raw.departure_estimated),
    departureDelayMin: depDelay,
    arrivalAirport:
      asSafeString(arrObj.airport) ||
      asSafeString(raw.arrival_airport) ||
      asSafeString(raw.destination_airport) ||
      asSafeString(raw.to) ||
      'Arrival Airport',
    arrivalIata:
      asSafeString(arrObj.iata) ||
      asSafeString(raw.arrival_iata) ||
      asSafeString(raw.destination) ||
      '---',
    arrivalTerminal: asNullableString(arrObj.terminal ?? raw.arrival_terminal),
    arrivalGate: asNullableString(arrObj.gate ?? raw.arrival_gate),
    arrivalBaggage: asNullableString(arrObj.baggage ?? raw.arrival_baggage),
    arrivalScheduled: asNullableString(arrObj.scheduled ?? raw.arrival_scheduled ?? raw.arrival_time),
    arrivalEstimated: asNullableString(arrObj.estimated ?? arrObj.actual ?? raw.arrival_estimated),
    arrivalDelayMin: arrDelay,
    aircraftRegistration: asNullableString(aircraftObj.registration ?? raw.registration),
    aircraftIata: asNullableString(aircraftObj.iata ?? aircraftObj.icao ?? raw.aircraft_type),
    altitudeMeters: asNullableNumber(liveObj.altitude ?? raw.altitude),
    speedKmh: asNullableNumber(liveObj.speed_horizontal ?? raw.speed),
    directionDeg: asNullableNumber(liveObj.direction ?? raw.heading),
    isLive: Boolean(raw.live && typeof raw.live === 'object' && !liveObj.is_ground) || status === 'active',
    date: asNullableString(raw.flight_date ?? raw.date),
  };
}

function normalizeHotelAvailability(raw: unknown): HotelRecord['availability'] {
  const s = asSafeString(raw, '').toLowerCase();
  if (s.includes('sold') || s.includes('unavail') || s.includes('full')) return 'sold_out';
  if (s.includes('limit') || s.includes('few') || s.includes('last')) return 'limited';
  if (s.includes('avail') || s.includes('open') || s === 'true') return 'available';
  return 'check_rates';
}

function normalizeHotel(item: unknown, idx: number, fallbackCity: string): HotelRecord | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  const name =
    asSafeString(raw.name) ||
    asSafeString(raw.hotel_name) ||
    asSafeString(raw.hotelName) ||
    asSafeString(raw.title);
  if (!name) return null;

  const rawAmenities = raw.amenities ?? raw.facilities ?? raw.features;
  const amenities = Array.isArray(rawAmenities)
    ? rawAmenities.map((a) => asSafeString(a)).filter(Boolean).slice(0, 8)
    : typeof rawAmenities === 'string'
      ? rawAmenities.split(',').map((a) => a.trim()).filter(Boolean).slice(0, 8)
      : [];

  return {
    id: asSafeString(raw.id ?? raw.hotel_id ?? `hotel-${idx}`),
    name,
    city: asSafeString(raw.city ?? raw.location_city, fallbackCity || 'Jaipur'),
    neighborhood:
      asSafeString(raw.neighborhood ?? raw.area ?? raw.district ?? raw.locality) ||
      fallbackCity ||
      'City Center',
    address: asNullableString(raw.address),
    starRating: asNullableNumber(raw.star_rating ?? raw.stars ?? raw.starRating),
    guestRating: asNullableNumber(raw.guest_rating ?? raw.rating ?? raw.score ?? raw.review_score),
    reviewCount: asNullableNumber(raw.review_count ?? raw.reviews ?? raw.reviewCount),
    pricePerNight: asNullableNumber(
      raw.price_per_night ?? raw.pricePerNight ?? raw.price ?? raw.rate ?? raw.nightly_rate
    ),
    currency: asSafeString(raw.currency, 'INR'),
    distanceFromAirportKm: asNullableNumber(
      raw.distance_from_airport_km ?? raw.distance_from_airport ?? raw.airport_distance_km
    ),
    amenities,
    availability: normalizeHotelAvailability(raw.availability ?? raw.status ?? raw.available),
    roomType: asNullableString(raw.room_type ?? raw.roomType),
    imageUrl: sanitizeHttpUrl(raw.image_url ?? raw.imageUrl ?? raw.image ?? raw.thumbnail),
    bookingUrl: sanitizeHttpUrl(raw.booking_url ?? raw.bookingUrl ?? raw.url ?? raw.link),
    description: asNullableString(raw.description ?? raw.summary),
  };
}

class UpstreamHttpError extends Error {
  status: number;
  constructor(status: number, message?: string) {
    super(message || `HTTP ${status}`);
    this.status = status;
  }
}

async function readFastApiDetail(res: globalThis.Response): Promise<string | null> {
  try {
    const body = (await res.json()) as Record<string, unknown>;
    if (typeof body.detail === 'string' && body.detail.trim()) return body.detail.trim();
    if (typeof body.error === 'string' && body.error.trim()) return body.error.trim();
  } catch {
    // Non-JSON error body
  }
  return null;
}

function buildLocalHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (LOCAL_API_BEARER_TOKEN) {
    headers.Authorization = `Bearer ${LOCAL_API_BEARER_TOKEN}`;
  }
  return headers;
}

async function fetchJsonFast(url: string, timeoutMs = 2400): Promise<unknown> {
  const isLocal = url.startsWith(LOCAL_API_BASE);
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json', ...(isLocal ? buildLocalHeaders() : {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const detail = await readFastApiDetail(res);
    throw new UpstreamHttpError(res.status, detail ? `HTTP ${res.status}: ${detail}` : `HTTP ${res.status}`);
  }
  const text = await res.text();
  return JSON.parse(text) as unknown;
}

async function raceEndpoints(
  urls: string[],
  candidateKeys: string[],
  timeoutMs = 2400
): Promise<{
  payload: unknown;
  url: string;
}> {
  const attempts = urls.map(async (url) => {
    const payload = await fetchJsonFast(url, timeoutMs);
    const items = extractArray(payload, candidateKeys);
    if (items.length === 0 && !Array.isArray(payload) && !(payload && typeof payload === 'object')) {
      throw new Error('Empty payload');
    }
    return { payload, url, count: items.length };
  });

  const results = await Promise.allSettled(attempts);
  const fulfilled = results
    .filter((r): r is PromiseFulfilledResult<{ payload: unknown; url: string; count: number }> => r.status === 'fulfilled')
    .sort((a, b) => b.value.count - a.value.count);

  if (fulfilled.length > 0) {
    return { payload: fulfilled[0].value.payload, url: fulfilled[0].value.url };
  }

  let lastStatus: number | null = null;
  for (const r of results) {
    if (r.status === 'rejected' && r.reason instanceof UpstreamHttpError) {
      lastStatus = r.reason.status;
    }
  }
  if (lastStatus !== null) {
    throw new UpstreamHttpError(lastStatus, `HTTP ${lastStatus}`);
  }
  throw new Error('All localhost:8000 candidate endpoints failed');
}

async function fetchFromAviationStack(
  iata: string,
  direction: FlightDirection,
  limit = 40
): Promise<{ flights: FlightRecord[]; endpointLabel: string }> {
  if (!AVIATIONSTACK_API_KEY) {
    throw new Error('AVIATIONSTACK_API_KEY is not configured');
  }

  const params = new URLSearchParams();
  params.set('access_key', AVIATIONSTACK_API_KEY);
  params.set('limit', String(limit));
  if (iata) {
    if (iata === 'JAI' && direction === 'arrivals') {
      params.set('dep_iata', 'BOM');
      params.set('arr_iata', 'JAI');
    } else if (direction === 'departures') {
      params.set('dep_iata', iata);
    } else {
      params.set('arr_iata', iata);
    }
  }

  const qs = params.toString();
  const httpsUrl = `https://api.aviationstack.com/v1/flights?${qs}`;
  const httpUrl = `http://api.aviationstack.com/v1/flights?${qs}`;

  let payload: unknown;
  try {
    payload = await fetchJsonFast(httpsUrl, 4500);
  } catch {
    payload = await fetchJsonFast(httpUrl, 4500);
  }

  if (payload && typeof payload === 'object' && 'error' in (payload as Record<string, unknown>)) {
    const errObj = (payload as Record<string, unknown>).error as Record<string, unknown> | undefined;
    throw new Error(asSafeString(errObj?.message, 'AviationStack API error'));
  }

  const arr = extractArray(payload, ['data', 'flights']);
  const flights = arr.map((item, idx) => normalizeFlight(item, idx)).filter((f): f is FlightRecord => f !== null);
  return {
    flights,
    endpointLabel: `api.aviationstack.com/v1/flights${
      iata
        ? iata === 'JAI' && direction === 'arrivals'
          ? '?dep_iata=BOM&arr_iata=JAI'
          : `?${direction === 'departures' ? 'dep_iata' : 'arr_iata'}=${iata}`
        : ''
    }`,
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (_req: Request, res: Response) => {
  const start = Date.now();
  let reachable = false;
  let httpStatus: number | null = null;
  let latencyMs: number | null = null;

  const probes = ['/api/hotels/jaipur', '/mumbai-jaipur', '/'];
  const settled = await Promise.allSettled(
    probes.map(async (probePath) => {
      const r = await fetch(`${LOCAL_API_BASE}${probePath}`, {
        headers: { Accept: 'application/json', ...buildLocalHeaders() },
        signal: AbortSignal.timeout(5000),
      });
      return r.status;
    })
  );

  for (const s of settled) {
    if (s.status === 'fulfilled') {
      const code = s.value;
      if (httpStatus === null) httpStatus = code;
      if (code >= 200 && code < 400) {
        reachable = true;
        httpStatus = code;
        latencyMs = Date.now() - start;
        break;
      }
    }
  }

  const response: HealthApiResponse = {
    localhostBaseUrl: LOCAL_API_BASE,
    localhostReachable: reachable,
    localhostHttpStatus: httpStatus,
    localhostLatencyMs: latencyMs,
    aviationStackConfigured: AVIATIONSTACK_API_KEY.length > 0,
    checkedAt: new Date().toISOString(),
  };
  res.json(response);
});


app.get('/api/local-debug', async (_req: Request, res: Response) => {
  const startedAt = Date.now();
  const target = `${LOCAL_API_BASE}/api/hotels/jaipur`;
  try {
    const upstream = await fetch(target, {
      method: 'GET',
      headers: { Accept: 'application/json', ...buildLocalHeaders() },
      signal: AbortSignal.timeout(8000),
    });
    const body = await upstream.text();
    let preview = body.slice(0, 500);
    try {
      preview = JSON.stringify(JSON.parse(body)).slice(0, 500);
    } catch {
      // Keep a short plain-text preview for non-JSON responses.
    }
    res.status(200).json({
      ok: upstream.ok,
      target,
      upstreamStatus: upstream.status,
      bearerTokenConfigured: LOCAL_API_BEARER_TOKEN.length > 0,
      elapsedMs: Date.now() - startedAt,
      responsePreview: preview,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    res.status(200).json({
      ok: false,
      target,
      bearerTokenConfigured: LOCAL_API_BEARER_TOKEN.length > 0,
      elapsedMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : 'Unknown upstream error',
      checkedAt: new Date().toISOString(),
    });
  }
});

app.get('/api/flights', async (req: Request, res: Response) => {
  const start = Date.now();
  const rawCategory = asSafeString(req.query.category, 'jaipur').toLowerCase();
  const rawDirection = asSafeString(req.query.direction, 'arrivals').toLowerCase();
  const rawSource = asSafeString(req.query.source, 'auto').toLowerCase();
  const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

  const category: FlightCategory = VALID_FLIGHT_CATEGORIES.has(rawCategory)
    ? (rawCategory as FlightCategory)
    : 'jaipur';
  const direction: FlightDirection = VALID_DIRECTIONS.has(rawDirection)
    ? (rawDirection as FlightDirection)
    : 'arrivals';
  const source: DataSourcePreference = VALID_SOURCES.has(rawSource)
    ? (rawSource as DataSourcePreference)
    : 'auto';

  const cacheKey = `${category}:${direction}:${source}`;
  if (!refresh) {
    const cached = flightsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        ...cached.data,
        cached: true,
        durationMs: Date.now() - start,
      });
      return;
    }
  }

  const meta = FLIGHT_CATEGORY_META[category];
  const iataParam = direction === 'departures' ? 'dep_iata' : 'arr_iata';
  const candidateUrls: string[] = [];

  if (category === 'all') {
    candidateUrls.push(
      `${LOCAL_API_BASE}/mumbai-jaipur`,
      `${LOCAL_API_BASE}/flights`,
      `${LOCAL_API_BASE}/api/flights`
    );
  } else if (category === 'jaipur') {
    candidateUrls.push(
      `${LOCAL_API_BASE}/mumbai-jaipur`,
      `${LOCAL_API_BASE}/flights/jaipur`,
      `${LOCAL_API_BASE}/flights?${iataParam}=JAI`,
      `${LOCAL_API_BASE}/api/flights?${iataParam}=JAI`
    );
  } else {
    candidateUrls.push(
      `${LOCAL_API_BASE}/flights/${encodeURIComponent(category)}`,
      `${LOCAL_API_BASE}/api/flights/${encodeURIComponent(category)}`,
      `${LOCAL_API_BASE}/flights?${iataParam}=${encodeURIComponent(meta.iata)}`,
      `${LOCAL_API_BASE}/api/flights?${iataParam}=${encodeURIComponent(meta.iata)}`
    );
  }

  const endpointsTried: string[] = [];
  let localhostReachable = false;
  let localhostHttpStatus: number | null = null;

  if (source !== 'aviationstack') {
    endpointsTried.push(...candidateUrls);
    try {
      const flightKeys = ['flights', 'data', 'results', 'items', 'records'];
      const result = await raceEndpoints(candidateUrls, flightKeys, 2000);
      localhostReachable = true;
      localhostHttpStatus = 200;
      const items = extractArray(result.payload, flightKeys);
      let flights = items
        .map((item, idx) => normalizeFlight(item, idx))
        .filter((f): f is FlightRecord => f !== null);

      if (category !== 'all' && flights.length > 0 && direction !== 'all') {
        const filtered = flights.filter((f) => {
          const targetIata = meta.iata.toUpperCase();
          return direction === 'arrivals'
            ? f.arrivalIata.toUpperCase() === targetIata || f.arrivalAirport.toLowerCase().includes(meta.city.toLowerCase())
            : f.departureIata.toUpperCase() === targetIata || f.departureAirport.toLowerCase().includes(meta.city.toLowerCase());
        });
        if (filtered.length > 0) {
          flights = filtered;
        }
      }

      const payload: FlightsApiResponse = {
        flights,
        category,
        direction,
        sourceUsed: 'localhost:8000',
        localhostReachable: true,
        localhostHttpStatus: 200,
        aviationStackConfigured: AVIATIONSTACK_API_KEY.length > 0,
        endpointsTried,
        fetchedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        message: `Fetched live data from ${result.url}`,
      };
      flightsCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: payload });
      res.json(payload);
      return;
    } catch (err) {
      localhostReachable = false;
      if (err instanceof UpstreamHttpError) {
        localhostHttpStatus = err.status;
      }
    }
  }

  if ((source === 'auto' || source === 'aviationstack') && AVIATIONSTACK_API_KEY.length > 0) {
    try {
      const asResult = await fetchFromAviationStack(meta.iata, direction, 40);
      endpointsTried.push(asResult.endpointLabel);
      const payload: FlightsApiResponse = {
        flights: asResult.flights,
        category,
        direction,
        sourceUsed: 'aviationstack',
        localhostReachable,
        localhostHttpStatus,
        aviationStackConfigured: true,
        endpointsTried,
        fetchedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        message: `Fetched live data directly from AviationStack (${meta.iata || 'All routes'}).`,
      };
      flightsCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: payload });
      res.json(payload);
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AviationStack request failed';
      res.json({
        flights: [],
        category,
        direction,
        sourceUsed: 'none',
        localhostReachable,
        localhostHttpStatus,
        aviationStackConfigured: true,
        endpointsTried,
        fetchedAt: new Date().toISOString(),
        durationMs: Date.now() - start,
        error: `AviationStack error: ${message}`,
      } satisfies FlightsApiResponse);
      return;
    }
  }

  res.json({
    flights: [],
    category,
    direction,
    sourceUsed: 'none',
    localhostReachable: false,
    localhostHttpStatus,
    aviationStackConfigured: AVIATIONSTACK_API_KEY.length > 0,
    endpointsTried,
    fetchedAt: new Date().toISOString(),
    durationMs: Date.now() - start,
    error:
      source === 'aviationstack'
        ? 'AVIATIONSTACK_API_KEY is not configured on the server. Add it in Secrets or connect localhost:8000.'
        : `Could not reach ${LOCAL_API_BASE}${localhostHttpStatus !== null ? ` (HTTP ${localhostHttpStatus})` : ''} from the server. Start your localhost:8000 service or configure AVIATIONSTACK_API_KEY.`,
  } satisfies FlightsApiResponse);
});

app.get('/api/hotels', async (req: Request, res: Response) => {
  const start = Date.now();
  const rawCategory = asSafeString(req.query.category, 'jaipur').toLowerCase();
  const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

  const category: HotelCategory = VALID_HOTEL_CATEGORIES.has(rawCategory)
    ? (rawCategory as HotelCategory)
    : 'jaipur';

  const cacheKey = `${category}`;
  if (!refresh) {
    const cached = hotelsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        ...cached.data,
        cached: true,
        durationMs: Date.now() - start,
      });
      return;
    }
  }

  const meta = HOTEL_CATEGORY_META[category];
  const hotelUrl =
    category === 'all'
      ? `${LOCAL_API_BASE}/api/hotels`
      : `${LOCAL_API_BASE}/api/hotels/${encodeURIComponent(category)}`;
  const endpointsTried = [hotelUrl];

  try {
    const hotelKeys = ['hotels', 'data', 'results', 'items', 'records', 'listings', 'properties'];
    const response = await fetch(hotelUrl, {
      method: 'GET',
      headers: { Accept: 'application/json', ...buildLocalHeaders() },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const detail = await readFastApiDetail(response);
      throw new UpstreamHttpError(
        response.status,
        detail ? `HTTP ${response.status}: ${detail}` : `HTTP ${response.status}`
      );
    }
    const hotelData = (await response.json()) as unknown;
    const items = extractArray(hotelData, hotelKeys);
    let hotels = items
      .map((item, idx) => normalizeHotel(item, idx, meta.city))
      .filter((h): h is HotelRecord => h !== null);

    if (category !== 'all' && hotels.length > 0) {
      const filtered = hotels.filter((h) => h.city.toLowerCase().includes(meta.city.toLowerCase()));
      if (filtered.length > 0) {
        hotels = filtered;
      }
    }

    const payload: HotelsApiResponse = {
      hotels,
      category,
      sourceUsed: 'localhost:8000',
      localhostReachable: true,
      localhostHttpStatus: response.status,
      endpointsTried,
      fetchedAt: new Date().toISOString(),
      durationMs: Date.now() - start,
      message: `Fetched live data from ${hotelUrl}`,
    };
    hotelsCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: payload });
    res.json(payload);
  } catch (err) {
    const httpStatus = err instanceof UpstreamHttpError ? err.status : null;
    const errDetail = err instanceof UpstreamHttpError ? err.message : null;
    res.json({
      hotels: [],
      category,
      sourceUsed: 'none',
      localhostReachable: false,
      localhostHttpStatus: httpStatus,
      endpointsTried,
      fetchedAt: new Date().toISOString(),
      durationMs: Date.now() - start,
      error: `Request to ${hotelUrl} failed${errDetail ? ` (${errDetail})` : ''}. Ensure your FastAPI service is running at ${LOCAL_API_BASE}.`,
    } satisfies HotelsApiResponse);
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MayurPankh server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MayurPankh server:', err);
  process.exit(1);
});
