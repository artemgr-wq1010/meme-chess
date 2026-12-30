import { useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { Layout } from './components/index.js';
import {
  isNativeAndroid,
  registerNativeBackHandler,
  syncNativeStatusBar,
} from './lib/nativeAndroid.js';
import { initOtaUpdater } from './lib/otaUpdater.js';
import { useSettings } from './utils/useSettings.js';
import {
  CardsPage,
  HomePage,
  LeaderboardPage,
  OnlineLobbyPage,
  PlayPage,
  PrivacyPage,
  PuzzlesPage,
  SettingsPage,
} from './pages/index.js';

function NativeAndroidBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [exitHintVisible, setExitHintVisible] = useState(false);

  const pathnameRef = useRef(location.pathname);
  const hintTimerRef = useRef(null);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    if (!isNativeAndroid()) return undefined;
    return initOtaUpdater();
  }, []);

  useEffect(() => {
    if (!isNativeAndroid()) return;
    syncNativeStatusBar(settings.uiTheme);
  }, [settings.uiTheme]);

  useEffect(() => {
    if (!isNativeAndroid()) return undefined;

    const cleanup = registerNativeBackHandler({
      getPathname: () => pathnameRef.current,
      navigate,
      onExitHint: () => {
        setExitHintVisible(true);
        if (hintTimerRef.current) {
          window.clearTimeout(hintTimerRef.current);
        }
        hintTimerRef.current = window.setTimeout(() => {
          setExitHintVisible(false);
        }, 2000);
      },
    });

    return () => {
      cleanup();
      if (hintTimerRef.current) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, [navigate]);

  if (!exitHintVisible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        bottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))',
      }}
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
    >
      <span className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-sidebar)]/95 px-4 py-2 text-xs font-semibold text-[var(--text-main)] shadow-xl">
        Нажмите «Назад» ещё раз для выхода
      </span>
    </div>
  );
}

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
    }
  }, [pathname, search]);

  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <NativeAndroidBridge />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/play" element={<PlayPage />} />
          <Route path="/online" element={<OnlineLobbyPage />} />
          <Route path="/puzzles" element={<PuzzlesPage />} />
          <Route path="/puzzles/:puzzleId" element={<PuzzlesPage />} />
          <Route path="/cards" element={<CardsPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
