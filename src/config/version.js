import { Capacitor } from '@capacitor/core';

export const APP_NAME = 'Мемные шахматы';
export const APP_VERSION = '1.0.0';

// Замените на реальный URL вашего сайта (например, https://meme-chess.vercel.app)
export const PUBLIC_SITE_URL = 'https://ТВОЙ_САЙТ';

export function getPublicInviteBaseUrl() {
  if (Capacitor.isNativePlatform()) {
    return PUBLIC_SITE_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return PUBLIC_SITE_URL.replace(/\/+$/, '');
}
