import { isValidAvatarUrl } from './avatarUtils.js';
import { isOnlineConfigured, supabase } from './supabase.js';

const PROFILE_STORAGE_KEY = 'meme_chess_player_profile_v1';

export const AVATAR_COLORS = Object.freeze([
  '#3b82f6',
  '#81b64c',
  '#26c2a3',
  '#8b5cf6',
  '#e09f24',
  '#e05252',
  '#ec4899',
  '#64748b',
]);

export const DEFAULT_AVATAR_COLOR = AVATAR_COLORS[0];

const listeners = new Set();

function generateUuid() {
  try {
    if (
      typeof crypto !== 'undefined' &&
      typeof crypto.randomUUID === 'function'
    ) {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function generateDefaultUsername() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `Игрок-${num}`;
}

export function validateUsername(rawName) {
  const trimmed = typeof rawName === 'string' ? rawName.trim() : '';
  if (trimmed.length < 2) {
    return { valid: false, value: trimmed, error: 'Ник должен содержать минимум 2 символа' };
  }
  if (trimmed.length > 16) {
    return { valid: false, value: trimmed, error: 'Ник не должен превышать 16 символов' };
  }
  return { valid: true, value: trimmed, error: null };
}

function normalizeProfile(raw) {
  const id =
    typeof raw?.id === 'string' && raw.id.length >= 16
      ? raw.id
      : generateUuid();
  const checkedName = validateUsername(raw?.username);
  const username = checkedName.valid
    ? checkedName.value
    : generateDefaultUsername();
  const avatarColor = AVATAR_COLORS.includes(raw?.avatarColor)
    ? raw.avatarColor
    : DEFAULT_AVATAR_COLOR;
  const rawAvatarUrl = raw?.avatarUrl ?? raw?.avatar_url ?? null;
  const avatarUrl = isValidAvatarUrl(rawAvatarUrl) ? rawAvatarUrl : null;

  return Object.freeze({
    id,
    username,
    avatarColor,
    avatarUrl,
    isCustomUsername: Boolean(raw?.isCustomUsername),
    rating: Number.isFinite(Number(raw?.rating)) ? Number(raw.rating) : 1000,
    bestRating: Number.isFinite(Number(raw?.bestRating))
      ? Number(raw.bestRating)
      : 1000,
    wins: Number.isFinite(Number(raw?.wins)) ? Number(raw.wins) : 0,
    losses: Number.isFinite(Number(raw?.losses)) ? Number(raw.losses) : 0,
    draws: Number.isFinite(Number(raw?.draws)) ? Number(raw.draws) : 0,
    gamesPlayed: Number.isFinite(Number(raw?.gamesPlayed))
      ? Number(raw.gamesPlayed)
      : 0,
    brilliantCount: Number.isFinite(Number(raw?.brilliantCount))
      ? Number(raw.brilliantCount)
      : 0,
  });
}

function persistLocalProfile(profile) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Ignore storage quota/restriction
  }
}

function readLocalProfile() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return normalizeProfile({});
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const normalized = normalizeProfile(parsed);
        if (parsed.id !== normalized.id || parsed.username !== normalized.username) {
          persistLocalProfile(normalized);
        }
        return normalized;
      }
    }
  } catch {
    // Fall through to generate fresh profile
  }
  const fresh = normalizeProfile({ isCustomUsername: false });
  persistLocalProfile(fresh);
  return fresh;
}

let currentProfile = readLocalProfile();

function notifyListeners() {
  for (const listener of listeners) {
    try {
      listener(currentProfile);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getLocalProfile() {
  return currentProfile;
}

export function updateLocalProfile(partial) {
  if (!partial || typeof partial !== 'object') {
    return currentProfile;
  }
  const next = normalizeProfile({
    ...currentProfile,
    ...partial,
  });
  currentProfile = next;
  persistLocalProfile(next);
  notifyListeners();
  return currentProfile;
}

export function subscribeProfile(listener) {
  if (typeof listener !== 'function') {
    return () => {};
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Ensures the player's profile row exists in Supabase `profiles` and syncs
 * username/avatar_color + latest rating/stats from server.
 */
export async function ensureProfile(overrides = null) {
  let local = currentProfile;

  if (overrides && typeof overrides === 'object') {
    const nextFields = {};
    if (typeof overrides.username === 'string') {
      const check = validateUsername(overrides.username);
      if (!check.valid) {
        throw new Error(check.error);
      }
      nextFields.username = check.value;
      nextFields.isCustomUsername = true;
    }
    if (typeof overrides.avatarColor === 'string') {
      nextFields.avatarColor = overrides.avatarColor;
    }
    if ('avatarUrl' in overrides) {
      nextFields.avatarUrl = isValidAvatarUrl(overrides.avatarUrl)
        ? overrides.avatarUrl
        : null;
    }
    if (Object.keys(nextFields).length > 0) {
      local = updateLocalProfile(nextFields);
    }
  }

  if (!isOnlineConfigured || !supabase) {
    return local;
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: local.id,
        username: local.username,
        avatar_color: local.avatarColor,
        avatar_url: local.avatarUrl ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select(
      'id, username, avatar_color, avatar_url, rating, best_rating, wins, losses, draws, games_played, brilliant_count'
    )
    .single();

  if (error) {
    throw error;
  }

  if (data) {
    return updateLocalProfile({
      id: data.id,
      username: data.username,
      avatarColor: data.avatar_color,
      avatarUrl: data.avatar_url ?? null,
      rating: data.rating,
      bestRating: data.best_rating,
      wins: data.wins,
      losses: data.losses,
      draws: data.draws,
      gamesPlayed: data.games_played,
      brilliantCount: data.brilliant_count,
    });
  }

  return local;
}

export async function fetchProfileById(profileId) {
  if (!isOnlineConfigured || !supabase || !profileId) {
    return null;
  }
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, username, avatar_color, avatar_url, rating, best_rating, wins, losses, draws, games_played'
    )
    .eq('id', profileId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    username: data.username,
    avatarColor: data.avatar_color,
    avatarUrl: data.avatar_url ?? null,
    rating: data.rating,
    bestRating: data.best_rating,
    wins: data.wins,
    losses: data.losses,
    draws: data.draws,
    gamesPlayed: data.games_played,
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === PROFILE_STORAGE_KEY) {
      currentProfile = readLocalProfile();
      notifyListeners();
    }
  });
}
