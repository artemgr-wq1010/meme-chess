import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import {
  APP_VERSION,
  MIN_NATIVE_VERSION,
  PUBLIC_SITE_URL,
} from '../config/version.js';

const AUTO_CHECK_DELAY_MS = 2000;
const AUTO_CHECK_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

const listeners = new Set();

let otaState = Object.freeze({
  isNative: Capacitor.isNativePlatform(),
  status: Capacitor.isNativePlatform() ? 'idle' : 'inactive',
  currentVersion: APP_VERSION,
  availableVersion: null,
  pendingBundleId: null,
  error: null,
  lastCheckedAt: null,
  wasManual: false,
});

let lastAutoAttemptAt = 0;
let inFlightCheckPromise = null;
let initialized = false;

function setOtaState(partial) {
  otaState = Object.freeze({
    ...otaState,
    ...partial,
  });
  for (const listener of listeners) {
    try {
      listener(otaState);
    } catch {
      // Ignore subscriber errors
    }
  }
  return otaState;
}

export function getOtaState() {
  return otaState;
}

export function subscribeOtaState(listener) {
  if (typeof listener !== 'function') {
    return () => {};
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Numeric semver comparison (e.g. 1.0.10 > 1.0.9).
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a, b) {
  const parse = (raw) => {
    const clean = String(raw || '0.0.0')
      .trim()
      .replace(/^v/i, '')
      .split('-')[0];
    const parts = clean.split('.').map((part) => {
      const n = Number.parseInt(part, 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };

  const pa = parse(a);
  const pb = parse(b);

  for (let i = 0; i < 3; i += 1) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

async function resolveCurrentBundleVersion() {
  try {
    const current = await CapacitorUpdater.current();
    const bundle = current?.bundle ?? current;
    const id = bundle?.id;
    const version = bundle?.version;
    if (
      !id ||
      id === 'builtin' ||
      !version ||
      version === 'builtin'
    ) {
      return APP_VERSION;
    }
    return String(version);
  } catch {
    return APP_VERSION;
  }
}

async function resolveNativeAppVersion() {
  try {
    const info = await CapacitorApp.getInfo();
    if (info?.version) {
      return String(info.version);
    }
  } catch {
    // Fallback below
  }
  return MIN_NATIVE_VERSION;
}

/**
 * Checks Vercel-hosted ota-version.json, downloads compatible update bundle,
 * and queues it for next launch via CapacitorUpdater.next() (never reloads mid-game).
 */
export async function checkForOtaUpdate({ manual = false } = {}) {
  if (!Capacitor.isNativePlatform()) {
    return { status: 'inactive' };
  }

  if (inFlightCheckPromise) {
    return inFlightCheckPromise;
  }

  const now = Date.now();
  if (!manual && lastAutoAttemptAt > 0 && now - lastAutoAttemptAt < AUTO_CHECK_COOLDOWN_MS) {
    return {
      status: otaState.status,
      version: otaState.availableVersion,
      bundleId: otaState.pendingBundleId,
    };
  }

  if (!manual) {
    lastAutoAttemptAt = now;
  }

  const baseUrl = String(PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl || !baseUrl.startsWith('http')) {
    if (manual) {
      setOtaState({
        status: 'error',
        error: 'Публичный адрес обновлений не настроен',
        wasManual: true,
      });
    }
    return { status: 'error', error: 'Публичный адрес обновлений не настроен' };
  }

  const previousStatus = otaState.status;

  if (manual) {
    setOtaState({
      status: 'checking',
      error: null,
      wasManual: true,
    });
  }

  inFlightCheckPromise = (async () => {
    try {
      const [currentVersion, nativeVersion, response] = await Promise.all([
        resolveCurrentBundleVersion(),
        resolveNativeAppVersion(),
        fetch(`${baseUrl}/ota-version.json?t=${Date.now()}`, {
          cache: 'no-store',
        }),
      ]);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const manifest = await response.json();
      const manifestVersion = String(manifest?.version || '').trim();
      const minNativeVersion = String(
        manifest?.minNativeVersion || '1.0.0'
      ).trim();
      const bundleUrl = String(manifest?.url || '').trim();

      if (!manifestVersion || !bundleUrl) {
        throw new Error('Некорректный манифест обновления');
      }

      // 1. Check native APK compatibility
      if (compareSemver(nativeVersion, minNativeVersion) < 0) {
        setOtaState({
          status: 'native_update_required',
          currentVersion,
          availableVersion: manifestVersion,
          error: null,
          lastCheckedAt: Date.now(),
          wasManual: manual,
        });
        return {
          status: 'native_update_required',
          version: manifestVersion,
          minNativeVersion,
        };
      }

      // 2. Already on latest or newer version
      if (compareSemver(manifestVersion, currentVersion) <= 0) {
        setOtaState({
          status: 'up_to_date',
          currentVersion,
          availableVersion: null,
          error: null,
          lastCheckedAt: Date.now(),
          wasManual: manual,
        });
        return {
          status: 'up_to_date',
          currentVersion,
        };
      }

      // 3. Already downloaded this exact version earlier in the session
      if (
        otaState.pendingBundleId &&
        otaState.availableVersion &&
        compareSemver(manifestVersion, otaState.availableVersion) <= 0
      ) {
        setOtaState({
          status: 'ready_to_restart',
          currentVersion,
          error: null,
          lastCheckedAt: Date.now(),
          wasManual: manual,
        });
        return {
          status: 'ready_to_restart',
          version: otaState.availableVersion,
          bundleId: otaState.pendingBundleId,
        };
      }

      // 4. Download new bundle & queue for next launch via next()
      setOtaState({
        status: 'downloading',
        currentVersion,
        availableVersion: manifestVersion,
        error: null,
        wasManual: manual,
      });

      const cacheBustedUrl = `${bundleUrl}${
        bundleUrl.includes('?') ? '&' : '?'
      }v=${encodeURIComponent(manifestVersion)}`;

      const bundle = await CapacitorUpdater.download({
        url: cacheBustedUrl,
        version: manifestVersion,
      });

      if (!bundle?.id) {
        throw new Error('Не удалось сохранить пакет обновления');
      }

      await CapacitorUpdater.next({ id: bundle.id });

      setOtaState({
        status: 'ready_to_restart',
        currentVersion,
        availableVersion: manifestVersion,
        pendingBundleId: bundle.id,
        error: null,
        lastCheckedAt: Date.now(),
        wasManual: manual,
      });

      return {
        status: 'ready_to_restart',
        version: manifestVersion,
        bundleId: bundle.id,
      };
    } catch {
      const errorMessage =
        'Не удалось проверить обновления — проверьте подключение к интернету';
      if (manual) {
        setOtaState({
          status:
            previousStatus === 'ready_to_restart'
              ? 'ready_to_restart'
              : 'error',
          error: errorMessage,
          lastCheckedAt: Date.now(),
          wasManual: true,
        });
      }
      return {
        status: 'error',
        error: errorMessage,
      };
    } finally {
      inFlightCheckPromise = null;
    }
  })();

  return inFlightCheckPromise;
}

/**
 * Applies a previously downloaded bundle immediately when user clicks Restart.
 */
export async function applyPendingOta(bundleId = null) {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  const targetId = bundleId || otaState.pendingBundleId;
  if (!targetId) {
    return false;
  }

  try {
    await CapacitorUpdater.set({ id: targetId });
    return true;
  } catch {
    try {
      window.location.reload();
    } catch {
      // Ignore reload failure
    }
    return false;
  }
}

/**
 * Must be called once on app startup:
 * 1. Immediately invokes CapacitorUpdater.notifyAppReady() so successful OTA bundles are not rolled back.
 * 2. Resolves currently installed bundle version.
 * 3. Schedules silent auto-check after 2s and on app resume (throttled to 5 min).
 */
export function initOtaUpdater() {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  // Always call notifyAppReady immediately on startup
  try {
    CapacitorUpdater.notifyAppReady().catch(() => {});
  } catch {
    // Ignore notifyAppReady errors on unsupported environments
  }

  if (initialized) {
    return () => {};
  }
  initialized = true;

  resolveCurrentBundleVersion().then((version) => {
    setOtaState({ currentVersion: version });
  });

  const startupTimer = window.setTimeout(() => {
    checkForOtaUpdate({ manual: false });
  }, AUTO_CHECK_DELAY_MS);

  let removed = false;
  let appStateHandle = null;

  CapacitorApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      checkForOtaUpdate({ manual: false });
    }
  })
    .then((handle) => {
      if (removed) {
        handle.remove().catch(() => {});
      } else {
        appStateHandle = handle;
      }
    })
    .catch(() => {});

  return () => {
    removed = true;
    initialized = false;
    window.clearTimeout(startupTimer);
    if (appStateHandle) {
      appStateHandle.remove().catch(() => {});
      appStateHandle = null;
    }
  };
}
