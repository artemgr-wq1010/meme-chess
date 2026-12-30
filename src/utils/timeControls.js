const TIME_CONTROL_STORAGE_KEY = 'meme_chess_time_control';

export const DEFAULT_TIME_CONTROL_ID = '3+2';

export const TIME_CONTROLS = Object.freeze([
  Object.freeze({
    id: '1+0',
    label: '1+0',
    category: 'Пуля',
    description: '60 сек · +0 сек',
    initialMs: 60_000,
    incrementMs: 0,
  }),
  Object.freeze({
    id: '3+2',
    label: '3+2',
    category: 'Блиц',
    description: '3 мин · +2 сек',
    initialMs: 180_000,
    incrementMs: 2_000,
  }),
  Object.freeze({
    id: '5+0',
    label: '5+0',
    category: 'Блиц',
    description: '5 мин · +0 сек',
    initialMs: 300_000,
    incrementMs: 0,
  }),
  Object.freeze({
    id: 'unlimited',
    label: 'Без таймера',
    category: 'Свободно',
    description: 'Без ограничения',
    initialMs: null,
    incrementMs: 0,
  }),
]);

export function getTimeControlById(id) {
  return (
    TIME_CONTROLS.find((tc) => tc.id === id) ??
    TIME_CONTROLS.find((tc) => tc.id === DEFAULT_TIME_CONTROL_ID) ??
    TIME_CONTROLS[1]
  );
}

export function getSavedTimeControlId() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(TIME_CONTROL_STORAGE_KEY);
      if (stored && TIME_CONTROLS.some((tc) => tc.id === stored)) {
        return stored;
      }
    }
  } catch {
    // Ignore storage restrictions
  }
  return DEFAULT_TIME_CONTROL_ID;
}

export function saveTimeControlId(id) {
  const valid = getTimeControlById(id).id;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TIME_CONTROL_STORAGE_KEY, valid);
    }
  } catch {
    // Ignore storage restrictions
  }
  return valid;
}

/**
 * Formats remaining time in milliseconds:
 * - >= 20s: M:SS (e.g., 2:54)
 * - < 20s:  M:SS.d (e.g., 0:09.4)
 */
export function formatClockMs(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms)) {
    return '';
  }

  const clamped = Math.max(0, ms);

  if (clamped < 20_000) {
    const totalTenths = Math.floor(clamped / 100);
    const tenths = totalTenths % 10;
    const totalSeconds = Math.floor(totalTenths / 10);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
  }

  const totalSeconds = Math.floor(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
