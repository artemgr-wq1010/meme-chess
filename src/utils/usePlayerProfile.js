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

  const saveProfile = useCallback(async ({ username, avatarColor }) => {
    return ensureProfile({ username, avatarColor });
  }, []);

  const updateLocal = useCallback((partial) => updateLocalProfile(partial), []);

  return {
    profile,
    saveProfile,
    updateLocalProfile: updateLocal,
  };
}
