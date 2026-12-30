export const SETTINGS_STORAGE_KEY = 'meme_chess_settings_v1';
export const LEGACY_BOARD_THEME_KEY = 'meme_chess_board_theme';
export const LEGACY_SOUND_ENABLED_KEY = 'meme_chess_sound_enabled';
export const LEGACY_VFX_ENABLED_KEY = 'vfx_enabled';

const BOARD_THEME_EVENT = 'meme_chess_board_theme_change';
const SETTINGS_CHANGE_EVENT = 'meme_chess_settings_change';

const VALID_BOARD_THEMES = new Set(['slate', 'classic', 'walnut']);

export const UI_THEMES = Object.freeze([
  Object.freeze({
    id: 'graphite',
    name: 'Тёплый графит',
    sidebar: '#262421',
    main: '#302e2b',
    card: '#383531',
  }),
  Object.freeze({
    id: 'charcoal',
    name: 'Нейтральный',
    sidebar: '#141518',
    main: '#1c1d21',
    card: '#24262b',
  }),
  Object.freeze({
    id: 'black',
    name: 'Чёрный',
    sidebar: '#050506',
    main: '#0b0b0d',
    card: '#141418',
  }),
  Object.freeze({
    id: 'slate',
    name: 'Сине-серый',
    sidebar: '#151a23',
    main: '#1e2430',
    card: '#262e3d',
  }),
  Object.freeze({
    id: 'light',
    name: 'Светлый',
    sidebar: '#dedbd4',
    main: '#eae8e3',
    card: '#ffffff',
  }),
]);

export const UI_ACCENTS = Object.freeze([
  Object.freeze({ id: 'green', name: 'Зелёный', swatch: '#81b64c' }),
  Object.freeze({ id: 'blue', name: 'Синий', swatch: '#3b82f6' }),
  Object.freeze({ id: 'teal', name: 'Бирюзовый', swatch: '#26c2a3' }),
  Object.freeze({ id: 'purple', name: 'Фиолетовый', swatch: '#8b5cf6' }),
  Object.freeze({ id: 'amber', name: 'Янтарный', swatch: '#e09f24' }),
  Object.freeze({ id: 'red', name: 'Красный', swatch: '#e05252' }),
  Object.freeze({
    id: 'mono',
    name: 'Монохром',
    swatch: '#f4f4f5',
    swatchLight: '#18181b',
  }),
]);

export const DEFAULT_UI_THEME_ID = 'graphite';
export const DEFAULT_UI_ACCENT_ID = 'green';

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
  uiTheme: DEFAULT_UI_THEME_ID,
  uiAccent: DEFAULT_UI_ACCENT_ID,
  uiGlow: false,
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
  const uiTheme = UI_THEMES.some((t) => t.id === raw.uiTheme)
    ? raw.uiTheme
    : DEFAULT_SETTINGS.uiTheme;

  const uiAccent = UI_ACCENTS.some((a) => a.id === raw.uiAccent)
    ? raw.uiAccent
    : DEFAULT_SETTINGS.uiAccent;

  const boardTheme = VALID_BOARD_THEMES.has(raw.boardTheme)
    ? raw.boardTheme
    : DEFAULT_SETTINGS.boardTheme;

  const pieceSet = PIECE_SETS.some((set) => set.id === raw.pieceSet)
    ? raw.pieceSet
    : DEFAULT_SETTINGS.pieceSet;

  return Object.freeze({
    uiTheme,
    uiAccent,
    uiGlow:
      typeof raw.uiGlow === 'boolean' ? raw.uiGlow : DEFAULT_SETTINGS.uiGlow,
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

export function applyUiThemeToDocument(settings) {
  if (typeof document === 'undefined' || !document.documentElement) {
    return;
  }
  const root = document.documentElement;
  root.setAttribute('data-ui-theme', settings.uiTheme);
  root.setAttribute('data-ui-accent', settings.uiAccent);
  root.setAttribute('data-ui-glow', settings.uiGlow ? 'on' : 'off');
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
applyUiThemeToDocument(currentSettings);

function persistSettings(next, prev) {
  applyUiThemeToDocument(next);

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
      applyUiThemeToDocument(currentSettings);
      notifyListeners();
    }
  });
}
