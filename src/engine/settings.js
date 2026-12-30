export const SETTINGS_STORAGE_KEY = 'meme_chess_settings_v1';
export const LEGACY_BOARD_THEME_KEY = 'meme_chess_board_theme';
export const LEGACY_SOUND_ENABLED_KEY = 'meme_chess_sound_enabled';
export const LEGACY_VFX_ENABLED_KEY = 'vfx_enabled';

const BOARD_THEME_EVENT = 'meme_chess_board_theme_change';
const SETTINGS_CHANGE_EVENT = 'meme_chess_settings_change';

const VALID_BOARD_THEMES = new Set(['slate', 'classic', 'walnut']);

export const PIECE_SETS = Object.freeze([
  Object.freeze({
    id: 'cburnett',
    name: 'Классика',
    subtitle: 'cburnett',
    basePath: '/pieces',
  }),
  Object.freeze({
    id: 'merida',
    name: 'Мерида',
    subtitle: 'merida',
    basePath: '/pieces/merida',
  }),
  Object.freeze({
    id: 'staunty',
    name: 'Стаунти',
    subtitle: 'staunty',
    basePath: '/pieces/staunty',
  }),
]);

export const DEFAULT_PIECE_SET_ID = 'cburnett';

export const DEFAULT_SETTINGS = Object.freeze({
  boardTheme: 'slate',
  pieceSet: DEFAULT_PIECE_SET_ID,
  showCoordinates: true,
  soundEnabled: true,
  movesVolume: 80,
  effectsVolume: 80,
  vfxEnabled: true,
  screenShake: true,
  autoFlipPassAndPlay: false,
  askPromotion: true,
});

const listeners = new Set();

function clampVolume(value, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function getPieceSetById(pieceSetId) {
  return PIECE_SETS.find((set) => set.id === pieceSetId) ?? PIECE_SETS[0];
}

function normalizeSettings(raw = {}) {
  const boardTheme = VALID_BOARD_THEMES.has(raw.boardTheme)
    ? raw.boardTheme
    : DEFAULT_SETTINGS.boardTheme;

  const pieceSet = PIECE_SETS.some((set) => set.id === raw.pieceSet)
    ? raw.pieceSet
    : DEFAULT_SETTINGS.pieceSet;

  return Object.freeze({
    boardTheme,
    pieceSet,
    showCoordinates:
      typeof raw.showCoordinates === 'boolean'
        ? raw.showCoordinates
        : DEFAULT_SETTINGS.showCoordinates,
    soundEnabled:
      typeof raw.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    movesVolume: clampVolume(raw.movesVolume, DEFAULT_SETTINGS.movesVolume),
    effectsVolume: clampVolume(raw.effectsVolume, DEFAULT_SETTINGS.effectsVolume),
    vfxEnabled:
      typeof raw.vfxEnabled === 'boolean'
        ? raw.vfxEnabled
        : DEFAULT_SETTINGS.vfxEnabled,
    screenShake:
      typeof raw.screenShake === 'boolean'
        ? raw.screenShake
        : DEFAULT_SETTINGS.screenShake,
    autoFlipPassAndPlay:
      typeof raw.autoFlipPassAndPlay === 'boolean'
        ? raw.autoFlipPassAndPlay
        : DEFAULT_SETTINGS.autoFlipPassAndPlay,
    askPromotion:
      typeof raw.askPromotion === 'boolean'
        ? raw.askPromotion
        : DEFAULT_SETTINGS.askPromotion,
  });
}

function readSettingsFromStorage() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_SETTINGS;
  }

  let parsed = {};
  try {
    const rawJson = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (rawJson) {
      const data = JSON.parse(rawJson);
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        parsed = data;
      }
    }
  } catch {
    parsed = {};
  }

  // Always honor existing legacy keys so prior user preferences are preserved
  // and stay consistent if anything writes directly to them.
  try {
    const legacyTheme = window.localStorage.getItem(LEGACY_BOARD_THEME_KEY);
    if (legacyTheme && VALID_BOARD_THEMES.has(legacyTheme)) {
      parsed.boardTheme = legacyTheme;
    }

    const legacySound = window.localStorage.getItem(LEGACY_SOUND_ENABLED_KEY);
    if (legacySound === 'true' || legacySound === 'false') {
      parsed.soundEnabled = legacySound === 'true';
    }

    const legacyVfx = window.localStorage.getItem(LEGACY_VFX_ENABLED_KEY);
    if (legacyVfx === 'true' || legacyVfx === 'false') {
      parsed.vfxEnabled = legacyVfx === 'true';
    }
  } catch {
    // Ignore storage access errors
  }

  return normalizeSettings(parsed);
}

let currentSettings = readSettingsFromStorage();

function persistSettings(next, prev) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      window.localStorage.setItem(LEGACY_BOARD_THEME_KEY, next.boardTheme);
      window.localStorage.setItem(
        LEGACY_SOUND_ENABLED_KEY,
        String(next.soundEnabled)
      );
      window.localStorage.setItem(
        LEGACY_VFX_ENABLED_KEY,
        String(next.vfxEnabled)
      );
    }

    if (typeof window !== 'undefined') {
      if (!prev || prev.boardTheme !== next.boardTheme) {
        window.dispatchEvent(
          new CustomEvent(BOARD_THEME_EVENT, { detail: next.boardTheme })
        );
      }
      window.dispatchEvent(
        new CustomEvent(SETTINGS_CHANGE_EVENT, { detail: next })
      );
    }
  } catch {
    // Ignore storage access errors
  }
}

function notifyListeners() {
  for (const listener of listeners) {
    try {
      listener(currentSettings);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getSettings() {
  return currentSettings;
}

export function updateSettings(partial) {
  if (!partial || typeof partial !== 'object') {
    return currentSettings;
  }

  const prev = currentSettings;
  const next = normalizeSettings({ ...prev, ...partial });

  const changed = Object.keys(DEFAULT_SETTINGS).some(
    (key) => prev[key] !== next[key]
  );

  currentSettings = next;
  persistSettings(next, prev);
  if (changed) {
    notifyListeners();
  }
  return currentSettings;
}

export function resetSettings() {
  const prev = currentSettings;
  currentSettings = DEFAULT_SETTINGS;
  persistSettings(currentSettings, prev);
  notifyListeners();
  return currentSettings;
}

export function subscribeSettings(listener) {
  if (typeof listener !== 'function') {
    return () => {};
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Sync across browser tabs if localStorage changes externally
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (
      event.key === SETTINGS_STORAGE_KEY ||
      event.key === LEGACY_BOARD_THEME_KEY ||
      event.key === LEGACY_SOUND_ENABLED_KEY ||
      event.key === LEGACY_VFX_ENABLED_KEY
    ) {
      currentSettings = readSettingsFromStorage();
      notifyListeners();
    }
  });
}
