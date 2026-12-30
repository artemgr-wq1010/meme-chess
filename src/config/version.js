import { Capacitor } from '@capacitor/core';
import versionConfig from './version.json' with { type: 'json' };

export const APP_NAME = 'Мемные шахматы';
export const APP_VERSION = versionConfig.version;
export const MIN_NATIVE_VERSION = versionConfig.minNativeVersion;
export const PUBLIC_SITE_URL = versionConfig.publicSiteUrl;

export function getPublicInviteBaseUrl() {
  if (Capacitor.isNativePlatform()) {
    return PUBLIC_SITE_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return PUBLIC_SITE_URL.replace(/\/+$/, '');
}
