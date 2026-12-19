import { ArrowRight, Building2, Plane, RefreshCw } from 'lucide-react';
import type { FlightCategory, HealthApiResponse, HotelCategory } from '../types';

interface OverviewPageProps {
  health: HealthApiResponse | null;
  checkingHealth: boolean;
  onRefreshHealth: () => void;
  onOpenFlights: (category: FlightCategory, autoFetch?: boolean) => void;
  onOpenHotels: (category: HotelCategory, autoFetch?: boolean) => void;
}

const HERO_IMG = '/src/assets/images/hero_aviation_sky_1797649821265.jpg';
const JAIPUR_AIR_IMG = '/src/assets/images/jaipur_airport_approach_1797649820871.jpg';
const JAIPUR_HOTEL_IMG = '/src/assets/images/jaipur_heritage_hotel_1797649818925.jpg';

const ROUTE_CORRIDORS: Array<{
  code: string;
  city: string;
  subtitle: string;
  flightCat: FlightCategory;
  hotelCat?: HotelCategory;
}> = [
  {
    code: 'JAI',
    city: 'Jaipur',
    subtitle: 'International Airport & Pink City stays',
    flightCat: 'jaipur',
    hotelCat: 'jaipur',
  },
  {
    code: 'DEL',
    city: 'New Delhi',
    subtitle: 'Indira Gandhi Intl & Aerocity',
    flightCat: 'delhi',
    hotelCat: 'delhi',
  },
  {
    code: 'BOM',
    city: 'Mumbai',
    subtitle: 'Chhatrapati Shivaji Maharaj Intl',
    flightCat: 'mumbai',
    hotelCat: 'mumbai',
  },
  {
    code: 'BLR',
    city: 'Bengaluru',
    subtitle: 'Kempegowda International',
    flightCat: 'bengaluru',
  },
];

