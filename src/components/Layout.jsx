import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navigation } from './Navigation.jsx';

export function Layout() {
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const location = useLocation();
  const isPlayRoute = location.pathname === '/play';
  const isPuzzleSolverRoute = /^\/puzzles\/.+/.test(location.pathname);
  const hideMobileNav = isPlayRoute || isPuzzleSolverRoute;
  const isWideRoute =
    location.pathname === '/' ||
    location.pathname === '/online' ||
    location.pathname === '/cards' ||
    location.pathname === '/puzzles';

  return (
    <div className="flex min-h-[100dvh] w-full overflow-x-hidden overscroll-y-none bg-[var(--bg-main)] text-[var(--text-main)]">
      <Navigation
        expanded={sidebarExpanded}
        onToggleExpanded={() => setSidebarExpanded((prev) => !prev)}
        hideMobileNav={hideMobileNav}
      />
      <div
        className={[
          'flex min-h-[100dvh] min-w-0 flex-1 flex-col overflow-x-hidden transition-[padding] duration-200 md:pb-0',
          hideMobileNav
            ? 'pb-0'
            : 'pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))]',
          sidebarExpanded ? 'md:pl-[204px]' : 'md:pl-[72px]',
        ].join(' ')}
      >
        <main
          className={
            isPlayRoute || isPuzzleSolverRoute
              ? 'flex w-full min-w-0 flex-1 flex-col px-2 py-1.5 md:px-4 md:py-4'
              : isWideRoute
                ? 'mx-auto flex w-full max-w-[1560px] min-w-0 flex-1 flex-col px-3.5 py-3.5 sm:px-7 sm:py-6 lg:px-10'
                : 'mx-auto flex w-full max-w-[1320px] min-w-0 flex-1 flex-col px-3.5 py-3.5 sm:px-6 sm:py-6'
          }
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
