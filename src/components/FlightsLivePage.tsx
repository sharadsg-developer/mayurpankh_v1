import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Plane,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  FLIGHT_CATEGORIES,
  type DataSourcePreference,
  type FlightCategory,
  type FlightDirection,
  type FlightRecord,
  type FlightsApiResponse,
} from '../types';
import { fetchLiveFlights, formatFlightTime, formatUpdatedAgo } from '../services/api';

interface FlightsLivePageProps {
  selectedCategory: FlightCategory;
  onSelectCategory: (cat: FlightCategory) => void;
  autoFetchSignal: number;
  onOpenHotels: (city: 'jaipur' | 'delhi' | 'mumbai' | 'udaipur' | 'all') => void;
}

const JAIPUR_BANNER = '/src/assets/images/jaipur_airport_approach_1797649820871.jpg';

const STATUS_META: Record<
  FlightRecord['status'],
  { label: string; colorClass: string }
> = {
  active: { label: 'In Flight', colorClass: 'text-[#0E7490]' },
  landed: { label: 'Landed', colorClass: 'text-[#15803D]' },
  scheduled: { label: 'Scheduled', colorClass: 'text-[#475569]' },
  delayed: { label: 'Delayed', colorClass: 'text-[#B45309]' },
  cancelled: { label: 'Cancelled', colorClass: 'text-[#B91C1C]' },
  diverted: { label: 'Diverted', colorClass: 'text-[#B91C1C]' },
  incident: { label: 'Alert', colorClass: 'text-[#B91C1C]' },
  unknown: { label: 'Pending', colorClass: 'text-[#64748B]' },
};

