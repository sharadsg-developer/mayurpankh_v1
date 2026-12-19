import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  ExternalLink,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  HOTEL_CATEGORIES,
  type HotelCategory,
  type HotelRecord,
  type HotelsApiResponse,
} from '../types';
import { fetchLiveHotels, formatPrice, formatUpdatedAgo } from '../services/api';

interface HotelsLivePageProps {
  selectedCategory: HotelCategory;
  onSelectCategory: (cat: HotelCategory) => void;
  autoFetchSignal: number;
  onOpenFlights: (city: 'jaipur' | 'delhi' | 'mumbai' | 'bengaluru' | 'hyderabad' | 'all') => void;
}

const JAIPUR_HERITAGE_IMG = '/src/assets/images/jaipur_heritage_hotel_1797649818925.jpg';
const JAIPUR_MODERN_IMG = '/src/assets/images/jaipur_modern_hotel_1797649822286.jpg';

const AVAILABILITY_META: Record<
  HotelRecord['availability'],
  { label: string; colorClass: string }
> = {
  available: { label: 'Available', colorClass: 'text-[#15803D]' },
  limited: { label: 'Limited rooms', colorClass: 'text-[#B45309]' },
  sold_out: { label: 'Sold out', colorClass: 'text-[#B91C1C]' },
  check_rates: { label: 'Check rates', colorClass: 'text-[#475569]' },
};

