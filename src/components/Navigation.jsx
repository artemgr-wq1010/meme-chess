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
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--accent)]"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <path d="M5 4h3v3h2.5V4h3v3H16V4h3v6l-2 2v5l2 2v1H5v-1l2-2v-5l-2-2V4z" />
      </svg>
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
          'fixed inset-y-0 left-0 z-40 hidden flex-col justify-between border-r border-[var(--border-main)] bg-[var(--bg-sidebar)] transition-[width] duration-200 md:flex',
          expanded ? 'w-[204px]' : 'w-[72px]',
        ].join(' ')}
      >
        <div className="flex flex-col gap-3 p-3">
          {/* Minimal brand logo -> Home */}
          <Link
            to="/"
            title="Мемные шахматы — Главная"
            className={[
              'mb-1 flex items-center gap-2.5 rounded-lg px-2 py-2 text-[var(--text-main)] transition-colors hover:bg-[var(--bg-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
              expanded ? 'justify-start' : 'justify-center',
            ].join(' ')}
          >
            <BrandEmblem />
            {expanded && (
              <div className="min-w-0">
                <span className="font-display block truncate text-[15px] font-extrabold leading-tight tracking-tight text-[var(--text-main)]">
                  Мемные
                </span>
                <span className="block truncate font-mono text-[10px] font-medium tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  Шахматы
                </span>
              </div>
            )}
          </Link>

          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={!expanded ? label : undefined}
                className={({ isActive }) =>
                  [
                    'group relative flex h-10 items-center gap-3 overflow-hidden rounded-md px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                    expanded ? 'justify-start' : 'justify-center',
                    isActive
                      ? 'bg-[var(--bg-card)] text-[var(--text-main)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/70 hover:text-[var(--text-main)]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="ui-accent-glow-sm absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-[var(--accent)]"
                      />
                    )}
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        isActive
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--text-muted)] group-hover:text-[var(--text-main)]'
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
        <div className="border-t border-[var(--border-main)] p-3">
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-label={expanded ? 'Свернуть боковую панель' : 'Развернуть боковую панель'}
            title={expanded ? 'Свернуть' : 'Развернуть'}
            className={[
              'flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-3 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-card)] hover:text-[var(--text-main)]',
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

      {/* Mobile fixed bottom navigation bar */}
      {!hideMobileNav && (
        <nav
          aria-label="Мобильная навигация"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          className="fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--border-main)] bg-[var(--bg-sidebar)] md:hidden"
        >
          <div className="grid h-[60px] grid-cols-5 items-center px-0.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  [
                    'relative flex h-full min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[10px] font-semibold transition-colors',
                    isActive
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 right-2 left-2 h-[2.5px] rounded-b-full bg-[var(--accent)]"
                      />
                    )}
                    <Icon
                      className="h-[18px] w-[18px] shrink-0"
                      strokeWidth={isActive ? 2.2 : 1.8}
                    />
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
