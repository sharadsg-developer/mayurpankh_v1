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
} from '../types';

const FLIGHT_IATA: Record<FlightCategory, string> = {
  jaipur: 'JAI',
  delhi: 'DEL',
  mumbai: 'BOM',
  bengaluru: 'BLR',
  hyderabad: 'HYD',
  all: '',
};

const HOTEL_CITY: Record<HotelCategory, string> = {
  jaipur: 'Jaipur',
  delhi: 'Delhi',
  mumbai: 'Mumbai',
  udaipur: 'Udaipur',
  all: '',
};

function safeStr(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return fallback;
}

function safeNullStr(val: unknown): string | null {
  const s = safeStr(val, '');
  return s.length > 0 ? s : null;
}

function safeNullNum(val: unknown): number | null {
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

export function sanitizeHttpUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function extractArray(payload: unknown, keys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const k of keys) {
      if (Array.isArray(obj[k])) return obj[k] as unknown[];
    }
  }
  return [];
}

function normalizeClientFlight(item: unknown, idx: number): FlightRecord | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  const flightObj = (raw.flight && typeof raw.flight === 'object' ? raw.flight : {}) as Record<string, unknown>;
  const airlineObj = (raw.airline && typeof raw.airline === 'object' ? raw.airline : {}) as Record<string, unknown>;
  const depObj = (raw.departure && typeof raw.departure === 'object' ? raw.departure : {}) as Record<string, unknown>;
  const arrObj = (raw.arrival && typeof raw.arrival === 'object' ? raw.arrival : {}) as Record<string, unknown>;
  const aircraftObj = (raw.aircraft && typeof raw.aircraft === 'object' ? raw.aircraft : {}) as Record<string, unknown>;
  const liveObj = (raw.live && typeof raw.live === 'object' ? raw.live : {}) as Record<string, unknown>;

  const flightNumber =
    safeStr(flightObj.iata) ||
    safeStr(flightObj.number) ||
    safeStr(raw.flight_iata) ||
    safeStr(raw.flight_number) ||
    safeStr(raw.flightNumber) ||
    `FL-${idx + 1}`;

  const rawStatus = safeStr(raw.flight_status ?? raw.status, '').toLowerCase();
  const depDelay = safeNullNum(depObj.delay ?? raw.departure_delay);
  const arrDelay = safeNullNum(arrObj.delay ?? raw.arrival_delay);
  const maxDelay = Math.max(depDelay ?? 0, arrDelay ?? 0) || null;

  let status: FlightRecord['status'] = 'unknown';
  if (rawStatus.includes('cancel')) status = 'cancelled';
  else if (rawStatus.includes('divert')) status = 'diverted';
  else if (rawStatus.includes('land') || rawStatus.includes('arriv')) status = 'landed';
  else if (rawStatus.includes('delay')) status = 'delayed';
  else if (rawStatus.includes('active') || rawStatus.includes('air')) status = maxDelay && maxDelay >= 15 ? 'delayed' : 'active';
  else if (rawStatus.includes('sched') || rawStatus.includes('on time')) status = maxDelay && maxDelay >= 15 ? 'delayed' : 'scheduled';

  return {
    id: `${flightNumber}-${idx}`,
    flightNumber,
    flightIcao: safeStr(flightObj.icao ?? raw.flight_icao),
    airlineName: safeStr(airlineObj.name ?? raw.airline_name ?? (typeof raw.airline === 'string' ? raw.airline : ''), 'Unknown Airline'),
    airlineIata: safeStr(airlineObj.iata ?? raw.airline_iata),
    status,
    departureAirport: safeStr(depObj.airport ?? raw.departure_airport ?? raw.from, 'Departure Airport'),
    departureIata: safeStr(depObj.iata ?? raw.departure_iata ?? raw.origin, '---'),
    departureTerminal: safeNullStr(depObj.terminal ?? raw.departure_terminal),
    departureGate: safeNullStr(depObj.gate ?? raw.departure_gate),
    departureScheduled: safeNullStr(depObj.scheduled ?? raw.departure_scheduled),
    departureEstimated: safeNullStr(depObj.estimated ?? depObj.actual ?? raw.departure_estimated),
    departureDelayMin: depDelay,
    arrivalAirport: safeStr(arrObj.airport ?? raw.arrival_airport ?? raw.to, 'Arrival Airport'),
    arrivalIata: safeStr(arrObj.iata ?? raw.arrival_iata ?? raw.destination, '---'),
    arrivalTerminal: safeNullStr(arrObj.terminal ?? raw.arrival_terminal),
    arrivalGate: safeNullStr(arrObj.gate ?? raw.arrival_gate),
    arrivalBaggage: safeNullStr(arrObj.baggage ?? raw.arrival_baggage),
    arrivalScheduled: safeNullStr(arrObj.scheduled ?? raw.arrival_scheduled),
    arrivalEstimated: safeNullStr(arrObj.estimated ?? arrObj.actual ?? raw.arrival_estimated),
    arrivalDelayMin: arrDelay,
    aircraftRegistration: safeNullStr(aircraftObj.registration ?? raw.registration),
    aircraftIata: safeNullStr(aircraftObj.iata ?? raw.aircraft_type),
    altitudeMeters: safeNullNum(liveObj.altitude ?? raw.altitude),
    speedKmh: safeNullNum(liveObj.speed_horizontal ?? raw.speed),
    directionDeg: safeNullNum(liveObj.direction ?? raw.heading),
    isLive: status === 'active',
    date: safeNullStr(raw.flight_date ?? raw.date),
  };
}

