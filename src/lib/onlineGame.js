import { getTimeControlById } from '../utils/timeControls.js';
import { generateRoomCode } from './onlineLobby.js';
import { fetchProfileById } from './playerProfile.js';
import { isOnlineConfigured, supabase } from './supabase.js';

const ACTIVE_GAME_STORAGE_KEY = 'meme_chess_active_online_game_v1';
const SNAPSHOTS_STORAGE_PREFIX = 'meme_chess_online_snapshots_v1_';

// ---------------------------------------------------------------------------
// Active Online Match persistence (for F5 / HomePage return banner)
// ---------------------------------------------------------------------------

export function saveActiveOnlineGame(meta) {
  if (!meta?.gameId) return;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        ACTIVE_GAME_STORAGE_KEY,
        JSON.stringify({
          gameId: meta.gameId,
          roomCode: meta.roomCode ?? null,
          opponentName: meta.opponentName ?? null,
          timeControl: meta.timeControl ?? null,
          energyMode: meta.energyMode ?? null,
          isRated: Boolean(meta.isRated),
          savedAt: Date.now(),
        })
      );
    }
  } catch {
    // Ignore storage quota/access issues
  }
}

export function loadActiveOnlineGame() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(ACTIVE_GAME_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.gameId === 'string' && parsed.gameId.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt JSON
  }
  return null;
}

export function clearActiveOnlineGame(expectedGameId = null) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (expectedGameId) {
        const current = loadActiveOnlineGame();
        if (current && current.gameId !== expectedGameId) {
          return;
        }
      }
      window.localStorage.removeItem(ACTIVE_GAME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Verifies the stored active online game against Supabase.
 * Automatically clears localStorage if the game is already finished/abandoned/deleted.
 */
export async function verifyActiveOnlineGame(playerId) {
  const stored = loadActiveOnlineGame();
  if (!stored?.gameId) {
    return null;
  }

  if (!isOnlineConfigured || !supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from('games')
    .select(
      'id, status, room_code, time_control, energy_mode, is_rated, white_id, black_id'
    )
    .eq('id', stored.gameId)
    .maybeSingle();

  if (error) {
    // Network blip: keep stored info without wiping so user can still try to reconnect
    return stored;
  }

  if (
    !data ||
    (data.status !== 'draft' && data.status !== 'playing') ||
    (playerId && data.white_id !== playerId && data.black_id !== playerId)
  ) {
    clearActiveOnlineGame(stored.gameId);
    return null;
  }

  const opponentId =
    playerId === data.white_id
      ? data.black_id
      : playerId === data.black_id
        ? data.white_id
        : null;
  const opponentProfile = opponentId ? await fetchProfileById(opponentId) : null;

  const fresh = {
    gameId: data.id,
    roomCode: data.room_code,
    opponentName: opponentProfile?.username || stored.opponentName || 'Соперник',
    timeControl: data.time_control,
    energyMode: data.energy_mode,
    isRated: Boolean(data.is_rated),
    status: data.status,
  };
  saveActiveOnlineGame(fresh);
  return fresh;
}

// ---------------------------------------------------------------------------
// Session-cached snapshots (preserves full Game Review even across F5 reload)
// ---------------------------------------------------------------------------

export function saveOnlineSnapshotsCache(gameId, snapshots) {
  if (!gameId || !Array.isArray(snapshots) || snapshots.length === 0) return;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(
        `${SNAPSHOTS_STORAGE_PREFIX}${gameId}`,
        JSON.stringify(snapshots)
      );
    }
  } catch {
    // Ignore sessionStorage quota overflow on very long games
  }
}

export function loadOnlineSnapshotsCache(gameId) {
  if (!gameId) return null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(
        `${SNAPSHOTS_STORAGE_PREFIX}${gameId}`
      );
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
    }
  } catch {
    return null;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Game Loading & Synchronization Queries
// ---------------------------------------------------------------------------

export async function fetchOnlineGameFull(gameId) {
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
    game: data,
    whiteProfile,
    blackProfile,
  };
}

