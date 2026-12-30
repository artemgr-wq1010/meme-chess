import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  BarChart3,
  Crosshair,
  Crown,
  Flag,
  Handshake,
  Home,
  Palette,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ABILITIES,
  ABILITY_TARGETING,
  COLORS,
  DECK_MODES,
  EFFECT_TYPES,
  EVENT_TYPES,
  GAME_MODES,
  GAME_MODE_CONFIGS,
  GAME_STATUS,
  OPPONENT_MODES,
  PIECE_TYPES,
  acceptMercyDraw,
  analyzeGame,
  applyMove,
  canUseAbility,
  chooseBotAction,
  createGameSnapshot,
  createInitialGameState,
  executeAbility,
  generateDraftPairs,
  getAbilityById,
  getAbilityValidTargets,
  getBotDelayMs,
  getBotProfileById,
  getLegalMoves,
  getOpponentColor,
  getPieceAt,
  hasEffect,
  playCountdownTickSound,
  playIllegalSound,
  playLowTimeSound,
  playMoveSound,
  playSoundForEvent,
  toggleSound,
} from '../engine/index.js';
import { BOARD_THEMES, useBoardTheme } from '../utils/boardThemes.js';
import { getSavedBotId } from '../utils/botIcons.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import { useSettings } from '../utils/useSettings.js';
import {
  getSavedTimeControlId,
  getTimeControlById,
} from '../utils/timeControls.js';
import {
  getShakeClassName,
  getShakeDurationMs,
  getShakeLevel,
} from '../utils/vfxSettings.js';
import {
  AbilityPanel,
  Button,
  ChessBoard,
  ChessPieceIcon,
  DraftScreen,
  EvalBar,
  EventLog,
  GameOverModal,
  GameReviewPanel,
  MatchSetupModal,
  PlayerPanel,
} from '../components/index.js';
import { OnlinePlayView } from './OnlinePlayView.jsx';

function getDefaultMatchConfig(presetOpponentMode = null) {
  return {
    opponentMode:
      presetOpponentMode === OPPONENT_MODES.BOT ||
      presetOpponentMode === OPPONENT_MODES.PASS_AND_PLAY
        ? presetOpponentMode
        : OPPONENT_MODES.BOT,
    botId: getSavedBotId(),
    mode: GAME_MODES.TACTICS,
    timeControlId: getSavedTimeControlId(),
    deckMode: DECK_MODES.CUSTOM,
    deck: ABILITIES.slice(0, 4).map((ability) => ability.id),
  };
}

function createClocksForConfig(config) {
  const tc = getTimeControlById(config?.timeControlId);
  return {
    whiteTimeMs: tc.initialMs,
    blackTimeMs: tc.initialMs,
  };
}

function createStateForConfig(config, draftDecks = null) {
  if (draftDecks?.whiteDeck && draftDecks?.blackDeck) {
    return createInitialGameState({
      mode: config.mode,
      whiteDeck: draftDecks.whiteDeck,
      blackDeck: draftDecks.blackDeck,
    });
  }

  const botProfile =
    config.opponentMode === OPPONENT_MODES.BOT
      ? getBotProfileById(config.botId)
      : null;

  return createInitialGameState({
    mode: config.mode,
    whiteDeck: config.deck,
    blackDeck: botProfile ? botProfile.deck : config.deck,
  });
}

export function PlayPage() {
  const [searchParams] = useSearchParams();
  const onlineGameId = searchParams.get('game');

  if (onlineGameId) {
    return <OnlinePlayView gameId={onlineGameId} />;
  }

  return <OfflinePlayPage />;
}

function OfflinePlayPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const routePreset = location.state ?? null;

  const [matchConfig, setMatchConfig] = useState(() =>
    getDefaultMatchConfig(routePreset?.opponentMode)
  );
  const [hasStartedMatch, setHasStartedMatch] = useState(
    () => routePreset?.openSetup === false
  );
  const [setupOpen, setSetupOpen] = useState(
    () => routePreset?.openSetup !== false
  );
  const [draftActive, setDraftActive] = useState(false);
  const [draftPairs, setDraftPairs] = useState([]);
  const [draftSessionKey, setDraftSessionKey] = useState(0);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [mobileMovesOpen, setMobileMovesOpen] = useState(false);

  const [gameState, setGameState] = useState(() => {
    const initial = getDefaultMatchConfig(routePreset?.opponentMode);
    return createStateForConfig(initial);
  });
  const [clocks, setClocks] = useState(() =>
    createClocksForConfig(getDefaultMatchConfig(routePreset?.opponentMode))
  );
  const [snapshots, setSnapshots] = useState(() => {
    const initial = getDefaultMatchConfig(routePreset?.opponentMode);
    return [
      createGameSnapshot(
        createStateForConfig(initial),
        createClocksForConfig(initial)
      ),
    ];
  });

  const [selectedSquare, setSelectedSquare] = useState(null);
  const [pendingAbilityId, setPendingAbilityId] = useState(null);
  const [pendingPromotion, setPendingPromotion] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [countdownTitle, setCountdownTitle] = useState('');
  const [shakeLevel, setShakeLevel] = useState(null);
  const [isFlipped, setIsFlipped] = useState(false);

  const { settings } = useSettings();
  const soundOn = settings.soundEnabled;

  // Endgame modal & Game Review state
  const [gameOverModalOpen, setGameOverModalOpen] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);

  const { themeId, theme: boardTheme, setBoardTheme, cycleBoardTheme } =
    useBoardTheme();

  const timersRef = useRef([]);
  const shakeTimerRef = useRef(null);
  const botTimerRef = useRef(null);
  const modalTimerRef = useRef(null);
  const autoFlipTimerRef = useRef(null);
  const lastHandledEventTsRef = useRef(null);
  const prevGameOverRef = useRef(false);

  // Precise millisecond chess clock refs
  const clocksRef = useRef(clocks);
  const lastTickAtRef = useRef(null);
  const clockWasRunningRef = useRef(false);
  const lowTimePlayedRef = useRef({
    [COLORS.WHITE]: false,
    [COLORS.BLACK]: false,
  });
  const prevMoveCountRef = useRef(0);

  const activeTimeControl = useMemo(
    () => getTimeControlById(matchConfig.timeControlId),
    [matchConfig.timeControlId]
  );
  const isTimedMatch = activeTimeControl.initialMs !== null;

  const isFinished = gameState.status === GAME_STATUS.FINISHED;
  const isDraw = gameState.status === GAME_STATUS.DRAW;
  const isGameOver = isFinished || isDraw;
  const isBusy = countdown !== null;
  const isBotMatch = matchConfig.opponentMode === OPPONENT_MODES.BOT;
  const activeBotProfile = useMemo(
    () => (isBotMatch ? getBotProfileById(matchConfig.botId) : null),
    [isBotMatch, matchConfig.botId]
  );
  const isBotTurn =
    isBotMatch &&
    !isGameOver &&
    !setupOpen &&
    !draftActive &&
    !reviewMode &&
    gameState.turn === COLORS.BLACK;
  const isKingDuelActive =
    !reviewMode &&
    !draftActive &&
    Boolean(gameState.isKingDuel) &&
    gameState.status === GAME_STATUS.PLAYING;

  const modeConfig =
    GAME_MODE_CONFIGS[gameState.mode ?? matchConfig.mode] ??
    GAME_MODE_CONFIGS[GAME_MODES.TACTICS];

  // Show active player's own 4 cards (White always vs Bot; alternating whiteDeck / blackDeck in Pass & Play)
  const deckAbilities = useMemo(() => {
    const visibleDeckOwner = isBotMatch ? COLORS.WHITE : gameState.turn;
    const ownerDeck = gameState.decks?.[visibleDeckOwner];
    const fallbackDeck =
      Array.isArray(gameState.deck) && gameState.deck.length > 0
        ? gameState.deck
        : matchConfig.deck;
    const activeDeck =
      Array.isArray(ownerDeck) && ownerDeck.length > 0 ? ownerDeck : fallbackDeck;
    return activeDeck.map((id) => getAbilityById(id)).filter(Boolean);
  }, [isBotMatch, gameState.turn, gameState.decks, gameState.deck, matchConfig.deck]);

  // Handle timeout immediately when a player's clock reaches 0
  const handleClockTimeout = useCallback((flaggedColor) => {
    clearBotTimer();
    clearCountdownTimers();
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setPendingPromotion(null);

    setGameState((prev) => {
      if (prev.status !== GAME_STATUS.PLAYING) {
        return prev;
      }
      const winnerColor = getOpponentColor(flaggedColor);
      const timestamp = Date.now();
      const moveNumber = prev.moveHistory.length + 1;

      return {
        ...prev,
        status: GAME_STATUS.FINISHED,
        winner: winnerColor,
        lastEvent: {
          type: EVENT_TYPES.TIMEOUT,
          abilityId: null,
          player: flaggedColor,
          from: null,
          to: null,
          fx: {
            animation: 'timeout',
            shake: true,
            badge: null,
            sound: 'victory',
          },
          timestamp,
        },
        moveHistory: [
          ...prev.moveHistory,
          {
            kind: 'timeout',
            moveNumber,
            color: flaggedColor,
            evaluation: null,
          },
        ],
      };
    });
  }, []);

  // Clocks start ONLY after White completes the first move/ability,
  // and pause automatically during blocking ability animations (e.g. 3-2-1 countdown),
  // pawn promotion selection, setup modal, Game Review, or finished matches.
  const isClockRunning =
    isTimedMatch &&
    gameState.status === GAME_STATUS.PLAYING &&
    !setupOpen &&
    !draftActive &&
    !reviewMode &&
    !isBusy &&
    !pendingPromotion &&
    gameState.moveHistory.length >= 1;

  // Apply post-move residual delta + increment & record a full board/energy/clock snapshot FIRST
  useEffect(() => {
    const ply = gameState.moveHistory.length;

    if (ply === 0) {
      prevMoveCountRef.current = 0;
      setSnapshots((prev) =>
        prev.length === 1 && prev[0].ply === 0
          ? prev
          : [createGameSnapshot(gameState, clocksRef.current)]
      );
      return;
    }

    if (ply > prevMoveCountRef.current) {
      const latestRecord = gameState.moveHistory[ply - 1];
      const isPlayAction =
        latestRecord &&
        latestRecord.kind !== 'timeout' &&
        latestRecord.kind !== 'resign' &&
        latestRecord.kind !== 'draw';

      if (isTimedMatch && isPlayAction) {
        const mover = latestRecord.color;
        const moverKey =
          mover === COLORS.WHITE ? 'whiteTimeMs' : 'blackTimeMs';
        const nextClocks = { ...clocksRef.current };

        if (typeof nextClocks[moverKey] === 'number') {
          // Flush any residual ms since last interval tick before adding increment
          if (
            prevMoveCountRef.current >= 1 &&
            clockWasRunningRef.current &&
            lastTickAtRef.current !== null
          ) {
            const residual = Math.max(0, performance.now() - lastTickAtRef.current);
            nextClocks[moverKey] = Math.max(0, nextClocks[moverKey] - residual);
          }

          if (nextClocks[moverKey] > 0 && activeTimeControl.incrementMs > 0) {
            nextClocks[moverKey] += activeTimeControl.incrementMs;
          }

          clocksRef.current = nextClocks;
          lastTickAtRef.current = performance.now();
          setClocks(nextClocks);
        }
      }

      prevMoveCountRef.current = ply;
      const snap = createGameSnapshot(gameState, clocksRef.current);
      setSnapshots((prev) => {
        const lastSnap = prev[prev.length - 1];
        if (lastSnap && lastSnap.ply === ply) {
          return prev;
        }
        return [...prev, snap];
      });
    }
  }, [gameState, isTimedMatch, activeTimeControl.incrementMs]);

  // Accurate real-time delta clock loop (performance.now, 50ms UI refresh)
  useEffect(() => {
    if (!isClockRunning) {
      clockWasRunningRef.current = false;
      lastTickAtRef.current = null;
      return undefined;
    }

    const activeTurn = gameState.turn;
    const activeKey =
      activeTurn === COLORS.WHITE ? 'whiteTimeMs' : 'blackTimeMs';

    lastTickAtRef.current = performance.now();
    clockWasRunningRef.current = true;

    const intervalId = window.setInterval(() => {
      if (lastTickAtRef.current === null) {
        lastTickAtRef.current = performance.now();
        return;
      }

      const now = performance.now();
      const elapsed = Math.max(0, now - lastTickAtRef.current);
      lastTickAtRef.current = now;

      const current = clocksRef.current;
      const prevMs = current[activeKey];
      if (typeof prevMs !== 'number') {
        return;
      }

      const nextMs = Math.max(0, prevMs - elapsed);
      const updated = {
        ...current,
        [activeKey]: nextMs,
      };
      clocksRef.current = updated;
      setClocks(updated);

      if (
        nextMs > 0 &&
        nextMs < 10_000 &&
        !lowTimePlayedRef.current[activeTurn]
      ) {
        lowTimePlayedRef.current[activeTurn] = true;
        playLowTimeSound();
      }

      if (nextMs <= 0) {
        window.clearInterval(intervalId);
        clockWasRunningRef.current = false;
        lastTickAtRef.current = null;
        handleClockTimeout(activeTurn);
      }
    }, 50);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isClockRunning, gameState.turn, handleClockTimeout]);

  // Open Game Over modal briefly after match concludes
  useEffect(() => {
    if (isGameOver && !prevGameOverRef.current) {
      if (modalTimerRef.current) {
        window.clearTimeout(modalTimerRef.current);
      }
      modalTimerRef.current = window.setTimeout(() => {
        setGameOverModalOpen(true);
      }, 360);
    }
    if (!isGameOver) {
      setGameOverModalOpen(false);
    }
    prevGameOverRef.current = isGameOver;
  }, [isGameOver]);

  // Run lightweight game analysis whenever match ends or review mode is active
  const analysis = useMemo(() => {
    if (!isGameOver && !reviewMode) {
      return null;
    }
    return analyzeGame(snapshots);
  }, [isGameOver, reviewMode, snapshots]);

  const maxReviewIndex = Math.max(0, snapshots.length - 1);

  const goToReviewPly = useCallback(
    (nextIndex) => {
      const clamped = Math.max(0, Math.min(maxReviewIndex, nextIndex));
      setReviewIndex((prev) => {
        if (prev !== clamped) {
          playMoveSound();
        }
        return clamped;
      });
    },
    [maxReviewIndex]
  );

  // Keyboard navigation during Game Review (ArrowLeft, ArrowRight, Home, End)
  useEffect(() => {
    if (!reviewMode || setupOpen) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToReviewPly(reviewIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToReviewPly(reviewIndex + 1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        goToReviewPly(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        goToReviewPly(maxReviewIndex);
      } else if (event.key === 'Escape') {
        setReviewMode(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reviewMode, setupOpen, reviewIndex, maxReviewIndex, goToReviewPly]);

  // Cancel active piece/cell targeting or pawn promotion with Escape
  useEffect(() => {
    if (!pendingAbilityId && !pendingPromotion) {
      return undefined;
    }

    function handleCancelOverlay(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setPendingAbilityId(null);
        setPendingPromotion(null);
      }
    }

    window.addEventListener('keydown', handleCancelOverlay);
    return () => window.removeEventListener('keydown', handleCancelOverlay);
  }, [pendingAbilityId, pendingPromotion]);

  // Auto-flip board in Pass & Play mode when enabled in settings
  useEffect(() => {
    if (autoFlipTimerRef.current) {
      window.clearTimeout(autoFlipTimerRef.current);
      autoFlipTimerRef.current = null;
    }

    if (
      !settings.autoFlipPassAndPlay ||
      isBotMatch ||
      reviewMode ||
      setupOpen ||
      draftActive ||
      isGameOver ||
      isBusy ||
      pendingPromotion
    ) {
      return undefined;
    }

    const desiredFlipped = gameState.turn === COLORS.BLACK;

    if (gameState.moveHistory.length === 0) {
      setIsFlipped(false);
      return undefined;
    }

    autoFlipTimerRef.current = window.setTimeout(() => {
      autoFlipTimerRef.current = null;
      setIsFlipped(desiredFlipped);
    }, 380);

    return () => {
      if (autoFlipTimerRef.current) {
        window.clearTimeout(autoFlipTimerRef.current);
        autoFlipTimerRef.current = null;
      }
    };
  }, [
    settings.autoFlipPassAndPlay,
    isBotMatch,
    reviewMode,
    setupOpen,
    draftActive,
    isGameOver,
    isBusy,
    pendingPromotion,
    gameState.turn,
    gameState.moveHistory.length,
  ]);

  // Global hotkey F (KeyF — layout-independent) to flip board
  useEffect(() => {
    function handleFlipKey(event) {
      if (setupOpen || draftActive || gameOverModalOpen) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target;
      const tagName = target?.tagName;
      if (
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (event.code === 'KeyF') {
        event.preventDefault();
        setIsFlipped((prev) => !prev);
      }
    }

    window.addEventListener('keydown', handleFlipKey);
    return () => window.removeEventListener('keydown', handleFlipKey);
  }, [setupOpen, draftActive, gameOverModalOpen]);

  function clearCountdownTimers() {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }

  function clearBotTimer() {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }

  function resetTransientState() {
    clearCountdownTimers();
    clearBotTimer();
    if (shakeTimerRef.current) {
      window.clearTimeout(shakeTimerRef.current);
    }
    if (modalTimerRef.current) {
      window.clearTimeout(modalTimerRef.current);
    }
    if (autoFlipTimerRef.current) {
      window.clearTimeout(autoFlipTimerRef.current);
      autoFlipTimerRef.current = null;
    }
    lastHandledEventTsRef.current = null;
    prevGameOverRef.current = false;
    setCountdown(null);
    setCountdownTitle('');
    setPendingAbilityId(null);
    setPendingPromotion(null);
    setShakeLevel(null);
    setSelectedSquare(null);
    setThemeMenuOpen(false);
    setMobileMovesOpen(false);
    setGameOverModalOpen(false);
    setReviewMode(false);
    setReviewIndex(0);
  }

  useEffect(() => {
    return () => {
      clearCountdownTimers();
      clearBotTimer();
      if (shakeTimerRef.current) {
        window.clearTimeout(shakeTimerRef.current);
      }
      if (modalTimerRef.current) {
        window.clearTimeout(modalTimerRef.current);
      }
      if (autoFlipTimerRef.current) {
        window.clearTimeout(autoFlipTimerRef.current);
      }
    };
  }, []);

  // Sound synthesis & multi-level screen shake driven by gameState.lastEvent
  useEffect(() => {
    const event = gameState.lastEvent;
    if (!event || event.timestamp === lastHandledEventTsRef.current) {
      return;
    }
    lastHandledEventTsRef.current = event.timestamp;

    playSoundForEvent(event, gameState.status);

    const nextShake = getShakeLevel(event);
    if (nextShake) {
      if (shakeTimerRef.current) {
        window.clearTimeout(shakeTimerRef.current);
      }
      setShakeLevel(null);
      window.requestAnimationFrame(() => {
        setShakeLevel(nextShake);
        shakeTimerRef.current = window.setTimeout(() => {
          setShakeLevel(null);
        }, getShakeDurationMs(nextShake));
      });
    }
  }, [gameState.lastEvent, gameState.status]);

  function dispatchAbility(ability, target = null) {
    if (ability.fx?.animation === 'countdown_321') {
      clearCountdownTimers();
      setCountdownTitle(ability.name);
      setCountdown(3);
      playCountdownTickSound(3);

      const t1 = window.setTimeout(() => {
        setCountdown(2);
        playCountdownTickSound(2);
      }, 330);
      const t2 = window.setTimeout(() => {
        setCountdown(1);
        playCountdownTickSound(1);
      }, 660);
      const t3 = window.setTimeout(() => {
        setCountdown(null);
        setCountdownTitle('');
        setGameState((prev) => executeAbility(prev, ability.id, target));
      }, 1000);

      timersRef.current = [t1, t2, t3];
      return;
    }

    setGameState((prev) => executeAbility(prev, ability.id, target));
  }

  // Bot turn scheduler (personality-specific delay & deck)
  useEffect(() => {
    if (!isBotTurn || isBusy) {
      clearBotTimer();
      return undefined;
    }

    setSelectedSquare(null);
    setPendingAbilityId(null);

    const delayMs = getBotDelayMs(activeBotProfile);
    botTimerRef.current = window.setTimeout(() => {
      botTimerRef.current = null;
      const action = chooseBotAction(gameState, {
        botProfile: activeBotProfile,
        botDeck: gameState.decks?.[COLORS.BLACK] ?? null,
      });
      if (!action) {
        return;
      }

      if (action.type === 'move') {
        setGameState((prev) => applyMove(prev, action.from, action.to));
        return;
      }

      if (action.type === 'ability') {
        const ability = getAbilityById(action.abilityId);
        if (ability) {
          dispatchAbility(ability, action.target ?? null);
        }
      }
    }, delayMs);

    return () => {
      clearBotTimer();
    };
  }, [isBotTurn, isBusy, gameState, activeBotProfile]);

  const pendingAbility = useMemo(
    () => (pendingAbilityId ? getAbilityById(pendingAbilityId) : null),
    [pendingAbilityId]
  );

  const targetingAccentColor = useMemo(
    () =>
      pendingAbility
        ? getCategoryTheme(pendingAbility.category).accent
        : '#e09f24',
    [pendingAbility]
  );

  const validTargetSquares = useMemo(() => {
    if (
      !pendingAbility ||
      isGameOver ||
      isBusy ||
      setupOpen ||
      isBotTurn ||
      reviewMode
    ) {
      return [];
    }
    return getAbilityValidTargets(gameState, pendingAbility.id, gameState.turn);
  }, [
    pendingAbility,
    gameState,
    isGameOver,
    isBusy,
    setupOpen,
    isBotTurn,
    reviewMode,
  ]);

  const legalMoves = useMemo(() => {
    if (
      !selectedSquare ||
      isGameOver ||
      isBusy ||
      pendingAbilityId ||
      setupOpen ||
      isBotTurn ||
      reviewMode
    ) {
      return [];
    }
    return getLegalMoves(gameState, selectedSquare);
  }, [
    gameState,
    selectedSquare,
    isGameOver,
    isBusy,
    pendingAbilityId,
    setupOpen,
    isBotTurn,
    reviewMode,
  ]);

  function attemptPlayerMove(from, to) {
    const movesFrom = getLegalMoves(gameState, from);
    const matchingMove = movesFrom.find(
      (m) => m.row === to.row && m.col === to.col
    );
    if (!matchingMove) {
      return false;
    }

    const movingPiece = getPieceAt(gameState.board, from.row, from.col);
    const isRealKingPawn = hasEffect(movingPiece, EFFECT_TYPES.REAL_KING);

    // Open promotion picker only for normal pawns (never for disguised realKing pawns or wall attacks)
    if (
      settings.askPromotion &&
      matchingMove.isPromotion &&
      !matchingMove.isWallTarget &&
      !isRealKingPawn
    ) {
      setPendingPromotion({
        from: { row: from.row, col: from.col },
        to: { row: to.row, col: to.col },
        color: movingPiece.color,
      });
      setSelectedSquare(null);
      return true;
    }

    const nextState = applyMove(gameState, from, to);
    if (nextState !== gameState) {
      setGameState(nextState);
      setSelectedSquare(null);
      return true;
    }
    return false;
  }

  function handleSelectPromotion(promotionType) {
    if (!pendingPromotion) {
      return;
    }
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    const nextState = applyMove(gameState, from, to, { promotionType });
    if (nextState !== gameState) {
      setGameState(nextState);
      setSelectedSquare(null);
    }
  }

  function handleSquareClick(row, col) {
    if (
      isGameOver ||
      isBusy ||
      pendingPromotion ||
      setupOpen ||
      isBotTurn ||
      reviewMode
    ) {
      return;
    }

    if (pendingAbilityId) {
      const ability = getAbilityById(pendingAbilityId);
      if (!ability || !canUseAbility(gameState, ability.id)) {
        setPendingAbilityId(null);
        return;
      }

      if (ability.targeting === ABILITY_TARGETING.PIECE) {
        const isValidTarget = validTargetSquares.some(
          (sq) => sq.row === row && sq.col === col
        );
        if (!isValidTarget) {
          playIllegalSound();
          return;
        }
      }

      setPendingAbilityId(null);
      dispatchAbility(ability, { row, col });
      return;
    }

    if (selectedSquare) {
      const isTargetLegal = legalMoves.some((m) => m.row === row && m.col === col);
      if (isTargetLegal) {
        attemptPlayerMove(selectedSquare, { row, col });
        return;
      }

      if (selectedSquare.row === row && selectedSquare.col === col) {
        setSelectedSquare(null);
        return;
      }
    }

    const clickedPiece = getPieceAt(gameState.board, row, col);
    if (clickedPiece && clickedPiece.color === gameState.turn) {
      if (
        hasEffect(clickedPiece, EFFECT_TYPES.WALL) ||
        hasEffect(clickedPiece, EFFECT_TYPES.TRAPPED)
      ) {
        playIllegalSound();
        setSelectedSquare(null);
        return;
      }
      setSelectedSquare({ row, col });
      return;
    }

    setSelectedSquare(null);
  }

  function handlePieceDrop(from, to) {
    if (
      isGameOver ||
      isBusy ||
      pendingPromotion ||
      setupOpen ||
      isBotTurn ||
      reviewMode
    ) {
      return;
    }
    attemptPlayerMove(from, to);
  }

  function handleToggleFlip() {
    setIsFlipped((prev) => !prev);
  }

  function handleUseAbility(abilityId) {
    if (
      isGameOver ||
      isBusy ||
      pendingPromotion ||
      setupOpen ||
      isBotTurn ||
      reviewMode ||
      !canUseAbility(gameState, abilityId)
    ) {
      return;
    }

    const ability = getAbilityById(abilityId);
    if (!ability) {
      return;
    }

    setSelectedSquare(null);

    if (ability.targeting !== ABILITY_TARGETING.INSTANT) {
      setPendingAbilityId((prev) => (prev === abilityId ? null : abilityId));
      return;
    }

    setPendingAbilityId(null);
    dispatchAbility(ability, null);
  }

  function handleMercyDraw() {
    if (isGameOver || isBusy || isBotTurn || reviewMode || !gameState.isKingDuel) {
      return;
    }
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setGameState((prev) => acceptMercyDraw(prev));
  }

  function handleResign() {
    if (isGameOver || isBusy || setupOpen || reviewMode) {
      return;
    }
    clearBotTimer();
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setPendingPromotion(null);

    setGameState((prev) => {
      if (prev.status !== GAME_STATUS.PLAYING) {
        return prev;
      }
      const resigningColor = isBotMatch ? COLORS.WHITE : prev.turn;
      const winnerColor = getOpponentColor(resigningColor);
      const timestamp = Date.now();
      const moveNumber = prev.moveHistory.length + 1;

      return {
        ...prev,
        status: GAME_STATUS.FINISHED,
        winner: winnerColor,
        lastEvent: {
          type: 'resign',
          abilityId: null,
          player: resigningColor,
          from: null,
          to: null,
          fx: { animation: 'resign', shake: false, badge: null, sound: 'victory' },
          timestamp,
        },
        moveHistory: [
          ...prev.moveHistory,
          {
            kind: 'resign',
            moveNumber,
            color: resigningColor,
            evaluation: null,
          },
        ],
      };
    });
  }

  function handleToggleSound() {
    toggleSound();
  }

  function resetClocksForConfig(config) {
    const freshClocks = createClocksForConfig(config);
    clocksRef.current = freshClocks;
    lastTickAtRef.current = null;
    clockWasRunningRef.current = false;
    lowTimePlayedRef.current = {
      [COLORS.WHITE]: false,
      [COLORS.BLACK]: false,
    };
    prevMoveCountRef.current = 0;
    setClocks(freshClocks);
    return freshClocks;
  }

  function launchFreshDraft(config) {
    resetTransientState();
    resetClocksForConfig(config);
    setMatchConfig(config);
    setDraftPairs(generateDraftPairs(ABILITIES));
    setDraftSessionKey((prev) => prev + 1);
    setSetupOpen(false);
    setDraftActive(true);
  }

  function handleStartMatch(nextConfig) {
    if (nextConfig.deckMode === DECK_MODES.DRAFT) {
      launchFreshDraft(nextConfig);
      return;
    }

    resetTransientState();
    setDraftActive(false);
    const freshClocks = resetClocksForConfig(nextConfig);
    const freshState = createStateForConfig(nextConfig);
    setMatchConfig(nextConfig);
    setGameState(freshState);
    setSnapshots([createGameSnapshot(freshState, freshClocks)]);
    setHasStartedMatch(true);
    setSetupOpen(false);
  }

  function handleDraftComplete({ whiteDeck, blackDeck }) {
    resetTransientState();
    setDraftActive(false);
    const freshClocks = resetClocksForConfig(matchConfig);
    const freshState = createStateForConfig(matchConfig, {
      whiteDeck,
      blackDeck,
    });
    setGameState(freshState);
    setSnapshots([createGameSnapshot(freshState, freshClocks)]);
    setHasStartedMatch(true);
  }

  function handleDraftBack() {
    setDraftActive(false);
    setSetupOpen(true);
  }

  function handleOpenSetup() {
    if (isBusy) {
      return;
    }
    clearBotTimer();
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setPendingPromotion(null);
    setGameOverModalOpen(false);
    setDraftActive(false);
    setSetupOpen(true);
  }

  function handleNewGame() {
    // In Draft mode, Rematch / New Game starts a brand-new Draft with fresh random pairs
    if (matchConfig.deckMode === DECK_MODES.DRAFT) {
      launchFreshDraft(matchConfig);
      return;
    }

    resetTransientState();
    const freshClocks = resetClocksForConfig(matchConfig);
    const freshState = createStateForConfig(matchConfig);
    setGameState(freshState);
    setSnapshots([createGameSnapshot(freshState, freshClocks)]);
  }

  function handleEnterReview() {
    setGameOverModalOpen(false);
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setReviewMode(true);
    setReviewIndex(snapshots.length > 1 ? 1 : 0);
  }

  function handleExitReview() {
    setReviewMode(false);
  }

  const topPlayerName = isBotMatch
    ? activeBotProfile?.name ?? 'Бот'
    : 'Игрок 2';
  const topPlayerFullName = isBotMatch && activeBotProfile
    ? `${activeBotProfile.name} · ${activeBotProfile.rating}`
    : 'Чёрные';
  const bottomPlayerName = isBotMatch ? 'Вы' : 'Игрок 1';

  const winnerLabel =
    gameState.winner === COLORS.WHITE
      ? isBotMatch
        ? 'Вы победили'
        : 'Победа белых'
      : gameState.winner === COLORS.BLACK
        ? isBotMatch && activeBotProfile
          ? `Победа: ${activeBotProfile.name}`
          : 'Победа чёрных'
        : null;

  const gameOverReason = isDraw
    ? 'Пощада в дуэли королей'
    : gameState.lastEvent?.type === EVENT_TYPES.TIMEOUT
      ? 'Время вышло'
      : gameState.lastEvent?.type === 'resign'
        ? 'Сдача'
        : gameState.lastMove?.realKingCaptured
          ? 'Скрытый король повержен'
          : 'Король повержен';

  const isPlayerInputLocked =
    isGameOver ||
    isBusy ||
    Boolean(pendingPromotion) ||
    setupOpen ||
    draftActive ||
    isBotTurn ||
    reviewMode;

  // Resolve displayed board/energy/captured/badges depending on live vs review mode
  const activeSnapshot = reviewMode
    ? snapshots[reviewIndex] ?? snapshots[snapshots.length - 1]
    : null;

  const displayedBoard = activeSnapshot ? activeSnapshot.board : gameState.board;
  const displayedCells = activeSnapshot ? activeSnapshot.cells : gameState.cells;
  const displayedEnergy = activeSnapshot
    ? activeSnapshot.energy
    : gameState.energy;
  const displayedCaptured = activeSnapshot
    ? activeSnapshot.captured
    : gameState.captured;
  const displayedLastMove = activeSnapshot
    ? activeSnapshot.lastMove
    : gameState.lastMove;
  const displayedTurn = activeSnapshot ? activeSnapshot.turn : gameState.turn;

  const currentAnalyzedMove =
    reviewMode && analysis && reviewIndex > 0
      ? analysis.moves[reviewIndex - 1] ?? null
      : null;

  const currentTimelinePoint =
    reviewMode && analysis
      ? analysis.timeline[reviewIndex] ?? analysis.timeline[0] ?? null
      : null;

  const reviewBadge =
    reviewMode &&
    currentAnalyzedMove?.badgeMeta &&
    currentAnalyzedMove?.focusSquare
      ? {
          row: currentAnalyzedMove.focusSquare.row,
          col: currentAnalyzedMove.focusSquare.col,
          ...currentAnalyzedMove.badgeMeta,
        }
      : null;

  const reviewArrow =
    reviewMode && currentAnalyzedMove?.missedKingCapture
      ? currentAnalyzedMove.missedKingCapture
      : null;

  const clearDrawingsKey = `${gameState.moveHistory.length}-${gameState.lastEvent?.timestamp ?? 0}-${reviewMode}-${reviewIndex}`;

  const displayedWhiteTimeMs = reviewMode
    ? activeSnapshot?.whiteTimeMs ?? null
    : isTimedMatch
      ? clocks.whiteTimeMs
      : null;

  const displayedBlackTimeMs = reviewMode
    ? activeSnapshot?.blackTimeMs ?? null
    : isTimedMatch
      ? clocks.blackTimeMs
      : null;

  const blackPlayerProps = {
    color: COLORS.BLACK,
    label: topPlayerName,
    isBot: isBotMatch,
    botProfile: activeBotProfile,
    isActive: !isGameOver && !reviewMode && displayedTurn === COLORS.BLACK,
    isThinking: isBotTurn,
    isWinner: isFinished && gameState.winner === COLORS.BLACK,
    energy: displayedEnergy[COLORS.BLACK],
    capturedPieces: displayedCaptured[COLORS.BLACK],
    timeMs: displayedBlackTimeMs,
    isClockActive: !isGameOver && !reviewMode && isTimedMatch && displayedTurn === COLORS.BLACK,
    isReviewClock: reviewMode,
  };

  const whitePlayerProps = {
    color: COLORS.WHITE,
    label: bottomPlayerName,
    isBot: false,
    botProfile: null,
    isActive: !isGameOver && !reviewMode && displayedTurn === COLORS.WHITE,
    isThinking: false,
    isWinner: isFinished && gameState.winner === COLORS.WHITE,
    energy: displayedEnergy[COLORS.WHITE],
    capturedPieces: displayedCaptured[COLORS.WHITE],
    timeMs: displayedWhiteTimeMs,
    isClockActive: !isGameOver && !reviewMode && isTimedMatch && displayedTurn === COLORS.WHITE,
    isReviewClock: reviewMode,
  };

  const topBarProps = isFlipped ? whitePlayerProps : blackPlayerProps;
  const bottomBarProps = isFlipped ? blackPlayerProps : whitePlayerProps;

  return (
    <section
      style={{ containerType: 'inline-size' }}
      className={`flex w-full flex-1 flex-col justify-center ${getShakeClassName(
        shakeLevel
      )}`}
    >
      {setupOpen && (
        <MatchSetupModal
          initialOpponentMode={matchConfig.opponentMode}
          initialBotId={matchConfig.botId}
          initialMode={matchConfig.mode}
          initialTimeControlId={matchConfig.timeControlId}
          initialDeckMode={matchConfig.deckMode}
          initialDeck={matchConfig.deck}
          canCancel
          onStart={handleStartMatch}
          onCancel={() => {
            if (hasStartedMatch) {
              setSetupOpen(false);
            } else {
              navigate('/');
            }
          }}
        />
      )}

      {gameOverModalOpen && isGameOver && !setupOpen && !draftActive && !reviewMode && (
        <GameOverModal
          status={gameState.status}
          winner={gameState.winner}
          reason={gameOverReason}
          blackName={topPlayerFullName}
          moveCount={gameState.moveHistory.length}
          accuracy={analysis?.accuracy ?? null}
          onReview={handleEnterReview}
          onRematch={handleNewGame}
          onSetupNew={handleOpenSetup}
          onClose={() => setGameOverModalOpen(false)}
        />
      )}

      {/* Mobile bottom-sheet drawer for full 2-column Move Log */}
      {mobileMovesOpen && !reviewMode && !draftActive && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Журнал ходов партии"
          onClick={() => setMobileMovesOpen(false)}
          className="fixed inset-0 z-50 flex items-end bg-[var(--bg-overlay)] backdrop-blur-xs lg:hidden"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
            className="flex max-h-[68dvh] w-full flex-col overflow-hidden rounded-t-lg border-t border-[var(--border-main)] bg-[var(--bg-card)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-main)] px-4 py-3">
              <div className="flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-[var(--accent)]" />
                <span className="font-display text-sm font-bold text-[var(--text-main)]">
                  Журнал ходов ({gameState.moveHistory.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMovesOpen(false)}
                aria-label="Закрыть журнал ходов"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)] hover:text-[var(--text-main)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex min-h-[200px] flex-1 flex-col overflow-hidden">
              <EventLog entries={gameState.moveHistory} variant="embedded" />
            </div>
          </div>
        </div>
      )}

      {draftActive ? (
        <DraftScreen
          key={draftSessionKey}
          pairs={draftPairs}
          opponentMode={matchConfig.opponentMode}
          botProfile={activeBotProfile}
          modeConfig={modeConfig}
          timeControl={activeTimeControl}
          onComplete={handleDraftComplete}
          onBack={handleDraftBack}
        />
      ) : (
      /* Full-height Chess.com / Lichess workspace (fits 100dvh on mobile without scroll) */
      <div
        className={[
          'mx-auto flex w-full flex-col items-center lg:flex-row lg:items-stretch lg:justify-center lg:gap-4 xl:gap-5',
          reviewMode
            ? 'justify-start gap-2'
            : 'min-h-[calc(100dvh-12px)] justify-between gap-1.5 lg:min-h-0 lg:justify-center',
        ].join(' ')}
      >
        {/* LEFT COLUMN: Eval Bar (in review) + Flush Player Bars + Large Square Board */}
        <div
          className={[
            'flex w-full flex-col lg:min-w-[380px] lg:shrink-0 lg:gap-2',
            reviewMode
              ? 'gap-2 lg:w-[min(calc(100dvh-168px),calc(100cqi-420px))] xl:w-[min(calc(100dvh-168px),calc(100cqi-452px))]'
              : 'min-h-[calc(100dvh-12px)] justify-between gap-1.5 lg:min-h-0 lg:justify-start lg:w-[min(calc(100dvh-168px),calc(100cqi-384px))] xl:w-[min(calc(100dvh-168px),calc(100cqi-416px))]',
          ].join(' ')}
        >
          {/* Mobile compact header strip with explicit Menu exit (since global bottom nav is hidden) */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Выйти в меню"
                title="В главное меню"
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] active:scale-[0.98]"
              >
                <Home className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Меню</span>
              </button>

              <span className="truncate font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                {reviewMode ? (
                  <span className="text-[var(--text-main)]">
                    Разбор · {reviewIndex}/{maxReviewIndex}
                  </span>
                ) : (
                  <>
                    <span className="text-[var(--text-main)]">{modeConfig?.name}</span>
                    {isTimedMatch && ` · ${activeTimeControl.label}`}
                  </>
                )}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={cycleBoardTheme}
                title={`Тема доски: ${boardTheme.name}`}
                aria-label="Сменить тему доски"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)]"
              >
                <Palette className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleOpenSetup}
                aria-label="Настройка матча и колоды"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Колода</span>
              </button>
            </div>
          </div>

          {/* Mobile horizontal Eval Bar in Review Mode */}
          {reviewMode && currentTimelinePoint && (
            <div className="lg:hidden">
              <EvalBar
                evalAfter={currentTimelinePoint.evalAfter}
                evalNumeric={currentTimelinePoint.evalNumeric}
                orientation="horizontal"
                isFlipped={isFlipped}
              />
            </div>
          )}

          {/* King Duel special banner */}
          {isKingDuelActive && (
            <div
              role="region"
              aria-label="Дуэль королей"
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--accent)] bg-[var(--bg-card)] px-3.5 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Crown className="h-4.5 w-4.5 shrink-0 text-[var(--accent)]" />
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold text-[var(--text-main)] sm:text-sm">
                    Дуэль королей
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-secondary)]">
                    Остались только короли — можно разойтись миром.
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={isBusy || isBotTurn}
                onClick={handleMercyDraw}
                className="shrink-0"
              >
                <Handshake className="h-3.5 w-3.5" />
                Пощадить
              </Button>
            </div>
          )}

          {/* Mobile game-over banner (when modal is dismissed and not in review) */}
          {isGameOver && !reviewMode && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-card)] px-3 py-2.5 lg:hidden">
              <div className="min-w-0">
                <span className="block font-mono text-[10px] text-[var(--text-secondary)]">
                  {gameOverReason}
                </span>
                <span className="font-display block truncate text-sm font-bold text-[var(--text-main)]">
                  {isDraw ? 'Ничья' : winnerLabel}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button variant="primary" size="sm" onClick={handleEnterReview}>
                  <BarChart3 className="h-3.5 w-3.5" />
                  Разбор
                </Button>
                <Button variant="secondary" size="sm" onClick={handleNewGame}>
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Targeting mode prompt banner */}
          {pendingAbility && !reviewMode && !isGameOver && (
            <div
              role="status"
              className="flex min-h-[44px] items-center justify-between gap-2.5 rounded-lg border border-[var(--accent)] bg-[var(--bg-elevated)] px-3 py-1.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Crosshair className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <p className="truncate text-xs font-medium text-[var(--text-main)]">
                  <span className="font-display font-bold">
                    {pendingAbility.name}:
                  </span>{' '}
                  {pendingAbility.id === 'interrogation'
                    ? 'Выберите пешку врага'
                    : 'Выберите фигуру врага'}
                  <span className="hidden text-[var(--text-secondary)] sm:inline">
                    {' '}· Esc для отмены
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingAbilityId(null)}
                className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Отмена</span>
              </button>
            </div>
          )}

          {/* Board + Flush Player Panels group (height-constrained on mobile so 2x2 cards + bar fit in 100dvh) */}
          <div
            className={[
              'mx-auto flex w-full flex-col gap-1.5 lg:gap-2',
              reviewMode
                ? 'max-w-[min(100%,calc(100dvh-320px))] lg:max-w-none'
                : 'max-w-[min(100%,calc(100dvh-305px))] lg:max-w-none',
            ].join(' ')}
          >
            {/* Top player bar (swaps when board is flipped) */}
            <div className={reviewMode ? 'lg:pl-[34px]' : ''}>
              <PlayerPanel {...topBarProps} />
            </div>

            {/* Board row: optional vertical EvalBar on left (desktop review) + ChessBoard */}
            <div className="flex w-full items-stretch gap-2">
              {reviewMode && currentTimelinePoint && (
                <div className="hidden shrink-0 lg:flex">
                  <EvalBar
                    evalAfter={currentTimelinePoint.evalAfter}
                    evalNumeric={currentTimelinePoint.evalNumeric}
                    orientation="vertical"
                    isFlipped={isFlipped}
                  />
                </div>
              )}

              <div className="relative min-w-0 flex-1">
                <ChessBoard
                  board={displayedBoard}
                  cells={displayedCells}
                  turn={displayedTurn}
                  selectedSquare={reviewMode ? null : selectedSquare}
                  legalMoves={reviewMode ? [] : legalMoves}
                  lastMove={displayedLastMove}
                  lastEvent={reviewMode ? null : gameState.lastEvent}
                  trailEvent={
                    reviewMode
                      ? activeSnapshot?.lastEvent ?? null
                      : gameState.lastEvent
                  }
                  trailTriggerKey={
                    reviewMode
                      ? `review-${reviewIndex}-${activeSnapshot?.lastEvent?.timestamp ?? 0}`
                      : `live-${gameState.lastEvent?.timestamp ?? 0}`
                  }
                  moveEvaluation={reviewMode ? null : gameState.moveEvaluation}
                  reviewBadge={reviewBadge}
                  reviewArrow={reviewArrow}
                  boardTheme={boardTheme}
                  isFlipped={isFlipped}
                  isBotMatch={isBotMatch}
                  reviewMode={reviewMode}
                  clearDrawingsKey={clearDrawingsKey}
                  countdown={reviewMode ? null : countdown}
                  countdownTitle={countdownTitle}
                  targetingMode={!reviewMode && Boolean(pendingAbilityId)}
                  validTargetSquares={reviewMode ? [] : validTargetSquares}
                  targetingAccentColor={targetingAccentColor}
                  disabled={isPlayerInputLocked}
                  onSquareClick={handleSquareClick}
                  onPieceDrop={handlePieceDrop}
                />

                {/* Compact pawn promotion picker overlay */}
                {pendingPromotion && !reviewMode && !isGameOver && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Выбор фигуры при превращении пешки"
                    className="absolute inset-0 z-40 flex items-center justify-center rounded-md bg-[var(--bg-sidebar)]/80 p-3 backdrop-blur-[2px]"
                  >
                    <div className="w-full max-w-[300px] rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5 shadow-2xl">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="font-display block text-sm font-bold text-[var(--text-main)]">
                          Выберите фигуру
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingPromotion(null)}
                          aria-label="Отменить ход"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-main)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { type: PIECE_TYPES.QUEEN, label: 'Ферзь' },
                          { type: PIECE_TYPES.ROOK, label: 'Ладья' },
                          { type: PIECE_TYPES.BISHOP, label: 'Слон' },
                          { type: PIECE_TYPES.KNIGHT, label: 'Конь' },
                        ].map((option) => (
                          <button
                            key={option.type}
                            type="button"
                            onClick={() => handleSelectPromotion(option.type)}
                            className="group flex min-h-[74px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-2 transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          >
                            <div className="h-10 w-10">
                              <ChessPieceIcon
                                type={option.type}
                                color={pendingPromotion.color}
                              />
                            </div>
                            <span className="font-display text-[11px] font-semibold text-[var(--text-secondary)] group-hover:text-[var(--text-main)]">
                              {option.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom player bar (swaps when board is flipped) */}
            <div className={reviewMode ? 'lg:pl-[34px]' : ''}>
              <PlayerPanel {...bottomBarProps} />
            </div>
          </div>

          {/* Mobile bottom section: GameReviewPanel in review mode, or 2x2 AbilityPanel + 44px Action Bar in battle */}
          <div className="flex flex-col gap-1.5 lg:hidden">
            {reviewMode && analysis ? (
              <GameReviewPanel
                analysis={analysis}
                reviewIndex={reviewIndex}
                maxIndex={maxReviewIndex}
                blackName={topPlayerFullName}
                isFlipped={isFlipped}
                onFlipBoard={handleToggleFlip}
                onSelectPly={goToReviewPly}
                onFirst={() => goToReviewPly(0)}
                onPrev={() => goToReviewPly(reviewIndex - 1)}
                onNext={() => goToReviewPly(reviewIndex + 1)}
                onLast={() => goToReviewPly(maxReviewIndex)}
                onRematch={handleNewGame}
                onExit={handleExitReview}
              />
            ) : (
              <>
                <AbilityPanel
                  gameState={gameState}
                  abilities={deckAbilities}
                  pendingAbilityId={pendingAbilityId}
                  disabled={isPlayerInputLocked}
                  layout="mobile"
                  onUseAbility={handleUseAbility}
                />

                {/* Compact mobile bottom action bar */}
                <div
                  style={{
                    paddingBottom: 'max(0.25rem, env(safe-area-inset-bottom, 0px))',
                  }}
                  className="grid grid-cols-5 gap-1.5 pt-0.5"
                >
                  <button
                    type="button"
                    onClick={handleNewGame}
                    className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1 text-[10px] font-semibold text-[var(--text-main)] active:scale-[0.97]"
                  >
                    <RotateCcw className="h-4 w-4 text-[var(--accent)]" />
                    <span className="leading-none">Новая</span>
                  </button>

                  <button
                    type="button"
                    disabled={isGameOver || isBusy}
                    onClick={handleResign}
                    className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1 text-[10px] font-semibold text-[var(--text-main)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
                  >
                    <Flag className="h-4 w-4" />
                    <span className="leading-none">Сдаться</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFlip}
                    aria-pressed={isFlipped}
                    className={[
                      'flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-semibold active:scale-[0.97]',
                      isFlipped
                        ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)]',
                    ].join(' ')}
                  >
                    <ArrowUpDown className="h-4 w-4" />
                    <span className="leading-none">Поворот</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleSound}
                    aria-pressed={soundOn}
                    className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1 text-[10px] font-semibold text-[var(--text-main)] active:scale-[0.97]"
                  >
                    {soundOn ? (
                      <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                    <span className="leading-none">Звук</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileMovesOpen(true)}
                    className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1 text-[10px] font-semibold text-[var(--text-main)] active:scale-[0.97]"
                  >
                    <ScrollText className="h-4 w-4 text-[var(--accent)]" />
                    <span className="leading-none">
                      Ходы{gameState.moveHistory.length > 0 ? ` (${gameState.moveHistory.length})` : ''}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT PANEL (Desktop only) */}
        <aside className="hidden max-h-[calc(100dvh-32px)] w-[364px] shrink-0 flex-col lg:flex xl:w-[396px]">
          {reviewMode && analysis ? (
            <GameReviewPanel
              analysis={analysis}
              reviewIndex={reviewIndex}
              maxIndex={maxReviewIndex}
              blackName={topPlayerFullName}
              isFlipped={isFlipped}
              onFlipBoard={handleToggleFlip}
              onSelectPly={goToReviewPly}
              onFirst={() => goToReviewPly(0)}
              onPrev={() => goToReviewPly(reviewIndex - 1)}
              onNext={() => goToReviewPly(reviewIndex + 1)}
              onLast={() => goToReviewPly(maxReviewIndex)}
              onRematch={handleNewGame}
              onExit={handleExitReview}
            />
          ) : (
            <div className="flex h-full flex-col overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)]">
              {/* Panel header: mode & setup */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display truncate text-sm font-bold text-[var(--text-main)]">
                      {isBotMatch && activeBotProfile
                        ? `${activeBotProfile.name} · ${activeBotProfile.rating}`
                        : 'Pass & Play'}
                    </span>
                    <span className="rounded border border-[var(--border-main)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-main)]">
                      {modeConfig?.name}
                    </span>
                    {matchConfig.deckMode === DECK_MODES.DRAFT && (
                      <span className="rounded border border-[var(--accent)]/60 bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--accent)]">
                        Драфт
                      </span>
                    )}
                    {isTimedMatch && (
                      <span className="rounded border border-[var(--border-main)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                        {activeTimeControl.label}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                    {isDraw
                      ? 'Ничья — Пощада'
                      : isFinished
                        ? winnerLabel
                        : isBotTurn
                          ? 'Бот выбирает ход...'
                          : gameState.turn === COLORS.WHITE
                            ? `Ход: ${bottomPlayerName}`
                            : `Ход: ${topPlayerName}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleOpenSetup}
                  title="Настройка матча и колоды"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Колода</span>
                </button>
              </div>

              {/* Game-over banner inside desktop panel */}
              {isGameOver && (
                <div className="flex shrink-0 flex-col gap-2.5 border-b border-[var(--border-main)] bg-[var(--bg-card-hover)] px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="block font-mono text-[10px] text-[var(--text-secondary)]">
                        {gameOverReason}
                      </span>
                      <span className="font-display text-base font-bold text-[var(--text-main)]">
                        {isDraw ? 'Ничья' : winnerLabel}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="primary" size="sm" onClick={handleEnterReview}>
                      <BarChart3 className="h-3.5 w-3.5" />
                      Разбор
                    </Button>
                    <Button variant="secondary" size="sm" onClick={handleNewGame}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Реванш
                    </Button>
                  </div>
                </div>
              )}

              {/* Top section: compact 2-column move log */}
              <EventLog entries={gameState.moveHistory} variant="embedded" />

              {/* Middle section: energy bar (1..10) + 4 tactical ability tiles */}
              <AbilityPanel
                gameState={gameState}
                abilities={deckAbilities}
                pendingAbilityId={pendingAbilityId}
                disabled={isPlayerInputLocked}
                layout="desktop"
                onUseAbility={handleUseAbility}
              />

              {/* Bottom control row */}
              <div className="relative shrink-0 border-t border-[var(--border-main)] bg-[var(--bg-sidebar)] p-3">
                {themeMenuOpen && (
                  <div className="mb-2.5 flex items-center justify-between gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-card)] p-1.5">
                    {BOARD_THEMES.map((option) => {
                      const isActive = option.id === themeId;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setBoardTheme(option.id);
                            setThemeMenuOpen(false);
                          }}
                          className={[
                            'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium transition-colors',
                            isActive
                              ? 'border border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-main)]'
                              : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-main)]',
                          ].join(' ')}
                        >
                          <span
                            aria-hidden="true"
                            className="grid h-3.5 w-3.5 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-[2px]"
                          >
                            <span style={{ backgroundColor: option.light }} />
                            <span style={{ backgroundColor: option.dark }} />
                            <span style={{ backgroundColor: option.dark }} />
                            <span style={{ backgroundColor: option.light }} />
                          </span>
                          <span>{option.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-5 gap-1.5">
                  <button
                    type="button"
                    onClick={handleNewGame}
                    title="Начать новую партию"
                    className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-2 text-[10px] font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
                  >
                    <RotateCcw className="h-4 w-4 text-[var(--accent)]" />
                    <span className="leading-none">Новая</span>
                  </button>

                  <button
                    type="button"
                    disabled={isGameOver || isBusy}
                    onClick={handleResign}
                    title="Сдаться в текущей партии"
                    className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-2 text-[10px] font-semibold text-[var(--text-main)] transition-colors hover:border-[#d9534f] hover:text-[var(--text-cost-missing)] disabled:pointer-events-none disabled:opacity-40"
                  >
                    <Flag className="h-4 w-4" />
                    <span className="leading-none">Сдаться</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleFlip}
                    aria-pressed={isFlipped}
                    title="Перевернуть доску (F)"
                    className={[
                      'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-2 text-[10px] font-semibold transition-colors',
                      isFlipped
                        ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]',
                    ].join(' ')}
                  >
                    <ArrowUpDown className="h-4 w-4" />
                    <span className="leading-none">Поворот</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleSound}
                    aria-pressed={soundOn}
                    title={soundOn ? 'Выключить звук' : 'Включить звук'}
                    className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-2 text-[10px] font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
                  >
                    {soundOn ? (
                      <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                    <span className="leading-none">Звук</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setThemeMenuOpen((prev) => !prev)}
                    aria-expanded={themeMenuOpen}
                    title={`Тема доски: ${boardTheme.name}`}
                    className={[
                      'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-2 text-[10px] font-semibold transition-colors',
                      themeMenuOpen
                        ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--accent)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]',
                    ].join(' ')}
                  >
                    <Palette className="h-4 w-4" />
                    <span className="leading-none">Доска</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
      )}
    </section>
  );
}
