import { useSyncExternalStore } from 'react';
import { getOtaState, subscribeOtaState } from '../lib/otaUpdater.js';

export function useOtaState() {
  return useSyncExternalStore(subscribeOtaState, getOtaState, getOtaState);
}
