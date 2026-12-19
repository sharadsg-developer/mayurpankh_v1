/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { OverviewPage } from './components/OverviewPage';
import { FlightsLivePage } from './components/FlightsLivePage';
import { HotelsLivePage } from './components/HotelsLivePage';
import { fetchHealthStatus } from './services/api';
import type {
  AppPage,
  FlightCategory,
  HealthApiResponse,
  HotelCategory,
} from './types';

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>('overview');
  const [flightCategory, setFlightCategory] = useState<FlightCategory>('jaipur');
  const [hotelCategory, setHotelCategory] = useState<HotelCategory>('jaipur');
  const [flightAutoFetchSignal, setFlightAutoFetchSignal] = useState(0);
  const [hotelAutoFetchSignal, setHotelAutoFetchSignal] = useState(0);
  const [health, setHealth] = useState<HealthApiResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const checkHealth = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const result = await fetchHealthStatus();
      setHealth(result);
    } catch {
      setHealth(null);
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const handleOpenFlights = (category: FlightCategory, autoFetch = false) => {
    setFlightCategory(category);
    setActivePage('flights');
    if (autoFetch) {
      setFlightAutoFetchSignal((n) => n + 1);
    }
  };

  const handleOpenHotels = (category: HotelCategory, autoFetch = false) => {
    setHotelCategory(category);
    setActivePage('hotels');
    if (autoFetch) {
      setHotelAutoFetchSignal((n) => n + 1);
    }
  };

  const handleQuickJaipur = () => {
    setFlightCategory('jaipur');
    setActivePage('flights');
    setFlightAutoFetchSignal((n) => n + 1);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        onQuickJaipur={handleQuickJaipur}
      />

      <main className="flex-1">
        {activePage === 'overview' && (
          <OverviewPage
            health={health}
            checkingHealth={checkingHealth}
            onRefreshHealth={() => void checkHealth()}
            onOpenFlights={handleOpenFlights}
            onOpenHotels={handleOpenHotels}
          />
        )}

        {activePage === 'flights' && (
          <FlightsLivePage
            selectedCategory={flightCategory}
            onSelectCategory={setFlightCategory}
            autoFetchSignal={flightAutoFetchSignal}
            onOpenHotels={(cat) => handleOpenHotels(cat, true)}
          />
        )}

        {activePage === 'hotels' && (
          <HotelsLivePage
            selectedCategory={hotelCategory}
            onSelectCategory={setHotelCategory}
            autoFetchSignal={hotelAutoFetchSignal}
            onOpenFlights={(cat) => handleOpenFlights(cat, true)}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-[#0F172A]">MayurPankh</span>
            <span aria-hidden="true">·</span>
            <span>Aviation &amp; Hospitality Live Portal</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActivePage('overview')}
              className="cursor-pointer transition-colors hover:text-[#0F172A]"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => handleOpenFlights('jaipur', false)}
              className="cursor-pointer transition-colors hover:text-[#0F172A]"
            >
              Flights Live
            </button>
            <button
              type="button"
              onClick={() => handleOpenHotels('jaipur', false)}
              className="cursor-pointer transition-colors hover:text-[#0F172A]"
            >
              Hotels Live
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
