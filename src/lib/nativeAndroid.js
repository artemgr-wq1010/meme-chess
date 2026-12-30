import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

const DOUBLE_BACK_EXIT_WINDOW_MS = 2000;

const THEME_STATUS_BAR_COLORS = Object.freeze({
  graphite: '#262421',
  charcoal: '#141518',
  black: '#050506',
  slate: '#151a23',
  light: '#dedbd4',
});

export function isNativeAndroid() {
  return Capacitor.isNativePlatform();
}

/**
 * Configures Android StatusBar so it never overlaps web UI and matches the active theme.
 * Note: in @capacitor/status-bar, Style.Dark = light icons for dark backgrounds,
 * Style.Light = dark icons for light backgrounds.
 */
export async function syncNativeStatusBar(uiTheme = 'graphite') {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    const isLight = uiTheme === 'light';
    await StatusBar.setStyle({
      style: isLight ? Style.Light : Style.Dark,
    });
    const bgColor =
      THEME_STATUS_BAR_COLORS[uiTheme] || THEME_STATUS_BAR_COLORS.graphite;
    await StatusBar.setBackgroundColor({ color: bgColor });
  } catch {
    // Ignore status bar plugin errors on unsupported platforms/WebViews
  }
}

/**
 * Registers Android hardware Back button handler:
 * - On any non-home route -> navigate(-1)
 * - On '/' -> double-press within 2 seconds exits app cleanly
 */
export function registerNativeBackHandler({
  getPathname,
  navigate,
  onExitHint,
}) {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  let lastBackPressAt = 0;
  let removed = false;
  let listenerHandle = null;

  CapacitorApp.addListener('backButton', () => {
    const pathname = typeof getPathname === 'function' ? getPathname() : '/';
    if (pathname !== '/') {
      lastBackPressAt = 0;
      navigate(-1);
      return;
    }

    const now = Date.now();
    if (now - lastBackPressAt <= DOUBLE_BACK_EXIT_WINDOW_MS) {
      CapacitorApp.exitApp();
      return;
    }

    lastBackPressAt = now;
    if (typeof onExitHint === 'function') {
      onExitHint();
    }
  })
    .then((handle) => {
      if (removed) {
        handle.remove().catch(() => {});
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {});

  return () => {
    removed = true;
    if (listenerHandle) {
      listenerHandle.remove().catch(() => {});
      listenerHandle = null;
    }
  };
}