export async function fetchOnlineGameRow(gameId) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return null;
  }

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('id', gameId)
    .maybeSingle();

  if (error) {
    return null;
  }
  return data;
}

/**
 * White-only initialization of initial board state when status === 'playing'
 * and game_state is still null.
 */
export async function initializeOnlineGameState(gameId, initialGameState) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return null;
  }

  const { data, error } = await supabase
    .from('games')
    .update({
      game_state: initialGameState,
      updated_at: new Date().toISOString(),
    })
    .eq('id', gameId)
    .eq('status', 'playing')
    .is('game_state', null)
    .select('*')
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

/**
 * White-only initialization of 4 random draft pairs when status === 'draft'
 * and draft_state is still null.
 */
export async function initializeOnlineDraftState(gameId, draftState) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return null;
  }

  const { data, error } = await supabase
    .from('games')
    .update({
      draft_state: draftState,
      updated_at: new Date().toISOString(),
    })
    .eq('id', gameId)
    .eq('status', 'draft')
    .is('draft_state', null)
    .select('*')
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

/**
 * Submits one online draft pick. After round 4, transitions game directly to
 * 'playing' with final white_deck, black_deck, and initial game_state.
 */
export async function submitOnlineDraftPick({
  gameId,
  nextDraftState,
  finished,
  whiteDeck,
  blackDeck,
  initialGameState,
}) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    throw new Error('Онлайн временно не настроен');
  }

  const payload = {
    draft_state: nextDraftState,
    updated_at: new Date().toISOString(),
  };

  if (finished) {
    payload.status = 'playing';
    payload.white_deck = whiteDeck;
    payload.black_deck = blackDeck;
    payload.game_state = initialGameState;
    payload.move_count = 0;
    payload.last_move_at = null;
  }

  const { data, error } = await supabase
    .from('games')
    .update(payload)
    .eq('id', gameId)
    .eq('status', 'draft')
    .select('*')
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

/**
 * Optimistically guarded move / ability commit using `.eq('move_count', prevMoveCount)`.
 */
export async function submitOnlineMove({
  gameId,
  prevMoveCount,
  nextGameState,
  lastEvent,
  whiteTimeMs,
  blackTimeMs,
  lastMoveAt,
}) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    throw new Error('Онлайн временно не настроен');
  }

  const { data, error } = await supabase
    .from('games')
    .update({
      game_state: nextGameState,
      last_event: lastEvent ?? null,
      white_time_ms: typeof whiteTimeMs === 'number' ? Math.max(0, Math.round(whiteTimeMs)) : null,
      black_time_ms: typeof blackTimeMs === 'number' ? Math.max(0, Math.round(blackTimeMs)) : null,
      last_move_at: lastMoveAt,
      move_count: prevMoveCount + 1,
      updated_at: new Date().toISOString(),
    })
    .eq('id', gameId)
    .eq('status', 'playing')
    .eq('move_count', prevMoveCount)
    .select('*')
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data; // null means concurrent write conflict -> caller should re-sync
}

/**
 * Calls idempotent SQL RPC `finish_online_game` (updates status, winner, reason, Elo).
 */
export async function finishOnlineGameRpc({
  gameId,
  winner,
  reason,
  whiteBrilliants = 0,
  blackBrilliants = 0,
  finalWhiteTimeMs = undefined,
  finalBlackTimeMs = undefined,
}) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return null;
  }

  // Persist zeroed clock on timeout if provided before finishing
  if (typeof finalWhiteTimeMs === 'number' || typeof finalBlackTimeMs === 'number') {
    const timePatch = {};
    if (typeof finalWhiteTimeMs === 'number') {
      timePatch.white_time_ms = Math.max(0, Math.round(finalWhiteTimeMs));
    }
    if (typeof finalBlackTimeMs === 'number') {
      timePatch.black_time_ms = Math.max(0, Math.round(finalBlackTimeMs));
    }
    await supabase
      .from('games')
      .update(timePatch)
      .eq('id', gameId)
      .eq('status', 'playing');
  }

  const { data, error } = await supabase.rpc('finish_online_game', {
    p_game_id: gameId,
    p_winner: winner,
    p_reason: reason,
    p_white_brilliants: Math.max(0, Math.floor(whiteBrilliants || 0)),
    p_black_brilliants: Math.max(0, Math.floor(blackBrilliants || 0)),
  });

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Marks rematch_white = true or rematch_black = true on a finished game.
 */
