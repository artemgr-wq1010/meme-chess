import { getSettings, updateSettings } from '../engine/settings.js';

export function isVfxEnabled() {
  return Boolean(getSettings().vfxEnabled);
}

export function setVfxEnabled(enabled) {
  const next = updateSettings({ vfxEnabled: Boolean(enabled) });
  return next.vfxEnabled;
}

export function toggleVfxEnabled() {
  return setVfxEnabled(!isVfxEnabled());
}

export function isScreenShakeEnabled() {
  return Boolean(getSettings().screenShake);
}

export function setScreenShakeEnabled(enabled) {
  const next = updateSettings({ screenShake: Boolean(enabled) });
  return next.screenShake;
}

export function prefersReducedMotion() {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    // Ignore matchMedia errors
  }
  return false;
}

export function shouldUseFullVfx() {
  return isVfxEnabled() && !prefersReducedMotion();
}

/**
 * Resolves multi-level screen shake strength ('light' | 'medium' | 'heavy' | null)
 * from lastEvent while respecting reduced-motion, vfx_enabled, and screenShake.
 */
export function getShakeLevel(lastEvent) {
  if (!lastEvent || !shouldUseFullVfx() || !isScreenShakeEnabled()) {
    return null;
  }
  if (lastEvent.abilityId === 'captivity') {
    return 'light';
  }
  if (
    lastEvent.abilityId === 'interrogation' &&
    lastEvent.vfxData?.meta?.revealedRealKing === true
  ) {
    return 'heavy';
  }
  const raw = lastEvent.fx?.shake;
  if (!raw) {
    return null;
  }
  if (raw === 'light' || raw === 'medium' || raw === 'heavy') {
    return raw;
  }
  return 'medium';
}

export function getShakeClassName(level) {
  if (level === 'heavy') return 'animate-shake-heavy';
  if (level === 'medium') return 'animate-shake-medium';
  if (level === 'light') return 'animate-shake-light';
  return '';
}

export function getShakeDurationMs(level) {
  if (level === 'heavy') return 460;
  if (level === 'medium') return 360;
  if (level === 'light') return 240;
  return 0;
}
