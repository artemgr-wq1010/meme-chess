import { Link, NavLink } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Puzzle,
  Settings,
  Swords,
  Trophy,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/play', label: 'Играть', icon: Swords },
  { to: '/puzzles', label: 'Задачи', icon: Puzzle },
  { to: '/cards', label: 'Карты', icon: Layers },
  { to: '/leaderboard', label: 'Рейтинг', icon: Trophy },
  { to: '/settings', label: 'Настройки', icon: Settings },
];

function BrandEmblem() {
  return (
    <span
      className="grid h-9 w-9 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-lg border border-[#26c2a3]/65 bg-[#16161a] shadow-md shadow-[#26c2a3]/20"
      aria-hidden="true"
    >
      <span className="bg-[#26c2a3]" />
      <span className="bg-[#1e1e24]" />
      <span className="bg-[#1e1e24]" />
      <span className="bg-[#f3f4f6]" />
    </span>
  );
}

export function Navigation({ expanded, onToggleExpanded, hideMobileNav = false }) {
  return (
    <>
      {/* Desktop fixed left sidebar (204px expanded / 72px collapsed) */}
      <aside
        aria-label="Основная навигация"
        className={[
          'fixed inset-y-0 left-0 z-40 hidden flex-col justify-between border-r border-[#2c2c35]/90 bg-[#121215]/95 backdrop-blur-md transition-[width] duration-200 md:flex',
          expanded ? 'w-[204px]' : 'w-[72px]',
        ].join(' ')}
      >
        <div className="flex flex-col gap-2.5 p-3">
          {/* Brand logo -> Home */}
          <Link
            to="/"
            title="Мемные шахматы — Главная"
            className={[
              'mb-2 flex items-center gap-3 rounded-xl px-2 py-2 text-[#f3f4f6] transition-colors hover:bg-[#1e1e24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
              expanded ? 'justify-start' : 'justify-center',
            ].join(' ')}
          >
            <BrandEmblem />
            {expanded && (
              <div className="min-w-0">
                <span className="font-display block truncate text-[15px] font-extrabold leading-tight tracking-tight text-white">
                  Мемные
                </span>
                <span className="block truncate font-mono text-[10px] font-semibold tracking-[0.18em] text-[#26c2a3] uppercase">
                  Шахматы
                </span>
              </div>
            )}
          </Link>

          {/* 4 primary routes */}
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={!expanded ? label : undefined}
                className={({ isActive }) =>
                  [
                    'group relative flex h-11 items-center gap-3 overflow-hidden rounded-xl px-3 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                    expanded ? 'justify-start' : 'justify-center',
                    isActive
                      ? 'bg-[#22222b] text-white shadow-inner shadow-black/25'
                      : 'text-[#9ca3af] hover:bg-[#1b1b22] hover:text-[#f3f4f6]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 left-0 w-[3.5px] rounded-r-full bg-[#26c2a3] shadow-[0_0_10px_rgba(38,194,163,0.75)]"
                      />
                    )}
                    <Icon
                      className={`h-5 w-5 shrink-0 transition-colors ${
                        isActive ? 'text-[#26c2a3]' : 'text-[#8b92a1] group-hover:text-[#e5e7eb]'
                      }`}
                      strokeWidth={isActive ? 2.2 : 1.9}
                    />
                    {expanded && (
                      <span className="font-display truncate">{label}</span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Collapse / expand sidebar toggle */}
        <div className="border-t border-[#2c2c35]/70 p-3">
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label={expanded ? 'Свернуть боковую панель' : 'Развернуть боковую панель'}
            title={expanded ? 'Свернуть' : 'Развернуть'}
            className={[
              'flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-[#7c8392] transition-colors hover:bg-[#1e1e24] hover:text-[#f3f4f6]',
              expanded ? 'justify-start' : 'justify-center',
            ].join(' ')}
          >
            {expanded ? (
              <>
                <ChevronLeft className="h-4 w-4 shrink-0" />
                <span>Свернуть</span>
              </>
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile fixed bottom navigation bar (5 items neatly fitted at 360px + safe-area) */}
      {!hideMobileNav && (
        <nav
          aria-label="Мобильная навигация"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#2c2c35] bg-[#121215]/96 backdrop-blur-md md:hidden"
        >
          <div className="grid h-[60px] grid-cols-5 items-center px-0.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  [
                    'relative flex h-full min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[10px] font-semibold transition-colors',
                    isActive ? 'text-[#26c2a3]' : 'text-[#9ca3af] hover:text-[#f3f4f6]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 right-2 left-2 h-[2.5px] rounded-b-full bg-[#26c2a3]"
                      />
                    )}
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                    <span className="font-display max-w-full whitespace-nowrap leading-none tracking-tight">
                      {label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
