export type AppPage = 'overview' | 'flights' | 'hotels';

export type FlightCategory = 'jaipur' | 'delhi' | 'mumbai' | 'bengaluru' | 'hyderabad' | 'all';
export type HotelCategory = 'jaipur' | 'delhi' | 'mumbai' | 'udaipur' | 'all';

export type DataSourcePreference = 'auto' | 'localhost' | 'aviationstack';
export type FlightDirection = 'arrivals' | 'departures' | 'all';

export interface FlightRecord {
  id: string;
  flightNumber: string;
  flightIcao: string;
  airlineName: string;
  airlineIata: string;
  status: 'active' | 'scheduled' | 'landed' | 'cancelled' | 'incident' | 'diverted' | 'delayed' | 'unknown';
  departureAirport: string;
  departureIata: string;
  departureTerminal: string | null;
  departureGate: string | null;
  departureScheduled: string | null;
  departureEstimated: string | null;
  departureDelayMin: number | null;
  arrivalAirport: string;
  arrivalIata: string;
  arrivalTerminal: string | null;
  arrivalGate: string | null;
  arrivalBaggage: string | null;
  arrivalScheduled: string | null;
  arrivalEstimated: string | null;
  arrivalDelayMin: number | null;
  aircraftRegistration: string | null;
  aircraftIata: string | null;
  altitudeMeters: number | null;
  speedKmh: number | null;
  directionDeg: number | null;
  isLive: boolean;
  date: string | null;
}

export interface HotelRecord {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  address: string | null;
  starRating: number | null;
  guestRating: number | null;
  reviewCount: number | null;
  pricePerNight: number | null;
  currency: string;
  distanceFromAirportKm: number | null;
  amenities: string[];
  availability: 'available' | 'limited' | 'sold_out' | 'check_rates';
  roomType: string | null;
  imageUrl: string | null;
  bookingUrl: string | null;
  description: string | null;
}

export interface FlightsApiResponse {
  flights: FlightRecord[];
  category: FlightCategory;
  direction: FlightDirection;
  sourceUsed: 'localhost:8000' | 'localhost:8000 (browser)' | 'aviationstack' | 'none';
  localhostReachable: boolean;
  localhostHttpStatus?: number | null;
  aviationStackConfigured: boolean;
  endpointsTried: string[];
  fetchedAt: string;
  durationMs: number;
  cached?: boolean;
  message?: string;
  error?: string;
}

export interface HotelsApiResponse {
  hotels: HotelRecord[];
  category: HotelCategory;
  sourceUsed: 'localhost:8000' | 'localhost:8000 (browser)' | 'none';
  localhostReachable: boolean;
  localhostHttpStatus?: number | null;
  endpointsTried: string[];
  fetchedAt: string;
  durationMs: number;
  cached?: boolean;
  message?: string;
  error?: string;
}

export interface HealthApiResponse {
  localhostBaseUrl: string;
  localhostReachable: boolean;
  localhostHttpStatus: number | null;
  localhostLatencyMs: number | null;
  aviationStackConfigured: boolean;
  checkedAt: string;
}

export const FLIGHT_CATEGORIES: Array<{
  id: FlightCategory;
  label: string;
  city: string;
  iata: string;
  airportName: string;
}> = [
  { id: 'jaipur', label: 'Jaipur', city: 'Jaipur', iata: 'JAI', airportName: 'Jaipur International Airport' },
  { id: 'delhi', label: 'Delhi', city: 'New Delhi', iata: 'DEL', airportName: 'Indira Gandhi International' },
  { id: 'mumbai', label: 'Mumbai', city: 'Mumbai', iata: 'BOM', airportName: 'Chhatrapati Shivaji Maharaj Intl' },
  { id: 'bengaluru', label: 'Bengaluru', city: 'Bengaluru', iata: 'BLR', airportName: 'Kempegowda International' },
  { id: 'hyderabad', label: 'Hyderabad', city: 'Hyderabad', iata: 'HYD', airportName: 'Rajiv Gandhi International' },
  { id: 'all', label: 'All India', city: 'All Routes', iata: 'ALL', airportName: 'All active AviationStack sectors' },
];

export const HOTEL_CATEGORIES: Array<{
  id: HotelCategory;
  label: string;
  city: string;
  airportCode: string;
  tagline: string;
}> = [
  { id: 'jaipur', label: 'Jaipur', city: 'Jaipur', airportCode: 'JAI', tagline: 'Heritage palaces, Malviya Nagar & Civil Lines stays' },
  { id: 'delhi', label: 'Delhi', city: 'New Delhi', airportCode: 'DEL', tagline: 'Aerocity transit hotels & Lutyens residences' },
  { id: 'mumbai', label: 'Mumbai', city: 'Mumbai', airportCode: 'BOM', tagline: 'Bandra, Sahar Airport & Marine Drive properties' },
  { id: 'udaipur', label: 'Udaipur', city: 'Udaipur', airportCode: 'UDR', tagline: 'Lakeside retreats & Aravalli valley resorts' },
  { id: 'all', label: 'All Cities', city: 'All Cities', airportCode: 'ALL', tagline: 'Full catalog returned by localhost:8000' },
];
