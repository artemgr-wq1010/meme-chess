import { useCallback, useSyncExternalStore } from 'react';
import {
  ensureProfile,
  getLocalProfile,
  subscribeProfile,
  updateLocalProfile,
} from '../lib/playerProfile.js';

export function usePlayerProfile() {
  const profile = useSyncExternalStore(
    subscribeProfile,
    getLocalProfile,
    getLocalProfile
  );

  const saveProfile = useCallback(async (overrides) => {
    return ensureProfile(overrides);
  }, []);

  const updateLocal = useCallback((partial) => updateLocalProfile(partial), []);

  return {
    profile,
    saveProfile,
    updateLocalProfile: updateLocal,
  };
}
