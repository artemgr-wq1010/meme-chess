import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ABILITIES,
  COLORS,
  DECK_MODES,
  EVENT_TYPES,
  GAME_MODES,
  GAME_STATUS,
  analyzeGame,
  applyMove,
  canUseAbility,
  createGameSnapshot,
  createInitialGameState,
  executeAbility,
  generateDraftPairs,
  getAbilityById,
  getOpponentColor,
  playAbilitySound,
  playLowTimeSound,
  playSoundForEvent,
} from '../engine/index.js';
import {
  clearActiveOnlineGame,
  createOnlineRematchGame,
  fetchOnlineGameFull,
  fetchOnlineGameRow,
  finishOnlineGameRpc,
  initializeOnlineDraftState,
  initializeOnlineGameState,
  loadOnlineSnapshotsCache,
  requestOnlineRematch,
  saveActiveOnlineGame,
  saveOnlineSnapshotsCache,
  submitOnlineDraftPick,
  submitOnlineMove,
  subscribeToOnlineGame,
} from '../lib/onlineGame.js';
import { formatOnlineError } from '../lib/onlineLobby.js';
import { ensureProfile, fetchProfileById } from '../lib/playerProfile.js';
import { isOnlineConfigured } from '../lib/supabase.js';
import { getTimeControlById } from '../utils/timeControls.js';
import { usePlayerProfile } from '../utils/usePlayerProfile.js';

const POLL_INTERVAL_MS = 4000;
const CLOCK_TICK_MS = 50;

function countBrilliantsByColor(snapshots) {
  if (!Array.isArray(snapshots) || snapshots.length < 2) {
    return { white: 0, black: 0 };
  }
  try {
    const analysis = analyzeGame(snapshots);
    return {
      white: analysis?.summary?.[COLORS.WHITE]?.brilliant ?? 0,
      black: analysis?.summary?.[COLORS.BLACK]?.brilliant ?? 0,
    };
  } catch {
    return { white: 0, black: 0 };
  }
}

function getFinishReasonFromState(state) {
  if (state.status === GAME_STATUS.DRAW) {
    return 'Пощада в дуэли королей';
  }
  if (state.lastMove?.realKingCaptured) {
    return 'Скрытый король повержен';
  }
  return 'Король повержен';
}

function hydrateDraftState(rawDraft) {
  if (!rawDraft || !Array.isArray(rawDraft.pairs)) {
    return null;
  }
  const pairs = rawDraft.pairs
    .map((pairIds) => {
      if (!Array.isArray(pairIds) || pairIds.length !== 2) return null;
      const a = getAbilityById(pairIds[0]);
      const b = getAbilityById(pairIds[1]);
      return a && b ? [a, b] : null;
    })
    .filter(Boolean);

  const whiteCards = (rawDraft.whiteDeck ?? [])
    .map((id) => getAbilityById(id))
    .filter(Boolean);
  const blackCards = (rawDraft.blackDeck ?? [])
    .map((id) => getAbilityById(id))
    .filter(Boolean);

  const round = Number.isInteger(rawDraft.round) ? rawDraft.round : 0;
  // Round 0 -> white, Round 1 -> black, Round 2 -> white, Round 3 -> black
  const pickerColor = round % 2 === 0 ? COLORS.WHITE : COLORS.BLACK;

  return {
    pairs,
    round,
    whiteCards,
    blackCards,
    whiteDeckIds: rawDraft.whiteDeck ?? [],
    blackDeckIds: rawDraft.blackDeck ?? [],
    pickerColor,
  };
}