export async function requestOnlineRematch({ gameId, color }) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    throw new Error('Онлайн временно не настроен');
  }

  const field = color === 'white' ? 'rematch_white' : 'rematch_black';
  const { data, error } = await supabase
    .from('games')
    .update({
      [field]: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', gameId)
    .eq('status', 'finished')
    .select('*')
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

/**
 * Called strictly by the previous game's white_id once BOTH rematch flags are true.
 * Creates a new game with swapped colors and writes its id into `next_game_id`.
 */
export async function createOnlineRematchGame(sourceGame) {
  if (!isOnlineConfigured || !supabase || !sourceGame?.id) {
    return null;
  }

  const tc = getTimeControlById(sourceGame.time_control);
  const initialMs = tc.initialMs;
  const isDraft = sourceGame.deck_mode === 'draft';
  const nextStatus = isDraft ? 'draft' : 'playing';

  // Swap colors: previous black becomes new white, previous white becomes new black
  const nextWhiteId = sourceGame.black_id;
  const nextBlackId = sourceGame.white_id;
  const nextWhiteDeck = isDraft ? null : sourceGame.black_deck;
  const nextBlackDeck = isDraft ? null : sourceGame.white_deck;

  let created = null;
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const roomCode = generateRoomCode();
    const { data, error } = await supabase
      .from('games')
      .insert({
        room_code: roomCode,
        status: nextStatus,
        is_rated: Boolean(sourceGame.is_rated),
        time_control: sourceGame.time_control,
        energy_mode: sourceGame.energy_mode,
        deck_mode: sourceGame.deck_mode,
        white_id: nextWhiteId,
        black_id: nextBlackId,
        white_deck: nextWhiteDeck,
        black_deck: nextBlackDeck,
        white_time_ms: initialMs,
        black_time_ms: initialMs,
        move_count: 0,
      })
      .select('id')
      .single();

    if (!error && data) {
      created = data;
      break;
    }
    lastError = error;
    if (error?.code !== '23505') {
      break;
    }
  }

  if (!created) {
    throw lastError || new Error('Не удалось создать партию реванша');
  }

  // Link next_game_id atomically (guarded by next_game_id IS NULL)
  const { data: linked, error: linkError } = await supabase
    .from('games')
    .update({
      next_game_id: created.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sourceGame.id)
    .is('next_game_id', null)
    .select('next_game_id')
    .maybeSingle();

  if (linkError) {
    throw linkError;
  }

  return linked?.next_game_id ?? created.id;
}

// ---------------------------------------------------------------------------
// Realtime Subscription + Lightweight Presence
// ---------------------------------------------------------------------------

export function subscribeToOnlineGame({
  gameId,
  playerId,
  onGameUpdate,
  onPresenceChange,
}) {
  if (!isOnlineConfigured || !supabase || !gameId) {
    return () => {};
  }

  const channel = supabase.channel(`online-game-${gameId}`, {
    config: {
      presence: {
        key: playerId || `spectator-${Math.random().toString(36).slice(2, 8)}`,
      },
    },
  });

  channel.on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'games',
      filter: `id=eq.${gameId}`,
    },
    (payload) => {
      if (payload?.new) {
        onGameUpdate?.(payload.new);
      }
    }
  );

  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState();
    const onlineIds = new Set(Object.keys(state || {}));
    onPresenceChange?.(onlineIds);
  });

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED' && playerId) {
      try {
        await channel.track({
          player_id: playerId,
          online_at: new Date().toISOString(),
        });
      } catch {
        // Presence is optional; ignore track errors
      }
    }
  });

  return () => {
    supabase.removeChannel(channel);
  };
}
