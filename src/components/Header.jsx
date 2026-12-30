import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: 'Главная', end: true },
  { to: '/play', label: 'Играть' },
  { to: '/cards', label: 'База карт' },
  { to: '/leaderboard', label: 'Рейтинг' },
];

function BrandMark() {
  return (
    <span
      className="grid h-6 w-6 shrink-0 grid-cols-2 grid-rows-2 border border-[#3a3a3a] bg-[#0a0a0a]"
      aria-hidden="true"
    >
      <span className="bg-white" />
      <span className="bg-[#0a0a0a]" />
      <span className="bg-[#0a0a0a]" />
      <span className="bg-white" />
    </span>
  );
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-[#242424] bg-[#0a0a0a]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-3 text-white transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-[#0a0a0a]"
        >
          <BrandMark />
          <span className="truncate text-sm font-semibold tracking-tight uppercase sm:text-base">
            Мемные шахматы
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Основная навигация" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  'px-3.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a]',
                  isActive
                    ? 'bg-white text-[#0a0a0a]'
                    : 'text-[#a3a3a3] hover:bg-[#141414] hover:text-white',
                ].join(' ')
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? 'Закрыть меню навигации' : 'Открыть меню навигации'}
          className="inline-flex h-10 items-center justify-center gap-2 border border-[#2e2e2e] bg-[#141414] px-3 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:hidden"
        >
          <span>{menuOpen ? 'Закрыть' : 'Меню'}</span>
          <span className="flex h-3.5 w-3.5 flex-col justify-center gap-1" aria-hidden="true">
            <span
              className={`block h-px w-full bg-white transition-transform duration-150 ${
                menuOpen ? 'translate-y-[2.5px] rotate-45' : ''
              }`}
            />
            <span
              className={`block h-px w-full bg-white transition-transform duration-150 ${
                menuOpen ? '-translate-y-[2.5px] -rotate-45' : ''
              }`}
            />
          </span>
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Мобильная навигация"
          className="border-t border-[#242424] bg-[#0a0a0a] md:hidden"
        >
          <div className="mx-auto flex max-w-5xl flex-col divide-y divide-[#1c1c1c] px-4 py-2 sm:px-6">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  [
                    'flex min-h-12 items-center justify-between px-3 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#141414] text-white'
                      : 'text-[#a3a3a3] hover:bg-[#141414] hover:text-white',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="font-mono text-[11px] tracking-widest text-white uppercase">
                        Активно
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
