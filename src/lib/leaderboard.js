import { formatOnlineError } from './onlineLobby.js';
import { ensureProfile } from './playerProfile.js';
import { isOnlineConfigured, supabase } from './supabase.js';

const TOP_LIMIT = 50;
const RECENT_GAMES_LIMIT = 8;

export function calcWinRate(wins, gamesPlayed) {
  const total = Number(gamesPlayed) || 0;
  if (total <= 0) return null;
  const w = Math.max(0, Number(wins) || 0);
  return Math.round((w / total) * 100);
}

export function formatRelativeTimeRu(isoString, nowMs = Date.now()) {
  if (!isoString) return '—';
  const ts = Date.parse(isoString);
  if (!Number.isFinite(ts)) return '—';

  const diffMs = Math.max(0, nowMs - ts);
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMs / 3_600_000);
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffMin < 1) return 'только что';
  if (diffMin < 60) return `${diffMin} мин назад`;
  if (diffHours < 24) return `${diffHours} ч назад`;
  if (diffDays === 1) return 'вчера';
  if (diffDays < 7) return `${diffDays} дн назад`;

  const date = new Date(ts);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function normalizeLeaderRow(row, rank) {
  const wins = Number(row.wins) || 0;
  const losses = Number(row.losses) || 0;
  const draws = Number(row.draws) || 0;
  const gamesPlayed = Number(row.games_played) || 0;
  return {
    id: row.id,
    rank,
    username: row.username || 'Игрок',
    avatarColor: row.avatar_color || '#3b82f6',
    avatarUrl: row.avatar_url ?? null,
    rating: Number(row.rating) || 1000,
    bestRating: Number(row.best_rating) || 1000,
    wins,
    losses,
    draws,
    gamesPlayed,
    winRate: calcWinRate(wins, gamesPlayed),
    brilliantCount: Number(row.brilliant_count) || 0,
  };
}

/**
 * Loads Top-50 rated players, the current player's exact global rank & synced profile,
 * and the player's last finished online games (with opponent profiles).
 */
export async function fetchLeaderboardData(playerId) {
  if (!isOnlineConfigured || !supabase) {
    return {
      configured: false,
      leaders: [],
      myRank: null,
      myLeaderRow: null,
      isOutsideTop50: false,
      recentGames: [],
      error: null,
    };
  }

  try {
    // Sync current player's profile (non-fatal if fails)
    let syncedProfile = null;
    try {
      syncedProfile = await ensureProfile();
    } catch {
      syncedProfile = null;
    }

    const effectivePlayerId = syncedProfile?.id || playerId;

    // Parallel fetch: Top-50 rated players + player's recent finished games
    const [leadersRes, gamesRes] = await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, username, avatar_color, avatar_url, rating, best_rating, wins, losses, draws, games_played, brilliant_count'
        )
        .gt('games_played', 0)
        .order('rating', { ascending: false })
        .order('wins', { ascending: false })
        .order('games_played', { ascending: false })
        .limit(TOP_LIMIT),
      effectivePlayerId
        ? supabase
            .from('games')
            .select(
              'id, is_rated, time_control, energy_mode, deck_mode, white_id, black_id, winner, finish_reason, white_elo_delta, black_elo_delta, finished_at, created_at'
            )
            .eq('status', 'finished')
            .or(`white_id.eq.${effectivePlayerId},black_id.eq.${effectivePlayerId}`)
            .order('finished_at', { ascending: false, nullsFirst: false })
            .order('created_at', { ascending: false })
            .limit(RECENT_GAMES_LIMIT)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (leadersRes.error) {
      throw leadersRes.error;
    }

    const leaders = (leadersRes.data || []).map((row, idx) =>
      normalizeLeaderRow(row, idx + 1)
    );

    // Determine current player's rank & whether they need a pinned bottom row
    let myRank = null;
    let myLeaderRow = null;
    let isOutsideTop50 = false;

    const inTopIndex = leaders.findIndex((p) => p.id === effectivePlayerId);
    if (inTopIndex !== -1) {
      myRank = inTopIndex + 1;
      myLeaderRow = leaders[inTopIndex];
    } else if (syncedProfile && syncedProfile.gamesPlayed > 0) {
      const { count, error: rankError } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .gt('games_played', 0)
        .gt('rating', syncedProfile.rating);

      if (!rankError && typeof count === 'number') {
        myRank = count + 1;
        isOutsideTop50 = true;
        myLeaderRow = {
          id: syncedProfile.id,
          rank: myRank,
          username: syncedProfile.username,
          avatarColor: syncedProfile.avatarColor,
          avatarUrl: syncedProfile.avatarUrl ?? null,
          rating: syncedProfile.rating,
          bestRating: syncedProfile.bestRating,
          wins: syncedProfile.wins,
          losses: syncedProfile.losses,
          draws: syncedProfile.draws,
          gamesPlayed: syncedProfile.gamesPlayed,
          winRate: calcWinRate(syncedProfile.wins, syncedProfile.gamesPlayed),
          brilliantCount: syncedProfile.brilliantCount,
        };
      }
    }

    // Batch-resolve opponent profiles for recent games
    const rawGames = gamesRes.error ? [] : gamesRes.data || [];
    const opponentIds = Array.from(
      new Set(
        rawGames
          .map((g) =>
            g.white_id === effectivePlayerId ? g.black_id : g.white_id
          )
          .filter(Boolean)
      )
    );

    const opponentMap = new Map();
    if (opponentIds.length > 0) {
      const { data: oppProfiles } = await supabase
        .from('profiles')
        .select('id, username, avatar_color, avatar_url, rating')
        .in('id', opponentIds);

      for (const opp of oppProfiles || []) {
        opponentMap.set(opp.id, opp);
      }
    }

    const recentGames = rawGames.map((g) => {
      const isWhite = g.white_id === effectivePlayerId;
      const myColor = isWhite ? 'white' : 'black';
      const oppId = isWhite ? g.black_id : g.white_id;
      const opp = oppId ? opponentMap.get(oppId) : null;

      let outcome = 'draw';
      if (g.winner === myColor) {
        outcome = 'win';
      } else if (g.winner === 'white' || g.winner === 'black') {
        outcome = 'loss';
      }

      const eloDelta = isWhite
        ? Number(g.white_elo_delta) || 0
        : Number(g.black_elo_delta) || 0;

      return {
        id: g.id,
        myColor,
        opponentName: opp?.username || 'Соперник',
        opponentAvatarColor: opp?.avatar_color || '#64748b',
        opponentAvatarUrl: opp?.avatar_url ?? null,
        opponentRating: opp?.rating ?? null,
        outcome,
        isRated: Boolean(g.is_rated),
        eloDelta,
        timeControl: g.time_control,
        energyMode: g.energy_mode,
        finishReason: g.finish_reason || null,
        finishedAt: g.finished_at || g.created_at,
      };
    });

    return {
      configured: true,
      leaders,
      myRank,
      myLeaderRow,
      isOutsideTop50,
      recentGames,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      leaders: [],
      myRank: null,
      myLeaderRow: null,
      isOutsideTop50: false,
      recentGames: [],
      error: formatOnlineError(err, 'Не удалось загрузить таблицу лидеров'),
    };
  }
}
