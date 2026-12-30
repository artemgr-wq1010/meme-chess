import { getTimeControlById } from '../utils/timeControls.js';
import { fetchProfileById } from './playerProfile.js';
import { isOnlineConfigured, supabase } from './supabase.js';

// 32 unambiguous uppercase symbols (no 0/O/1/I)
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
const REST_BASE_URL =
  typeof env.VITE_SUPABASE_URL === 'string'
    ? env.VITE_SUPABASE_URL.trim().replace(/\/$/, '')
    : '';
const REST_ANON_KEY =
  typeof env.VITE_SUPABASE_ANON_KEY === 'string'
    ? env.VITE_SUPABASE_ANON_KEY.trim()
    : '';

export function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function sanitizeRoomCodeInput(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function formatOnlineError(error, fallback = 'Не удалось выполнить запрос') {
  const msg = String(error?.message || error?.details || '');
  if (!msg) return fallback;
  if (
    msg.includes('Could not find the function') ||
    msg.includes('does not exist') ||
    msg.includes('relation')
  ) {
    return 'Таблицы Supabase ещё не созданы — запустите supabase/schema.sql в Supabase SQL Editor.';
  }
  return msg;
}

// ---------------------------------------------------------------------------
// Quick Play Matchmaking (Rated)
// ---------------------------------------------------------------------------

export async function findOrJoinMatch({
  playerId,
  rating,
  timeControl,
  energyMode,
  deckMode,
  deck,
}) {
  if (!isOnlineConfigured || !supabase) {
    throw new Error('Онлайн временно не настроен');
  }

  const { data, error } = await supabase.rpc('find_or_join_match', {
    p_player_id: playerId,
    p_time_control: timeControl,
    p_energy_mode: energyMode,
    p_deck_mode: deckMode,
    p_deck: deckMode === 'draft' ? null : deck,
    p_rating: rating ?? 1000,
  });

  if (error) {
    throw error;
  }

  return {
    gameId: data || null,
    queued: !data,
  };
}

export async function heartbeatMatchmaking(playerId) {
  if (!isOnlineConfigured || !supabase || !playerId) {
    return;
  }
  await supabase
    .from('matchmaking_queue')
    .update({ created_at: new Date().toISOString() })
    .eq('player_id', playerId);
}

export async function leaveMatchmaking(playerId) {
  if (!isOnlineConfigured || !supabase || !playerId) {
    return;
  }
  await supabase
    .from('matchmaking_queue')
    .delete()
    .eq('player_id', playerId);
}

/**
 * Best-effort keepalive cleanup when user closes/refreshes the browser tab.
 */
export function leaveMatchmakingBeacon(playerId) {
  if (!REST_BASE_URL || !REST_ANON_KEY || !playerId || typeof fetch !== 'function') {
    return;
  }
  const url = `${REST_BASE_URL}/rest/v1/matchmaking_queue?player_id=eq.${encodeURIComponent(
    playerId
  )}`;
  try {
    fetch(url, {
      method: 'DELETE',
      keepalive: true,
      headers: {
        apikey: REST_ANON_KEY,
        Authorization: `Bearer ${REST_ANON_KEY}`,
      },
    }).catch(() => {});
  } catch {
    // Ignore unload errors
  }
}

export async function getQueueCount() {
  if (!isOnlineConfigured || !supabase) {
    return null;
  }
  const cutoff = new Date(Date.now() - 90_000).toISOString();
  const { count, error } = await supabase
    .from('matchmaking_queue')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', cutoff);

  if (error) {
    return null;
  }
  return typeof count === 'number' ? count : null;
}

export async function pollMatchedGame(playerId, sinceIso) {
  if (!isOnlineConfigured || !supabase || !playerId) {
    return null;
  }

  const { data, error } = await supabase
    .from('games')
    .select('id, status, white_id, black_id, created_at')
    .or(`white_id.eq.${playerId},black_id.eq.${playerId}`)
    .in('status', ['draft', 'playing'])
    .gte('created_at', sinceIso)
    .order('created_at', { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) {
    return null;
  }

  return data[0];
}

export function subscribeToMatchedGame(playerId, onGameFound) {
  if (!isOnlineConfigured || !supabase || !playerId) {
    return () => {};
  }

  const handleInsert = (payload) => {
    const row = payload?.new;
    if (
      row &&
      (row.status === 'draft' || row.status === 'playing') &&
      (row.white_id === playerId || row.black_id === playerId)
    ) {
      onGameFound(row);
    }
  };

  const channel = supabase
    .channel(`mm-${playerId}-${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'games',
        filter: `white_id=eq.${playerId}`,
      },
      handleInsert
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'games',
        filter: `black_id=eq.${playerId}`,
      },
      handleInsert
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// Private Rooms by 4-char code (Unrated)
// ---------------------------------------------------------------------------

export async function createPrivateRoom({
  playerId,
  timeControl,
  energyMode,
  deckMode,
  deck,
}) {
  if (!isOnlineConfigured || !supabase) {
    throw new Error('Онлайн временно не настроен');
  }

  const tc = getTimeControlById(timeControl);
  const initialMs = tc.initialMs;

  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const roomCode = generateRoomCode();
    const { data, error } = await supabase
      .from('games')
      .insert({
        room_code: roomCode,
        status: 'waiting',
        is_rated: false,
        time_control: tc.id,
        energy_mode: energyMode,
        deck_mode: deckMode,
        white_id: playerId,
        white_deck: deckMode === 'draft' ? null : deck,
        white_time_ms: initialMs,
        black_time_ms: initialMs,
        move_count: 0,
      })
      .select('id, room_code, status, time_control, energy_mode, deck_mode, white_id, black_id')
      .single();

    if (!error && data) {
      return data;
    }

    lastError = error;
    // Retry only on unique room_code collision (23505)
    if (error?.code !== '23505') {
      break;
    }
  }

  throw lastError || new Error('Не удалось создать комнату');
}

export async function joinPrivateRoomByCode({ code, playerId, deck }) {
  if (!isOnlineConfigured || !supabase) {
    throw new Error('Онлайн временно не настроен');
  }

  const cleanCode = sanitizeRoomCodeInput(code);
  if (cleanCode.length !== 4) {
    throw new Error('Введите 4-значный код комнаты');
  }

  const { data, error } = await supabase.rpc('join_room_by_code', {
    p_code: cleanCode,
    p_player_id: playerId,
    p_deck: deck,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function cancelPrivateRoom(gameId, playerId) {
  if (!isOnlineConfigured || !supabase || !gameId || !playerId) {
    return;
  }
  await supabase
    .from('games')
    .delete()
    .eq('id', gameId)
    .eq('white_id', playerId)
    .eq('status', 'waiting');
}

export function cancelPrivateRoomBeacon(gameId, playerId) {
  if (
    !REST_BASE_URL ||
    !REST_ANON_KEY ||
    !gameId ||
    !playerId ||
    typeof fetch !== 'function'
  ) {
    return;
  }
  const url = `${REST_BASE_URL}/rest/v1/games?id=eq.${encodeURIComponent(
    gameId
  )}&white_id=eq.${encodeURIComponent(playerId)}&status=eq.waiting`;
  try {
    fetch(url, {
      method: 'DELETE',
      keepalive: true,
      headers: {
        apikey: REST_ANON_KEY,
        Authorization: `Bearer ${REST_ANON_KEY}`,
      },
    }).catch(() => {});
  } catch {
    // Ignore unload errors
  }
}

export async function pollPrivateRoom(gameId) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return null;
  }
  const { data, error } = await supabase
    .from('games')
    .select('id, room_code, status, white_id, black_id')
    .eq('id', gameId)
    .maybeSingle();

  if (error) {
    return null;
  }
  return data;
}

export function subscribeToPrivateRoom(gameId, onRoomUpdate) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return () => {};
  }

  const channel = supabase
    .channel(`room-${gameId}-${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'games',
        filter: `id=eq.${gameId}`,
      },
      (payload) => {
        if (payload?.new) {
          onRoomUpdate(payload.new);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function fetchOnlineGameWithProfiles(gameId) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return null;
  }

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('id', gameId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const [whiteProfile, blackProfile] = await Promise.all([
    fetchProfileById(data.white_id),
    fetchProfileById(data.black_id),
  ]);

  return {
    ...data,
    whiteProfile,
    blackProfile,
  };
}