function computeLiveClocks(gameRow, activeTurn, timeControl) {
  if (!gameRow || !timeControl || timeControl.initialMs === null) {
    return { whiteTimeMs: null, blackTimeMs: null };
  }

  const savedWhite =
    typeof gameRow.white_time_ms === 'number'
      ? gameRow.white_time_ms
      : timeControl.initialMs;
  const savedBlack =
    typeof gameRow.black_time_ms === 'number'
      ? gameRow.black_time_ms
      : timeControl.initialMs;

  if (
    gameRow.status !== 'playing' ||
    (gameRow.move_count ?? 0) === 0 ||
    !gameRow.last_move_at
  ) {
    return { whiteTimeMs: savedWhite, blackTimeMs: savedBlack };
  }

  const lastMoveMs = Date.parse(gameRow.last_move_at);
  const elapsed = Number.isFinite(lastMoveMs)
    ? Math.max(0, Date.now() - lastMoveMs)
    : 0;

  if (activeTurn === COLORS.WHITE) {
    return {
      whiteTimeMs: Math.max(0, savedWhite - elapsed),
      blackTimeMs: savedBlack,
    };
  }
  if (activeTurn === COLORS.BLACK) {
    return {
      whiteTimeMs: savedWhite,
      blackTimeMs: Math.max(0, savedBlack - elapsed),
    };
  }

  return { whiteTimeMs: savedWhite, blackTimeMs: savedBlack };
}

