import { useCallback, useSyncExternalStore } from 'react';
import {
  getSettings,
  resetSettings,
  subscribeSettings,
  updateSettings,
} from '../engine/settings.js';

export function useSettings() {
  const settings = useSyncExternalStore(
    subscribeSettings,
    getSettings,
    getSettings
  );

  const update = useCallback((partial) => updateSettings(partial), []);
  const reset = useCallback(() => resetSettings(), []);

  return {
    settings,
    updateSettings: update,
    resetSettings: reset,
  };
}