export function OverviewPage({
  health,
  checkingHealth,
  onRefreshHealth,
  onOpenFlights,
  onOpenHotels,
}: OverviewPageProps) {
  return (
    <div className="space-y-16 pb-20">
      {/* Hero Split */}
      <section className="mx-auto max-w-[1200px] px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium text-[#0E7490]">
              Aviation &amp; Hospitality Live Portal
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-[#0F172A]">
              Live flights and curated stays across Jaipur
            </h1>
            <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-[#475569]">
              MayurPankh connects directly to your <span className="font-mono text-sm text-[#0F172A]">localhost:8000</span> service and AviationStack to pull arrivals, departures, and Jaipur hotels in a calm, bright workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenFlights('jaipur', true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0E7490] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C6076] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7490]"
              >
                <Plane className="h-4 w-4" aria-hidden="true" />
                <span>Fetch Jaipur Flights</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenHotels('jaipur', true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7490]"
              >
                <Building2 className="h-4 w-4 text-[#0E7490]" aria-hidden="true" />
                <span>Fetch Jaipur Hotels</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-64 overflow-hidden rounded-xl border border-[#E2E8F0] bg-gradient-to-br from-[#E0F2FE] via-[#F1F5F9] to-[#FFFFFF] sm:h-80 lg:h-full lg:min-h-[380px]">
              <img
                src={HERO_IMG}
                alt="Commercial airliner ascending above sunlit clouds against a clear bright sky"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/70 via-slate-900/25 to-transparent p-5">
                <p className="text-xs font-medium text-sky-100">
                  AviationStack &amp; localhost:8000 Bridge
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  Real-time arrivals, departures, and stay availability
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column corridor strip below the hero split */}
        <div className="mt-10 grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          {ROUTE_CORRIDORS.map((corridor, idx) => (
            <button
              key={corridor.code}
              type="button"
              onClick={() => onOpenFlights(corridor.flightCat, true)}
              className={`group flex cursor-pointer flex-col items-start p-5 text-left transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0E7490] ${
                idx > 0 ? 'lg:border-l lg:border-[#E2E8F0]' : ''
              } ${idx === 1 ? 'sm:border-l sm:border-[#E2E8F0]' : ''} ${
                idx === 2 ? 'sm:border-t sm:border-[#E2E8F0] lg:border-t-0' : ''
              } ${idx === 3 ? 'sm:border-l sm:border-t sm:border-[#E2E8F0] lg:border-t-0' : ''}`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="font-mono text-sm font-semibold tabular-nums text-[#0E7490]">
                  {corridor.code}
                </span>
                <ArrowRight
                  className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0E7490]"
                  aria-hidden="true"
                />
              </div>
              <span className="mt-2 font-display text-base font-semibold text-[#0F172A]">
                {corridor.city}
              </span>
              <span className="mt-1 text-xs leading-snug text-[#64748B]">
                {corridor.subtitle}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Jaipur Dual Section */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Jaipur Live Spotlight
            </h2>
            <p className="mt-1.5 text-sm text-[#475569]">
              Dedicated category presets for Jaipur International Airport (JAI) and Pink City hotels.
            </p>
          </div>
          <p className="text-xs text-[#64748B] tabular-nums">
            Category · Jaipur (JAI)
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {/* Flights Card */}
          <article className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="relative h-56 bg-gradient-to-br from-[#E0F2FE] to-[#F1F5F9]">
              <img
                src={JAIPUR_AIR_IMG}
                alt="Golden morning aerial view of Jaipur city skyline and Aravalli hills"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <p className="text-xs text-[#64748B]">
                Flights Live · BOM → JAI Sector
              </p>
              <h3 className="mt-1.5 font-display text-xl font-semibold text-[#0F172A]">
                Mumbai–Jaipur Flights
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-[#475569]">
                Inspect live Mumbai–Jaipur arrivals, terminal gates, baggage belts, schedule delays, and aircraft telemetry routed through your localhost:8000 gateway or AviationStack.
              </p>
              <div className="mt-6 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                <span className="font-mono text-xs tabular-nums text-[#64748B]">
                  /mumbai-jaipur
                </span>
                <button
                  type="button"
                  onClick={() => onOpenFlights('jaipur', true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#0E7490] transition-colors hover:text-[#0C6076] whitespace-nowrap shrink-0"
                >
                  <span>Open Flights</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>

          {/* Hotels Card */}
          <article className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="relative h-56 bg-gradient-to-br from-[#F1F5F9] to-[#E0F2FE]">
              <img
                src={JAIPUR_HOTEL_IMG}
                alt="Sunlit heritage courtyard hotel in Jaipur with marble arches and reflecting pool"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <p className="text-xs text-[#64748B]">
                Hotels Live · Pink City
              </p>
              <h3 className="mt-1.5 font-display text-xl font-semibold text-[#0F172A]">
                Hotels in Jaipur
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-[#475569]">
                Browse heritage palaces, airport transit hotels, and boutique terraces fetched straight from your localhost:8000 hotel endpoints with pricing and distance from JAI.
              </p>
              <div className="mt-6 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                <span className="font-mono text-xs tabular-nums text-[#64748B]">
                  /api/hotels/jaipur
                </span>
                <button
                  type="button"
                  onClick={() => onOpenHotels('jaipur', true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#0E7490] transition-colors hover:text-[#0C6076] whitespace-nowrap shrink-0"
                >
                  <span>Open Hotels</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Live Connection Summary */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 rounded-xl border border-[#E2E8F0] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Main Dashboard · localhost:8000
            </h2>
            <p className="text-sm text-[#475569]">
              {checkingHealth
                ? 'Checking reachability of 127.0.0.1:8000 (/mumbai-jaipur & /api/hotels/jaipur) and AviationStack server key…'
                : health
                  ? `${health.localhostBaseUrl} is ${
                      health.localhostReachable
                        ? `reachable${health.localhostLatencyMs !== null ? ` (${health.localhostLatencyMs} ms)` : ''}`
                        : `not reachable right now${health.localhostHttpStatus !== null ? ` (HTTP ${health.localhostHttpStatus})` : ''}`
                    } · AviationStack server key is ${
                      health.aviationStackConfigured ? 'configured' : 'not set'
                    }`
                  : 'Run a quick check to inspect your live backend connection.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={checkingHealth}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{checkingHealth ? 'Checking…' : 'Check Connection'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