function normalizeClientHotel(item: unknown, idx: number, fallbackCity: string): HotelRecord | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  const name = safeStr(raw.name ?? raw.hotel_name ?? raw.hotelName ?? raw.title);
  if (!name) return null;

  const rawAmenities = raw.amenities ?? raw.facilities ?? raw.features;
  const amenities = Array.isArray(rawAmenities)
    ? rawAmenities.map((a) => safeStr(a)).filter(Boolean).slice(0, 8)
    : typeof rawAmenities === 'string'
      ? rawAmenities.split(',').map((a) => a.trim()).filter(Boolean).slice(0, 8)
      : [];

  const av = safeStr(raw.availability ?? raw.status, '').toLowerCase();
  let availability: HotelRecord['availability'] = 'check_rates';
  if (av.includes('sold') || av.includes('full')) availability = 'sold_out';
  else if (av.includes('limit') || av.includes('few')) availability = 'limited';
  else if (av.includes('avail') || av.includes('open') || av === 'true') availability = 'available';

  return {
    id: safeStr(raw.id ?? raw.hotel_id, `hotel-${idx}`),
    name,
    city: safeStr(raw.city, fallbackCity || 'Jaipur'),
    neighborhood: safeStr(raw.neighborhood ?? raw.area ?? raw.locality, fallbackCity || 'City Center'),
    address: safeNullStr(raw.address),
    starRating: safeNullNum(raw.star_rating ?? raw.stars),
    guestRating: safeNullNum(raw.guest_rating ?? raw.rating ?? raw.score),
    reviewCount: safeNullNum(raw.review_count ?? raw.reviews),
    pricePerNight: safeNullNum(raw.price_per_night ?? raw.price ?? raw.rate),
    currency: safeStr(raw.currency, 'INR'),
    distanceFromAirportKm: safeNullNum(raw.distance_from_airport_km ?? raw.distance_from_airport),
    amenities,
    availability,
    roomType: safeNullStr(raw.room_type),
    imageUrl: sanitizeHttpUrl(raw.image_url ?? raw.image ?? raw.thumbnail),
    bookingUrl: sanitizeHttpUrl(raw.booking_url ?? raw.url ?? raw.link),
    description: safeNullStr(raw.description ?? raw.summary),
  };
}

