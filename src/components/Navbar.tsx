import type { AppPage } from '../types';

interface NavbarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onQuickJaipur: () => void;
}

export function Navbar({ activePage, onNavigate, onQuickJaipur }: NavbarProps) {
  const navItems: Array<{ id: AppPage; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'flights', label: 'Flights Live' },
    { id: 'hotels', label: 'Hotels Live' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="cursor-pointer font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0E7490]"
        >
          MayurPankh
        </button>

        <nav className="flex items-center gap-6 sm:gap-8" aria-label="Primary">
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative cursor-pointer py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0E7490] ${
                  isActive
                    ? 'text-[#0E7490]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#0E7490]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuickJaipur}
            className="hidden sm:inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#0E7490] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0C6076] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7490]"
          >
            Jaipur Live
          </button>
        </div>
      </div>
    </header>
  );
}