export function HotelsLivePage({
  selectedCategory,
  onSelectCategory,
  autoFetchSignal,
  onOpenFlights,
}: HotelsLivePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recommended' | 'price_asc' | 'rating_desc' | 'distance_asc'>('recommended');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<HotelsApiResponse | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [autoRefreshSec, setAutoRefreshSec] = useState<0 | 15 | 30>(0);

  const activeCategoryMeta = useMemo(
    () => HOTEL_CATEGORIES.find((c) => c.id === selectedCategory) ?? HOTEL_CATEGORIES[0],
    [selectedCategory]
  );

  const handleFetch = async (categoryOverride: HotelCategory = selectedCategory, refresh = true) => {
    setLoading(true);
    setRequestError(null);
    try {
      const data = await fetchLiveHotels({
        category: categoryOverride,
        refresh,
      });
      setResponse(data);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'Unable to fetch hotels right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoFetchSignal > 0) {
      void handleFetch(selectedCategory, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFetchSignal]);

  useEffect(() => {
    if (autoRefreshSec === 0) return;
    const id = window.setInterval(() => {
      void handleFetch(selectedCategory, true);
    }, autoRefreshSec * 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefreshSec, selectedCategory]);

  const filteredHotels = useMemo(() => {
    const list = [...(response?.hotels ?? [])];
    const q = searchQuery.trim().toLowerCase();
    const matched = q
      ? list.filter(
          (h) =>
            h.name.toLowerCase().includes(q) ||
            h.neighborhood.toLowerCase().includes(q) ||
            h.amenities.some((a) => a.toLowerCase().includes(q))
        )
      : list;

    if (sortBy === 'price_asc') {
      matched.sort((a, b) => (a.pricePerNight ?? Number.MAX_SAFE_INTEGER) - (b.pricePerNight ?? Number.MAX_SAFE_INTEGER));
    } else if (sortBy === 'rating_desc') {
      matched.sort((a, b) => (b.guestRating ?? 0) - (a.guestRating ?? 0));
    } else if (sortBy === 'distance_asc') {
      matched.sort(
        (a, b) => (a.distanceFromAirportKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceFromAirportKm ?? Number.MAX_SAFE_INTEGER)
      );
    }
    return matched;
  }, [response, searchQuery, sortBy]);

  const fetchButtonLabel =
    selectedCategory === 'all'
      ? 'Fetch All Hotels'
      : `Fetch ${activeCategoryMeta.label} Hotels`;

  const hasResult = response !== null;
  const hotels = response?.hotels ?? [];

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7">
            <p className="text-xs font-medium text-[#0E7490]">
              Hotels Live · {selectedCategory === 'jaipur' ? 'JAI · /api/hotels/jaipur' : activeCategoryMeta.airportCode}
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {selectedCategory === 'jaipur'
                ? 'Hotels in Jaipur'
                : selectedCategory === 'all'
                  ? 'All Live Hotel Stays'
                  : `Hotels in ${activeCategoryMeta.label}`}
            </h1>
            <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-[#475569]">
              {activeCategoryMeta.tagline}. Select a category below and press{' '}
              <span className="font-semibold text-[#0F172A]">{fetchButtonLabel}</span> to load properties from{' '}
              <span className="font-mono text-xs text-[#0F172A]">
                {selectedCategory === 'jaipur' ? 'http://127.0.0.1:8000/api/hotels/jaipur' : 'http://127.0.0.1:8000/api/hotels'}
              </span>.
            </p>
          </div>
          <div className="relative hidden bg-gradient-to-br from-[#F1F5F9] to-[#E0F2FE] lg:col-span-5 lg:block">
            <img
              src={selectedCategory === 'jaipur' ? JAIPUR_HERITAGE_IMG : JAIPUR_MODERN_IMG}
              alt="Sunlit hotel courtyard in Jaipur"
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
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F9] p-1" role="tablist" aria-label="Hotel categories">
            {HOTEL_CATEGORIES.map((cat) => {
              const active = cat.id === selectedCategory;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectCategory(cat.id)}
                  className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0E7490] ${
                    active
                      ? 'bg-white text-[#0E7490] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleFetch(selectedCategory, true)}
            disabled={loading}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0E7490] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C6076] disabled:cursor-not-allowed disabled:opacity-65 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7490]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Fetching…' : fetchButtonLabel}</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="whitespace-nowrap">Sort by</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus-visible:outline-2 focus-visible:outline-[#0E7490]"
              >
                <option value="recommended">Recommended</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="rating_desc">Highest Rated</option>
                <option value="distance_asc">Nearest to Airport</option>
              </select>
            </label>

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

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hotel name, area, amenity"
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#0E7490] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Response Summary */}
      {hasResult && !loading && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-4 text-xs text-[#475569] tabular-nums">
          <span className="font-semibold text-[#0F172A]">
            {filteredHotels.length} propert{filteredHotels.length === 1 ? 'y' : 'ies'}
          </span>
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
      )}

      {/* Results Content */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading hotels">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <div className="skeleton h-44 w-full" />
              <div className="space-y-3 p-5">
                <div className="skeleton h-3 w-1/3 rounded" />
                <div className="skeleton h-5 w-3/4 rounded" />
                <div className="skeleton h-3 w-full rounded" />
                <div className="skeleton h-8 w-1/2 rounded pt-2" />
              </div>
            </div>
          ))}
        </div>
      ) : requestError ? (
        <section className="rounded-xl border border-[#FECACA] bg-white p-8 text-center">
          <AlertCircle className="mx-auto h-7 w-7 text-[#B91C1C]" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[#0F172A]">
            Could not load hotels
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#475569]">
            {requestError}
          </p>
          <button
            type="button"
            onClick={() => void handleFetch(selectedCategory, true)}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C6076]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </section>
      ) : !hasResult ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center">
          <Building2 className="mx-auto h-8 w-8 text-[#0E7490]" aria-hidden="true" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[#0F172A]">
            Ready to fetch {activeCategoryMeta.label} hotels
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[#475569]">
            Press <span className="font-semibold text-[#0F172A]">{fetchButtonLabel}</span> to query your{' '}
            <span className="font-mono text-xs text-[#0F172A]">localhost:8000</span> hotels endpoint for live availability and nightly rates.
          </p>
          <button
            type="button"
            onClick={() => void handleFetch(selectedCategory, true)}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0E7490] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C6076]"
          >
            <Building2 className="h-4 w-4" aria-hidden="true" />
            <span>{fetchButtonLabel}</span>
          </button>
        </section>
      ) : response.error && hotels.length === 0 ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#B45309]">
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  No response from localhost:8000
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
              onClick={() => void handleFetch(selectedCategory, true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0C6076] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry Request</span>
            </button>
          </div>
          {selectedCategory === 'jaipur' && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 text-xs text-[#475569]">
              <span>Looking for live flight arrivals to Jaipur (JAI)?</span>
              <button
                type="button"
                onClick={() => onOpenFlights('jaipur')}
                className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#0E7490] hover:text-[#0C6076]"
              >
                <span>Open Jaipur Flights</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      ) : filteredHotels.length === 0 ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            No matching hotels found
          </h2>
          <p className="mt-1.5 text-sm text-[#475569]">
            {hotels.length === 0
              ? `No hotels were returned by localhost:8000 for ${activeCategoryMeta.label}.`
              : 'Try a different search keyword to view available properties.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 cursor-pointer rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              Clear Search
            </button>
          )}
        </section>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredHotels.map((hotel, idx) => {
            const av = AVAILABILITY_META[hotel.availability] ?? AVAILABILITY_META.check_rates;
            const fallbackSrc = idx % 2 === 0 ? JAIPUR_HERITAGE_IMG : JAIPUR_MODERN_IMG;

            return (
              <article
                key={hotel.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
              >
                <div className="relative h-44 bg-gradient-to-br from-[#E0F2FE] via-[#F1F5F9] to-[#FFFFFF]">
                  <img
                    src={hotel.imageUrl || fallbackSrc}
                    alt={`${hotel.name} in ${hotel.city}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {hotel.neighborhood}
                    {hotel.starRating !== null ? ` · ${hotel.starRating}-star` : ''}
                    {hotel.distanceFromAirportKm !== null ? ` · ${hotel.distanceFromAirportKm} km from airport` : ''}
                  </p>
                  <h2 className="mt-1.5 font-display text-lg font-semibold leading-snug text-[#0F172A]">
                    {hotel.name}
                  </h2>

                  {hotel.description && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#475569]">
                      {hotel.description}
                    </p>
                  )}

                  {hotel.amenities.length > 0 && (
                    <p className="mt-3 text-xs text-[#64748B]">
                      {hotel.amenities.slice(0, 4).join(' · ')}
                    </p>
                  )}

                  <div className="mt-auto flex items-end justify-between border-t border-[#E2E8F0] pt-4">
                    <div>
                      <p className="font-mono text-base font-semibold tabular-nums text-[#0F172A]">
                        {formatPrice(hotel.pricePerNight, hotel.currency)}
                        {hotel.pricePerNight !== null && (
                          <span className="font-sans text-xs font-normal text-[#64748B]"> / night</span>
                        )}
                      </p>
                      <p className="mt-0.5 flex items-center gap-2 text-xs tabular-nums">
                        <span className={`font-medium ${av.colorClass}`}>{av.label}</span>
                        {hotel.guestRating !== null && (
                          <>
                            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                            <span className="text-[#475569]">
                              {hotel.guestRating.toFixed(1)} rating
                              {hotel.reviewCount ? ` (${hotel.reviewCount})` : ''}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    {hotel.bookingUrl && (
                      <a
                        href={hotel.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#0E7490] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
                      >
                        <span>View</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