async function tryBrowserLocalhostFlights(
  category: FlightCategory,
  direction: FlightDirection
): Promise<FlightRecord[] | null> {
  const iata = FLIGHT_IATA[category];
  const iataParam = direction === 'departures' ? 'dep_iata' : 'arr_iata';
  const urls =
    category === 'all'
      ? ['http://localhost:8000/mumbai-jaipur', 'http://localhost:8000/flights', 'http://localhost:8000/api/flights']
      : category === 'jaipur'
        ? [
            'http://localhost:8000/mumbai-jaipur',
            'http://localhost:8000/flights/jaipur',
            `http://localhost:8000/flights?${iataParam}=JAI`,
          ]
        : [
            `http://localhost:8000/flights/${encodeURIComponent(category)}`,
            `http://localhost:8000/flights?${iataParam}=${encodeURIComponent(iata)}`,
            `http://localhost:8000/api/flights?${iataParam}=${encodeURIComponent(iata)}`,
          ];

  const settled = await Promise.allSettled(
    urls.map(async (url) => {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (!res.ok) throw new Error('bad status');
      return (await res.json()) as unknown;
    })
  );

  for (const s of settled) {
    if (s.status === 'fulfilled') {
      const arr = extractArray(s.value, ['flights', 'data', 'results', 'items', 'records']);
      return arr.map((item, idx) => normalizeClientFlight(item, idx)).filter((f): f is FlightRecord => f !== null);
    }
  }
  return null;
}

async function tryBrowserLocalhostHotels(category: HotelCategory): Promise<HotelRecord[] | null> {
  const city = HOTEL_CITY[category];
  const url =
    category === 'all'
      ? 'http://127.0.0.1:8000/api/hotels'
      : `http://127.0.0.1:8000/api/hotels/${encodeURIComponent(category)}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      return null;
    }
    const hotelData = (await response.json()) as unknown;
    const arr = extractArray(hotelData, ['hotels', 'data', 'results', 'items', 'records', 'listings', 'properties']);
    return arr.map((item, idx) => normalizeClientHotel(item, idx, city)).filter((h): h is HotelRecord => h !== null);
  } catch {
    return null;
  }
}

export async function fetchHealthStatus(): Promise<HealthApiResponse> {
  const res = await fetch('/api/health', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Health check unavailable');
  }
  return (await res.json()) as HealthApiResponse;
}

export async function fetchLiveFlights(params: {
  category: FlightCategory;
  direction: FlightDirection;
  source: DataSourcePreference;
  refresh?: boolean;
}): Promise<FlightsApiResponse> {
  const qs = new URLSearchParams({
    category: params.category,
    direction: params.direction,
    source: params.source,
    ...(params.refresh ? { refresh: '1' } : {}),
  });

  const started = Date.now();
  const res = await fetch(`/api/flights?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Server proxy returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as FlightsApiResponse;

  // If server proxy couldn't reach localhost:8000, attempt direct browser fetch to local port 8000
  if (data.sourceUsed === 'none' && params.source !== 'aviationstack') {
    const browserFlights = await tryBrowserLocalhostFlights(params.category, params.direction);
    if (browserFlights !== null) {
      return {
        ...data,
        flights: browserFlights,
        sourceUsed: 'localhost:8000 (browser)',
        localhostReachable: true,
        error: undefined,
        durationMs: Date.now() - started,
        message: 'Fetched directly from http://localhost:8000 in your browser.',
      };
    }
  }

  return data;
}

export async function fetchLiveHotels(params: {
  category: HotelCategory;
  refresh?: boolean;
}): Promise<HotelsApiResponse> {
  const qs = new URLSearchParams({
    category: params.category,
    ...(params.refresh ? { refresh: '1' } : {}),
  });

  const started = Date.now();
  const res = await fetch(`/api/hotels?${qs.toString()}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Server proxy returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as HotelsApiResponse;

  if (data.sourceUsed === 'none') {
    const browserHotels = await tryBrowserLocalhostHotels(params.category);
    if (browserHotels !== null) {
      return {
        ...data,
        hotels: browserHotels,
        sourceUsed: 'localhost:8000 (browser)',
        localhostReachable: true,
        error: undefined,
        durationMs: Date.now() - started,
        message: 'Fetched directly from http://localhost:8000 in your browser.',
      };
    }
  }

  return data;
}

export function formatFlightTime(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso.length > 10 ? iso.slice(11, 16) : iso;
  }
  return parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatPrice(amount: number | null, currency: string): string {
  if (amount === null) return 'Check rates';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString('en-IN')}`;
  }
}

export function formatUpdatedAgo(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}