export function useOnlineGame(gameId) {
  const { profile } = usePlayerProfile();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [gameRow, setGameRow] = useState(null);
  const [whiteProfile, setWhiteProfile] = useState(null);
  const [blackProfile, setBlackProfile] = useState(null);

  const [localGameState, setLocalGameState] = useState(null);
  const [liveVfxEvent, setLiveVfxEvent] = useState(null);
  const [snapshots, setSnapshots] = useState([]);
  const [liveClocks, setLiveClocks] = useState({
    whiteTimeMs: null,
    blackTimeMs: null,
  });

  const [presenceOnlineIds, setPresenceOnlineIds] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [rematchBusy, setRematchBusy] = useState(false);

  // Refs for race-free synchronization
  const gameRowRef = useRef(null);
  const localMoveCountRef = useRef(-1);
  const snapshotsRef = useRef([]);
  const initAttemptedRef = useRef(false);
  const draftInitAttemptedRef = useRef(false);
  const finishRequestedRef = useRef(false);
  const rematchCreateAttemptedRef = useRef(false);
  const profilesRefreshedOnFinishRef = useRef(false);
  const lastHandledEventTsRef = useRef(null);
  const lowTimePlayedRef = useRef({
    [COLORS.WHITE]: false,
    [COLORS.BLACK]: false,
  });

  useEffect(() => {
    gameRowRef.current = gameRow;
  }, [gameRow]);

  useEffect(() => {
    snapshotsRef.current = snapshots;
    if (gameId && snapshots.length > 0) {
      saveOnlineSnapshotsCache(gameId, snapshots);
    }
  }, [gameId, snapshots]);

  // Reset refs when switching to a new gameId (e.g. rematch navigation)
  useEffect(() => {
    gameRowRef.current = null;
    localMoveCountRef.current = -1;
    snapshotsRef.current = [];
    initAttemptedRef.current = false;
    draftInitAttemptedRef.current = false;
    finishRequestedRef.current = false;
    rematchCreateAttemptedRef.current = false;
    profilesRefreshedOnFinishRef.current = false;
    lastHandledEventTsRef.current = null;
    lowTimePlayedRef.current = {
      [COLORS.WHITE]: false,
      [COLORS.BLACK]: false,
    };
    setLoading(true);
    setError(null);
    setActionError(null);
    setGameRow(null);
    setWhiteProfile(null);
    setBlackProfile(null);
    setLocalGameState(null);
    setLiveVfxEvent(null);
    setSnapshots([]);
    setLiveClocks({ whiteTimeMs: null, blackTimeMs: null });
    setPresenceOnlineIds(null);
    setSubmitting(false);
    setRematchBusy(false);
  }, [gameId]);

  const myColor = useMemo(() => {
    if (!gameRow) return 'spectator';
    if (profile.id === gameRow.white_id) return COLORS.WHITE;
    if (profile.id === gameRow.black_id) return COLORS.BLACK;
    return 'spectator';
  }, [gameRow, profile.id]);

  const isSpectator = myColor === 'spectator';
  const opponentColor =
    myColor === COLORS.WHITE
      ? COLORS.BLACK
      : myColor === COLORS.BLACK
        ? COLORS.WHITE
        : null;
  const opponentId =
    myColor === COLORS.WHITE
      ? gameRow?.black_id
      : myColor === COLORS.BLACK
        ? gameRow?.white_id
        : null;

  const opponentOnline = useMemo(() => {
    if (!presenceOnlineIds || !opponentId) return null;
    return presenceOnlineIds.has(opponentId);
  }, [presenceOnlineIds, opponentId]);

  const timeControl = useMemo(
    () => getTimeControlById(gameRow?.time_control),
    [gameRow?.time_control]
  );

  const hydratedDraft = useMemo(
    () => hydrateDraftState(gameRow?.draft_state),
    [gameRow?.draft_state]
  );

  // Apply authoritative DB row to local state (only advancing when appropriate)
  const applyRemoteGameRow = useCallback(
    (row, { isInitialLoad = false } = {}) => {
      if (!row) return;
      const prevRow = gameRowRef.current;
      gameRowRef.current = row;
      setGameRow(row);

      const tc = getTimeControlById(row.time_control);
      const rowMoveCount = row.move_count ?? 0;

      // Sync board state when initialized or when a newer move arrived
      if (row.game_state) {
        const shouldApplyBoard =
          isInitialLoad ||
          localMoveCountRef.current < 0 ||
          rowMoveCount > localMoveCountRef.current ||
          (row.status === 'finished' && prevRow?.status !== 'finished');

        if (shouldApplyBoard) {
          const isNewRemoteMove =
            !isInitialLoad &&
            localMoveCountRef.current >= 0 &&
            rowMoveCount > localMoveCountRef.current;

          localMoveCountRef.current = rowMoveCount;
          setLocalGameState(row.game_state);

          // On initial page load (F5), record existing timestamp so old VFX/sound doesn't replay
          if (isInitialLoad) {
            lastHandledEventTsRef.current =
              row.game_state?.lastEvent?.timestamp ?? null;
          } else if (isNewRemoteMove && row.game_state?.lastEvent) {
            setLiveVfxEvent(row.game_state.lastEvent);
          }

          const snapClocks = {
            whiteTimeMs:
              typeof row.white_time_ms === 'number'
                ? row.white_time_ms
                : tc.initialMs,
            blackTimeMs:
              typeof row.black_time_ms === 'number'
                ? row.black_time_ms
                : tc.initialMs,
          };
          const snapshot = createGameSnapshot(row.game_state, snapClocks);

          setSnapshots((prev) => {
            if (isInitialLoad && prev.length === 0) {
              const cached = loadOnlineSnapshotsCache(row.id);
              if (
                cached &&
                cached.length > 0 &&
                cached.length - 1 === rowMoveCount
              ) {
                return cached;
              }
              return [snapshot];
            }
            if (prev.length === 0) {
              return [snapshot];
            }
            // Avoid duplicate snapshot if move count already recorded
            const lastSnap = prev[prev.length - 1];
            const lastTs = lastSnap?.lastEvent?.timestamp ?? null;
            const nextTs = snapshot?.lastEvent?.timestamp ?? null;
            if (lastTs !== null && nextTs !== null && lastTs === nextTs) {
              return prev;
            }
            if (!isNewRemoteMove && prev.length > rowMoveCount) {
              return prev;
            }
            return [...prev, snapshot];
          });
        }
      }

      // Sync clocks immediately
      const activeTurn = row.game_state?.turn ?? COLORS.WHITE;
      setLiveClocks(computeLiveClocks(row, activeTurn, tc));
    },
    []
  );

  // Initial load of game + both profiles
  useEffect(() => {
    let active = true;

    async function load() {
      if (!isOnlineConfigured) {
        setError('Онлайн временно не настроен');
        setLoading(false);
        return;
      }

      try {
        const result = await fetchOnlineGameFull(gameId);
        if (!active) return;

        if (!result?.game) {
          setError('Партия не найдена или была отменена.');
          setLoading(false);
          return;
        }

        setWhiteProfile(result.whiteProfile);
        setBlackProfile(result.blackProfile);
        applyRemoteGameRow(result.game, { isInitialLoad: true });
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(formatOnlineError(err, 'Не удалось загрузить партию'));
        setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [gameId, applyRemoteGameRow]);

  // Persist/clear active online game in localStorage (for F5 / HomePage return banner)
  useEffect(() => {
    if (!gameRow || isSpectator) return;

    if (gameRow.status === 'draft' || gameRow.status === 'playing') {
      const oppName =
        myColor === COLORS.WHITE
          ? blackProfile?.username || 'Соперник'
          : whiteProfile?.username || 'Соперник';
      saveActiveOnlineGame({
        gameId: gameRow.id,
        roomCode: gameRow.room_code,
        opponentName: oppName,
        timeControl: gameRow.time_control,
        energyMode: gameRow.energy_mode,
        isRated: gameRow.is_rated,
      });
    } else if (gameRow.status === 'finished' || gameRow.status === 'abandoned') {
      clearActiveOnlineGame(gameRow.id);
    }
  }, [gameRow, isSpectator, myColor, whiteProfile?.username, blackProfile?.username]);

  // White-only initialization of initial game_state (status === 'playing' & game_state === null)
  useEffect(() => {
    if (
      !gameRow ||
      gameRow.status !== 'playing' ||
      gameRow.game_state ||
      myColor !== COLORS.WHITE ||
      initAttemptedRef.current
    ) {
      return;
    }

    initAttemptedRef.current = true;
    const defaultDeck = ABILITIES.slice(0, 4).map((a) => a.id);
    const initialState = createInitialGameState({
      mode: gameRow.energy_mode || GAME_MODES.TACTICS,
      whiteDeck:
        Array.isArray(gameRow.white_deck) && gameRow.white_deck.length > 0
          ? gameRow.white_deck
          : defaultDeck,
      blackDeck:
        Array.isArray(gameRow.black_deck) && gameRow.black_deck.length > 0
          ? gameRow.black_deck
          : defaultDeck,
    });

    initializeOnlineGameState(gameRow.id, initialState)
      .then((updated) => {
        if (updated) {
          applyRemoteGameRow(updated);
        }
      })
      .catch((err) => {
        initAttemptedRef.current = false;
        setActionError(formatOnlineError(err, 'Не удалось инициализировать доску'));
      });
  }, [gameRow, myColor, applyRemoteGameRow]);

  // White-only initialization of draft_state (status === 'draft' & draft_state === null)
  useEffect(() => {
    if (
      !gameRow ||
      gameRow.status !== 'draft' ||
      gameRow.draft_state ||
      myColor !== COLORS.WHITE ||
      draftInitAttemptedRef.current
    ) {
      return;
    }

    draftInitAttemptedRef.current = true;
    const generatedPairs = generateDraftPairs(ABILITIES);
    const draftState = {
      pairs: generatedPairs.map(([a, b]) => [a.id, b.id]),
      round: 0,
      whiteDeck: [],
      blackDeck: [],
    };

    initializeOnlineDraftState(gameRow.id, draftState)
      .then((updated) => {
        if (updated) {
          applyRemoteGameRow(updated);
        }
      })
      .catch((err) => {
        draftInitAttemptedRef.current = false;
        setActionError(formatOnlineError(err, 'Не удалось запустить драфт'));
      });
  }, [gameRow, myColor, applyRemoteGameRow]);

  // Realtime subscription + Presence + 4s fallback polling
  useEffect(() => {
    if (!isOnlineConfigured || !gameId) {
      return undefined;
    }

    const unsubscribe = subscribeToOnlineGame({
      gameId,
      playerId: profile.id,
      onGameUpdate: (updatedRow) => {
        applyRemoteGameRow(updatedRow);
      },
      onPresenceChange: (onlineIds) => {
        setPresenceOnlineIds(onlineIds);
      },
    });

    const pollTimer = window.setInterval(async () => {
      const latest = await fetchOnlineGameRow(gameId);
      if (latest) {
        applyRemoteGameRow(latest);
      }
    }, POLL_INTERVAL_MS);

    return () => {
      unsubscribe();
      window.clearInterval(pollTimer);
    };
  }, [gameId, profile.id, applyRemoteGameRow]);

  // Refresh profiles & local profile rating once the match finishes
  useEffect(() => {
    if (!gameRow || gameRow.status !== 'finished' || profilesRefreshedOnFinishRef.current) {
      return;
    }
    profilesRefreshedOnFinishRef.current = true;

    Promise.all([
      fetchProfileById(gameRow.white_id),
      fetchProfileById(gameRow.black_id),
      !isSpectator ? ensureProfile().catch(() => null) : Promise.resolve(null),
    ])
      .then(([freshWhite, freshBlack]) => {
        if (freshWhite) setWhiteProfile(freshWhite);
        if (freshBlack) setBlackProfile(freshBlack);
      })
      .catch(() => {});
  }, [gameRow, isSpectator]);

  // When both players accept rematch, White creates the swapped-color rematch game
  useEffect(() => {
    if (
      !gameRow ||
      gameRow.status !== 'finished' ||
      !gameRow.rematch_white ||
      !gameRow.rematch_black ||
      gameRow.next_game_id ||
      myColor !== COLORS.WHITE ||
      rematchCreateAttemptedRef.current
    ) {
      return;
    }

    rematchCreateAttemptedRef.current = true;
    createOnlineRematchGame(gameRow)
      .then((nextId) => {
        if (nextId) {
          setGameRow((prev) => (prev ? { ...prev, next_game_id: nextId } : prev));
        }
      })
      .catch((err) => {
        rematchCreateAttemptedRef.current = false;
        setActionError(formatOnlineError(err, 'Не удалось создать реванш'));
      });
  }, [gameRow, myColor]);

  // Sound playback for new lastEvent (deduplicated by timestamp)
  useEffect(() => {
    const ev = localGameState?.lastEvent;
    if (!ev || ev.timestamp === lastHandledEventTsRef.current) {
      return;
    }
    lastHandledEventTsRef.current = ev.timestamp;
    playSoundForEvent(ev, localGameState.status);
  }, [localGameState?.lastEvent, localGameState?.status]);

  // Live chess clock loop (synchronized to savedTimeMs - (Date.now() - last_move_at))
  useEffect(() => {
    if (
      !gameRow ||
      !localGameState ||
      gameRow.status !== 'playing' ||
      localGameState.status !== GAME_STATUS.PLAYING ||
      timeControl.initialMs === null ||
      (gameRow.move_count ?? 0) === 0 ||
      !gameRow.last_move_at
    ) {
      if (gameRow && timeControl) {
        setLiveClocks(
          computeLiveClocks(
            gameRow,
            localGameState?.turn ?? COLORS.WHITE,
            timeControl
          )
        );
      }
      return undefined;
    }

    const activeTurn = localGameState.turn;

    const tick = () => {
      const latestRow = gameRowRef.current;
      if (!latestRow || latestRow.status !== 'playing') return;

      const next = computeLiveClocks(latestRow, activeTurn, timeControl);
      setLiveClocks(next);

      const activeRemaining =
        activeTurn === COLORS.WHITE ? next.whiteTimeMs : next.blackTimeMs;

      if (
        typeof activeRemaining === 'number' &&
        activeRemaining > 0 &&
        activeRemaining < 10_000 &&
        !lowTimePlayedRef.current[activeTurn]
      ) {
        lowTimePlayedRef.current[activeTurn] = true;
        playLowTimeSound();
      }

      if (
        typeof activeRemaining === 'number' &&
        activeRemaining <= 0 &&
        !finishRequestedRef.current &&
        !isSpectator
      ) {
        finishRequestedRef.current = true;
        const winnerColor = getOpponentColor(activeTurn);
        const brilliants = countBrilliantsByColor(snapshotsRef.current);

        finishOnlineGameRpc({
          gameId: latestRow.id,
          winner: winnerColor,
          reason: 'Время вышло',
          whiteBrilliants: brilliants.white,
          blackBrilliants: brilliants.black,
          finalWhiteTimeMs:
            activeTurn === COLORS.WHITE ? 0 : next.whiteTimeMs,
          finalBlackTimeMs:
            activeTurn === COLORS.BLACK ? 0 : next.blackTimeMs,
        })
          .then(() => fetchOnlineGameRow(latestRow.id))
          .then((fresh) => {
            if (fresh) applyRemoteGameRow(fresh);
          })
          .catch(() => {
            finishRequestedRef.current = false;
          });
      }
    };

    tick();
    const timer = window.setInterval(tick, CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, [gameRow, localGameState, timeControl, isSpectator, applyRemoteGameRow]);

  // Helper: commit any locally produced nextGameState to Supabase
  const commitNextState = useCallback(
    async (nextState) => {
      const currentRow = gameRowRef.current;
      if (!currentRow || currentRow.status !== 'playing' || isSpectator) {
        return;
      }

      setActionError(null);
      const prevMoveCount = currentRow.move_count ?? 0;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const tc = getTimeControlById(currentRow.time_control);

      // Compute updated clocks for the player who just moved (myColor)
      let nextWhiteTimeMs =
        typeof currentRow.white_time_ms === 'number'
          ? currentRow.white_time_ms
          : tc.initialMs;
      let nextBlackTimeMs =
        typeof currentRow.black_time_ms === 'number'
          ? currentRow.black_time_ms
          : tc.initialMs;

      if (tc.initialMs !== null) {
        const lastMoveMs = currentRow.last_move_at
          ? Date.parse(currentRow.last_move_at)
          : NaN;
        const elapsed =
          prevMoveCount > 0 && Number.isFinite(lastMoveMs)
            ? Math.max(0, nowMs - lastMoveMs)
            : 0;

        if (myColor === COLORS.WHITE) {
          nextWhiteTimeMs = Math.max(0, nextWhiteTimeMs - elapsed) + tc.incrementMs;
        } else if (myColor === COLORS.BLACK) {
          nextBlackTimeMs = Math.max(0, nextBlackTimeMs - elapsed) + tc.incrementMs;
        }
      }

      // 1. Optimistic local update (zero lag!)
      localMoveCountRef.current = prevMoveCount + 1;
      setLocalGameState(nextState);
      if (nextState?.lastEvent) {
        setLiveVfxEvent(nextState.lastEvent);
      }
      setLiveClocks({
        whiteTimeMs: nextWhiteTimeMs,
        blackTimeMs: nextBlackTimeMs,
      });

      const optimisticRow = {
        ...currentRow,
        game_state: nextState,
        last_event: nextState.lastEvent ?? null,
        white_time_ms: nextWhiteTimeMs,
        black_time_ms: nextBlackTimeMs,
        last_move_at: nowIso,
        move_count: prevMoveCount + 1,
      };
      gameRowRef.current = optimisticRow;
      setGameRow(optimisticRow);

      const nextSnapshot = createGameSnapshot(nextState, {
        whiteTimeMs: nextWhiteTimeMs,
        blackTimeMs: nextBlackTimeMs,
      });
      const nextSnapshots = [...snapshotsRef.current, nextSnapshot];
      snapshotsRef.current = nextSnapshots;
      setSnapshots(nextSnapshots);

      // 2. Push to Supabase with `.eq('move_count', prevMoveCount)` guard
      setSubmitting(true);
      try {
        const saved = await submitOnlineMove({
          gameId: currentRow.id,
          prevMoveCount,
          nextGameState: nextState,
          lastEvent: nextState.lastEvent ?? null,
          whiteTimeMs: nextWhiteTimeMs,
          blackTimeMs: nextBlackTimeMs,
          lastMoveAt: nowIso,
        });

        if (!saved) {
          // Concurrent update conflict — re-fetch authoritative state from DB
          const latest = await fetchOnlineGameRow(currentRow.id);
          if (latest) {
            localMoveCountRef.current = -1;
            applyRemoteGameRow(latest);
          }
          return;
        }

        // 3. If move ended the match (king or realKing captured, or draw), call RPC
        if (
          (nextState.status === GAME_STATUS.FINISHED ||
            nextState.status === GAME_STATUS.DRAW) &&
          !finishRequestedRef.current
        ) {
          finishRequestedRef.current = true;
          const winner =
            nextState.status === GAME_STATUS.DRAW ? 'draw' : nextState.winner;
          const reason = getFinishReasonFromState(nextState);
          const brilliants = countBrilliantsByColor(nextSnapshots);

          await finishOnlineGameRpc({
            gameId: currentRow.id,
            winner,
            reason,
            whiteBrilliants: brilliants.white,
            blackBrilliants: brilliants.black,
          });

          const finishedRow = await fetchOnlineGameRow(currentRow.id);
          if (finishedRow) {
            applyRemoteGameRow(finishedRow);
          }
        }
      } catch (err) {
        setActionError(formatOnlineError(err, 'Ошибка отправки хода'));
        const latest = await fetchOnlineGameRow(currentRow.id);
        if (latest) {
          localMoveCountRef.current = -1;
          applyRemoteGameRow(latest);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [isSpectator, myColor, applyRemoteGameRow]
  );

  const performMove = useCallback(
    (from, to, options = undefined) => {
      if (
        !localGameState ||
        isSpectator ||
        submitting ||
        gameRowRef.current?.status !== 'playing' ||
        localGameState.status !== GAME_STATUS.PLAYING ||
        localGameState.turn !== myColor
      ) {
        return false;
      }

      const nextState = applyMove(localGameState, from, to, options);
      if (nextState === localGameState) {
        return false;
      }

      commitNextState(nextState);
      return true;
    },
    [localGameState, isSpectator, submitting, myColor, commitNextState]
  );

  const performAbility = useCallback(
    (abilityId, target = null) => {
      if (
        !localGameState ||
        isSpectator ||
        submitting ||
        gameRowRef.current?.status !== 'playing' ||
        localGameState.status !== GAME_STATUS.PLAYING ||
        localGameState.turn !== myColor ||
        !canUseAbility(localGameState, abilityId, myColor)
      ) {
        return false;
      }

      const nextState = executeAbility(localGameState, abilityId, target);
      if (nextState === localGameState) {
        return false;
      }

      commitNextState(nextState);
      return true;
    },
    [localGameState, isSpectator, submitting, myColor, commitNextState]
  );

  const performDraftPick = useCallback(
    async (chosenIndex) => {
      const currentRow = gameRowRef.current;
      if (
        !currentRow ||
        currentRow.status !== 'draft' ||
        !currentRow.draft_state ||
        isSpectator ||
        submitting
      ) {
        return;
      }

      const draft = currentRow.draft_state;
      const round = Number.isInteger(draft.round) ? draft.round : 0;
      const pickerColor = round % 2 === 0 ? COLORS.WHITE : COLORS.BLACK;

      if (pickerColor !== myColor) {
        return;
      }

      const pair = draft.pairs?.[round];
      if (!Array.isArray(pair) || pair.length !== 2) {
        return;
      }

      const pickedId = chosenIndex === 0 ? pair[0] : pair[1];
      const givenId = chosenIndex === 0 ? pair[1] : pair[0];

      const nextWhiteDeck =
        pickerColor === COLORS.WHITE
          ? [...(draft.whiteDeck ?? []), pickedId]
          : [...(draft.whiteDeck ?? []), givenId];
      const nextBlackDeck =
        pickerColor === COLORS.BLACK
          ? [...(draft.blackDeck ?? []), pickedId]
          : [...(draft.blackDeck ?? []), givenId];

      const nextRound = round + 1;
      const finished = nextRound >= draft.pairs.length;

      const nextDraftState = {
        ...draft,
        round: nextRound,
        whiteDeck: nextWhiteDeck,
        blackDeck: nextBlackDeck,
      };

      const initialGameState = finished
        ? createInitialGameState({
            mode: currentRow.energy_mode || GAME_MODES.TACTICS,
            whiteDeck: nextWhiteDeck,
            blackDeck: nextBlackDeck,
          })
        : null;

      playAbilitySound();
      setSubmitting(true);
      setActionError(null);
      try {
        const updated = await submitOnlineDraftPick({
          gameId: currentRow.id,
          nextDraftState,
          finished,
          whiteDeck: nextWhiteDeck,
          blackDeck: nextBlackDeck,
          initialGameState,
        });
        if (updated) {
          applyRemoteGameRow(updated);
        }
      } catch (err) {
        setActionError(formatOnlineError(err, 'Не удалось сохранить выбор карты'));
      } finally {
        setSubmitting(false);
      }
    },
    [isSpectator, submitting, myColor, applyRemoteGameRow]
  );

  const performResign = useCallback(async () => {
    const currentRow = gameRowRef.current;
    if (
      !currentRow ||
      currentRow.status !== 'playing' ||
      isSpectator ||
      finishRequestedRef.current
    ) {
      return;
    }

    finishRequestedRef.current = true;
    setSubmitting(true);
    setActionError(null);
    try {
      const winnerColor = getOpponentColor(myColor);
      const brilliants = countBrilliantsByColor(snapshotsRef.current);

      await finishOnlineGameRpc({
        gameId: currentRow.id,
        winner: winnerColor,
        reason: 'Сдача',
        whiteBrilliants: brilliants.white,
        blackBrilliants: brilliants.black,
      });

      const fresh = await fetchOnlineGameRow(currentRow.id);
      if (fresh) {
        applyRemoteGameRow(fresh);
      }
    } catch (err) {
      finishRequestedRef.current = false;
      setActionError(formatOnlineError(err, 'Не удалось завершить партию'));
    } finally {
      setSubmitting(false);
    }
  }, [isSpectator, myColor, applyRemoteGameRow]);

  const performMercyDraw = useCallback(async () => {
    const currentRow = gameRowRef.current;
    if (
      !currentRow ||
      currentRow.status !== 'playing' ||
      isSpectator ||
      !localGameState?.isKingDuel ||
      finishRequestedRef.current
    ) {
      return;
    }

    finishRequestedRef.current = true;
    setSubmitting(true);
    try {
      const brilliants = countBrilliantsByColor(snapshotsRef.current);
      await finishOnlineGameRpc({
        gameId: currentRow.id,
        winner: 'draw',
        reason: 'Пощада в дуэли королей',
        whiteBrilliants: brilliants.white,
        blackBrilliants: brilliants.black,
      });
      const fresh = await fetchOnlineGameRow(currentRow.id);
      if (fresh) {
        applyRemoteGameRow(fresh);
      }
    } catch (err) {
      finishRequestedRef.current = false;
      setActionError(formatOnlineError(err, 'Не удалось предложить ничью'));
    } finally {
      setSubmitting(false);
    }
  }, [isSpectator, localGameState?.isKingDuel, applyRemoteGameRow]);

  const performRequestRematch = useCallback(async () => {
    const currentRow = gameRowRef.current;
    if (
      !currentRow ||
      currentRow.status !== 'finished' ||
      isSpectator ||
      rematchBusy
    ) {
      return;
    }

    setRematchBusy(true);
    setActionError(null);
    try {
      const updated = await requestOnlineRematch({
        gameId: currentRow.id,
        color: myColor,
      });
      if (updated) {
        applyRemoteGameRow(updated);
      }
    } catch (err) {
      setActionError(formatOnlineError(err, 'Не удалось отправить запрос на реванш'));
    } finally {
      setRematchBusy(false);
    }
  }, [isSpectator, myColor, rematchBusy, applyRemoteGameRow]);

  return {
    loading,
    error,
    actionError,
    gameRow,
    whiteProfile,
    blackProfile,
    myColor,
    opponentColor,
    isSpectator,
    opponentOnline,
    timeControl,
    hydratedDraft,
    gameState: localGameState,
    liveVfxEvent,
    snapshots,
    liveClocks,
    submitting,
    rematchBusy,
    performMove,
    performAbility,
    performDraftPick,
    performResign,
    performMercyDraw,
    performRequestRematch,
  };
}