export function FlightsLivePage({
  selectedCategory,
  onSelectCategory,
  autoFetchSignal,
  onOpenHotels,
}: FlightsLivePageProps) {
  const [direction, setDirection] = useState<FlightDirection>('arrivals');
  const [sourcePref, setSourcePref] = useState<DataSourcePreference>('auto');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'scheduled' | 'landed' | 'delayed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<FlightsApiResponse | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [autoRefreshSec, setAutoRefreshSec] = useState<0 | 15 | 30>(0);

  const activeCategoryMeta = useMemo(
    () => FLIGHT_CATEGORIES.find((c) => c.id === selectedCategory) ?? FLIGHT_CATEGORIES[0],
    [selectedCategory]
  );

  const handleFetch = async (
    categoryOverride: FlightCategory = selectedCategory,
    directionOverride: FlightDirection = direction,
    sourceOverride: DataSourcePreference = sourcePref,
    refresh = true
  ) => {
    setLoading(true);
    setRequestError(null);
    setExpandedId(null);
    try {
      const data = await fetchLiveFlights({
        category: categoryOverride,
        direction: directionOverride,
        source: sourceOverride,
        refresh,
      });
      setResponse(data);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'Unable to fetch live flights right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoFetchSignal > 0) {
      void handleFetch(selectedCategory, direction, sourcePref, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFetchSignal]);

  useEffect(() => {
    if (autoRefreshSec === 0) return;
    const id = window.setInterval(() => {
      void handleFetch(selectedCategory, direction, sourcePref, true);
    }, autoRefreshSec * 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefreshSec, selectedCategory, direction, sourcePref]);

  const filteredFlights = useMemo(() => {
    const list = response?.flights ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (!q) return true;
      return (
        f.flightNumber.toLowerCase().includes(q) ||
        f.airlineName.toLowerCase().includes(q) ||
        f.departureIata.toLowerCase().includes(q) ||
        f.arrivalIata.toLowerCase().includes(q) ||
        f.departureAirport.toLowerCase().includes(q) ||
        f.arrivalAirport.toLowerCase().includes(q)
      );
    });
  }, [response, searchQuery, statusFilter]);

  const summaryCounts = useMemo(() => {
    const list = response?.flights ?? [];
    return {
      total: list.length,
      active: list.filter((f) => f.status === 'active').length,
      landed: list.filter((f) => f.status === 'landed').length,
      delayed: list.filter((f) => f.status === 'delayed').length,
    };
  }, [response]);

  const hasResult = response !== null;
  const flights = response?.flights ?? [];
  const fetchButtonLabel =
    selectedCategory === 'all'
      ? 'Fetch All Flights'
      : `Fetch ${activeCategoryMeta.label} Flights`;

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Page Header Banner */}
      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7">
            <p className="text-xs font-medium text-[#0E7490]">
              Flights Live · {selectedCategory === 'jaipur' ? 'BOM → JAI · /mumbai-jaipur' : activeCategoryMeta.iata}
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {selectedCategory === 'jaipur'
                ? 'Mumbai–Jaipur Flights (JAI)'
                : selectedCategory === 'all'
                  ? 'All Live Flight Sectors'
                  : `${activeCategoryMeta.label} Live Flights (${activeCategoryMeta.iata})`}
            </h1>
            <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-[#475569]">
              {activeCategoryMeta.airportName}. Select a category below and press{' '}
              <span className="font-semibold text-[#0F172A]">{fetchButtonLabel}</span> to request live updates from{' '}
              <span className="font-mono text-xs text-[#0F172A]">
                {selectedCategory === 'jaipur' ? 'localhost:8000/mumbai-jaipur' : 'localhost:8000'}
              </span>{' '}
              and AviationStack.
            </p>
          </div>
          <div className="relative hidden bg-gradient-to-br from-[#E0F2FE] to-[#F1F5F9] lg:col-span-5 lg:block">
            <img
              src={JAIPUR_BANNER}
              alt="Aerial golden hour view of Jaipur city"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        </div>
      </section>

      {/* Controls Toolbar */}
      <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Category Segmented Bar */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F9] p-1" role="tablist" aria-label="Flight categories">
            {FLIGHT_CATEGORIES.map((cat) => {
              const active = cat.id === selectedCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onSelectCategory(cat.id);
                    setStatusFilter('all');
                  }}
                  className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0E7490] ${
                    active
                      ? 'bg-white text-[#0E7490] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {cat.label}
                  {cat.iata !== 'ALL' && (
                    <span className={`ml-1.5 font-mono text-[11px] font-medium ${active ? 'text-[#0E7490]' : 'text-[#94A3B8]'}`}>
                      {cat.iata}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Primary Fetch Button */}
          <button
            type="button"
            onClick={() => void handleFetch(selectedCategory, direction, sourcePref, true)}
            disabled={loading}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0E7490] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C6076] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7490]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Fetching…' : fetchButtonLabel}</span>
          </button>
        </div>

        {/* Secondary Filters Row */}
        <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {/* Direction Toggle */}
            <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
              {(['arrivals', 'departures', 'all'] as FlightDirection[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirection(dir)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    direction === dir
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>

            {/* Source Selector */}
            <label className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="whitespace-nowrap">Source</span>
              <select
                value={sourcePref}
                onChange={(e) => setSourcePref(e.target.value as DataSourcePreference)}
                className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus-visible:outline-2 focus-visible:outline-[#0E7490]"
              >
                <option value="auto">Auto (localhost:8000 → AviationStack)</option>
                <option value="localhost">localhost:8000 only</option>
                <option value="aviationstack">AviationStack only</option>
              </select>
            </label>

            {/* Auto-refresh Selector */}
            <label className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="whitespace-nowrap">Auto-refresh</span>
              <select
                value={autoRefreshSec}
                onChange={(e) => setAutoRefreshSec(Number(e.target.value) as 0 | 15 | 30)}
                className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus-visible:outline-2 focus-visible:outline-[#0E7490]"
              >
                <option value={0}>Off</option>
                <option value={15}>Every 15s</option>
                <option value={30}>Every 30s</option>
              </select>
            </label>
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flight, airline, IATA"
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#0E7490] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Response Summary Strip */}
      {hasResult && !loading && (
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] tabular-nums">
            <span className="font-semibold text-[#0F172A]">
              {summaryCounts.total} flight{summaryCounts.total === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span>In flight: {summaryCounts.active}</span>
            <span aria-hidden="true">·</span>
            <span>Landed: {summaryCounts.landed}</span>
            <span aria-hidden="true">·</span>
            <span>Delayed: {summaryCounts.delayed}</span>
            <span aria-hidden="true">·</span>
            <span>Source: {response.sourceUsed}</span>
            <span aria-hidden="true">·</span>
            <span>{response.durationMs} ms</span>
            {response.fetchedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>Updated {formatUpdatedAgo(response.fetchedAt)}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(['all', 'active', 'scheduled', 'landed', 'delayed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-[#E0F2FE] text-[#0E7490]'
                    : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Results Region */}
      {loading ? (
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white" aria-busy="true" aria-label="Loading flights">
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-xs font-medium text-[#64748B]">
            Requesting {activeCategoryMeta.label} flights through {sourcePref === 'aviationstack' ? 'AviationStack' : 'localhost:8000'}…
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="grid grid-cols-12 items-center gap-4 px-5 py-3.5">
                <div className="skeleton col-span-3 h-4 rounded" />
                <div className="skeleton col-span-3 h-4 rounded" />
                <div className="skeleton col-span-2 h-4 rounded" />
                <div className="skeleton col-span-2 h-4 rounded" />
                <div className="skeleton col-span-2 h-4 rounded" />
              </div>
            ))}
          </div>
        </section>
      ) : requestError ? (
        <section className="rounded-xl border border-[#FECACA] bg-white p-8 text-center">
          <AlertCircle className="mx-auto h-7 w-7 text-[#B91C1C]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[#0F172A]">
            Could not load live flights
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#475569]">
            {requestError}
          </p>
          <button
            type="button"
            onClick={() => void handleFetch(selectedCategory, direction, sourcePref, true)}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C6076]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </section>
      ) : !hasResult ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center">
          <Plane className="mx-auto h-8 w-8 text-[#0E7490]" aria-hidden="true" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[#0F172A]">
            Ready to fetch {activeCategoryMeta.label} flights
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[#475569]">
            Press <span className="font-semibold text-[#0F172A]">{fetchButtonLabel}</span> to query your{' '}
            <span className="font-mono text-xs text-[#0F172A]">localhost:8000</span> endpoint with automatic AviationStack fallback when configured.
          </p>
          <button
            type="button"
            onClick={() => void handleFetch(selectedCategory, direction, sourcePref, true)}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0E7490] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C6076]"
          >
            <Plane className="h-4 w-4" aria-hidden="true" />
            <span>{fetchButtonLabel}</span>
          </button>
        </section>
      ) : response.error && flights.length === 0 ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#B45309]">
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  No live response received
                </h2>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-[#475569]">
                {response.error}
              </p>
              <div className="pt-2 text-xs text-[#64748B]">
                <p className="font-medium text-[#334155]">Endpoints checked:</p>
                <ul className="mt-1 space-y-1 font-mono text-[11px]">
                  {response.endpointsTried.slice(0, 4).map((ep) => (
                    <li key={ep}>{ep}</li>
                  ))}
                </ul>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleFetch(selectedCategory, direction, sourcePref, true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0C6076] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry Request</span>
            </button>
          </div>
          {selectedCategory === 'jaipur' && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 text-xs text-[#475569]">
              <span>
                Need Jaipur stays while checking flights?
              </span>
              <button
                type="button"
                onClick={() => onOpenHotels('jaipur')}
                className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#0E7490] hover:text-[#0C6076]"
              >
                <span>Open Jaipur Hotels</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      ) : filteredFlights.length === 0 ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            No matching flights found
          </h2>
          <p className="mt-1.5 text-sm text-[#475569]">
            {flights.length === 0
              ? `The upstream API returned 0 flights for ${activeCategoryMeta.label}.`
              : 'Clear your search query or status filter to view all fetched flights.'}
          </p>
          {(searchQuery || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
              className="mt-4 cursor-pointer rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              Reset Filters
            </button>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          {/* Desktop Table Header */}
          <div className="hidden grid-cols-12 items-center gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-xs font-semibold text-[#475569] md:grid">
            <div className="col-span-2">Flight</div>
            <div className="col-span-3">Airline</div>
            <div className="col-span-3">Route</div>
            <div className="col-span-2">Scheduled</div>
            <div className="col-span-1">Gate</div>
            <div className="col-span-1 text-right">Status</div>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {filteredFlights.map((flight) => {
              const st = STATUS_META[flight.status] ?? STATUS_META.unknown;
              const isOpen = expandedId === flight.id;
              const displayTime =
                direction === 'departures'
                  ? formatFlightTime(flight.departureScheduled)
                  : formatFlightTime(flight.arrivalScheduled ?? flight.departureScheduled);
              const displayGate =
                direction === 'departures'
                  ? flight.departureGate ?? (flight.departureTerminal ? `T${flight.departureTerminal}` : '—')
                  : flight.arrivalGate ?? (flight.arrivalTerminal ? `T${flight.arrivalTerminal}` : '—');

              return (
                <div key={flight.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : flight.id)}
                    className="w-full cursor-pointer px-5 py-3.5 text-left transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0E7490]"
                  >
                    {/* Desktop Row */}
                    <div className="hidden grid-cols-12 items-center gap-4 md:grid">
                      <div className="col-span-2 flex items-center gap-2">
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
                        )}
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                          {flight.flightNumber}
                        </span>
                      </div>
                      <div className="col-span-3 truncate text-sm text-[#334155]">
                        {flight.airlineName}
                      </div>
                      <div className="col-span-3 flex items-center gap-2 font-mono text-xs tabular-nums text-[#0F172A]">
                        <span className="font-semibold">{flight.departureIata}</span>
                        <ArrowRight className="h-3 w-3 text-[#94A3B8]" aria-hidden="true" />
                        <span className="font-semibold text-[#0E7490]">{flight.arrivalIata}</span>
                      </div>
                      <div className="col-span-2 font-mono text-sm tabular-nums text-[#0F172A]">
                        {displayTime}
                        {(flight.arrivalDelayMin ?? flight.departureDelayMin) ? (
                          <span className="ml-1.5 text-xs text-[#B45309]">
                            +{flight.arrivalDelayMin ?? flight.departureDelayMin}m
                          </span>
                        ) : null}
                      </div>
                      <div className="col-span-1 font-mono text-xs tabular-nums text-[#475569]">
                        {displayGate}
                      </div>
                      <div className={`col-span-1 text-right text-xs font-semibold ${st.colorClass}`}>
                        {st.label}
                      </div>
                    </div>

                    {/* Mobile Card Row */}
                    <div className="flex flex-col gap-2 md:hidden">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                          {flight.flightNumber}
                        </span>
                        <span className={`text-xs font-semibold ${st.colorClass}`}>{st.label}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#475569]">
                        <span className="truncate pr-2">{flight.airlineName}</span>
                        <span className="font-mono font-medium tabular-nums text-[#0F172A]">
                          {flight.departureIata} → {flight.arrivalIata}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-mono text-xs tabular-nums text-[#64748B]">
                        <span>Sched {displayTime}</span>
                        <span>Gate {displayGate}</span>
                      </div>
                    </div>
                  </button>

                  {/* Expanded Detail Panel */}
                  {isOpen && (
                    <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                        <div>
                          <p className="text-[#64748B]">Departure</p>
                          <p className="mt-1 font-medium text-[#0F172A]">{flight.departureAirport}</p>
                          <p className="mt-0.5 font-mono tabular-nums text-[#475569]">
                            {flight.departureIata} · Sched {formatFlightTime(flight.departureScheduled)}
                            {flight.departureTerminal ? ` · T${flight.departureTerminal}` : ''}
                            {flight.departureGate ? ` · Gate ${flight.departureGate}` : ''}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Arrival</p>
                          <p className="mt-1 font-medium text-[#0F172A]">{flight.arrivalAirport}</p>
                          <p className="mt-0.5 font-mono tabular-nums text-[#475569]">
                            {flight.arrivalIata} · Sched {formatFlightTime(flight.arrivalScheduled)}
                            {flight.arrivalTerminal ? ` · T${flight.arrivalTerminal}` : ''}
                            {flight.arrivalBaggage ? ` · Belt ${flight.arrivalBaggage}` : ''}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#64748B]">Aircraft</p>
                          <p className="mt-1 font-mono tabular-nums text-[#0F172A]">
                            {flight.aircraftIata ?? 'Not reported'}
                            {flight.aircraftRegistration ? ` · ${flight.aircraftRegistration}` : ''}
                          </p>
                          {flight.flightIcao && (
                            <p className="mt-0.5 font-mono text-[#64748B]">ICAO {flight.flightIcao}</p>
                          )}
                        </div>
                        <div>
                          <p className="text-[#64748B]">Live Telemetry</p>
                          <p className="mt-1 font-mono tabular-nums text-[#0F172A]">
                            {flight.altitudeMeters !== null
                              ? `${Math.round(flight.altitudeMeters)} m alt`
                              : 'No altitude data'}
                          </p>
                          <p className="mt-0.5 font-mono tabular-nums text-[#475569]">
                            {flight.speedKmh !== null ? `${Math.round(flight.speedKmh)} km/h` : 'Speed pending'}
                            {flight.directionDeg !== null ? ` · ${Math.round(flight.directionDeg)}°` : ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
