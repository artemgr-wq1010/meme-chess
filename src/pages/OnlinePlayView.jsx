import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  Bot,
  Crosshair,
  Crown,
  Eye,
  Flag,
  Globe,
  Handshake,
  Home,
  Loader2,
  Palette,
  RotateCcw,
  ScrollText,
  Trophy,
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
  GAME_MODES,
  GAME_MODE_CONFIGS,
  GAME_STATUS,
  PIECE_TYPES,
  analyzeGame,
  canUseAbility,
  getAbilityById,
  getAbilityValidTargets,
  getLegalMoves,
  getPieceAt,
  hasEffect,
  playCountdownTickSound,
  playIllegalSound,
  playMoveSound,
  playSoundForEvent,
  toggleSound,
} from '../engine/index.js';
import { useOnlineGame } from '../hooks/useOnlineGame.js';
import { BOARD_THEMES, useBoardTheme } from '../utils/boardThemes.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import { useSettings } from '../utils/useSettings.js';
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
  PlayerPanel,
} from '../components/index.js';

export function OnlinePlayView({ gameId }) {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const soundOn = settings.soundEnabled;
  const {
    themeId,
    theme: boardTheme,
    setBoardTheme,
    cycleBoardTheme,
  } = useBoardTheme();

  const {
    loading,
    error,
    actionError,
    gameRow,
    whiteProfile,
    blackProfile,
    myColor,
    isSpectator,
    opponentOnline,
    timeControl,
    hydratedDraft,
    gameState,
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
  } = useOnlineGame(gameId);

  const [selectedSquare, setSelectedSquare] = useState(null);
  const [pendingAbilityId, setPendingAbilityId] = useState(null);
  const [pendingPromotion, setPendingPromotion] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [countdownTitle, setCountdownTitle] = useState('');
  const [shakeLevel, setShakeLevel] = useState(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [mobileMovesOpen, setMobileMovesOpen] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);

  const [gameOverModalOpen, setGameOverModalOpen] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);

  const timersRef = useRef([]);
  const shakeTimerRef = useRef(null);
  const resignTimerRef = useRef(null);
  const modalTimerRef = useRef(null);
  const flipInitializedRef = useRef(null);
  const lastShakeEventTsRef = useRef(null);
  const prevFinishedRef = useRef(false);

  // Reset UI transient state when switching gameId (e.g. rematch)
  useEffect(() => {
    flipInitializedRef.current = null;
    lastShakeEventTsRef.current = null;
    prevFinishedRef.current = false;
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setPendingPromotion(null);
    setCountdown(null);
    setCountdownTitle('');
    setShakeLevel(null);
    setConfirmResign(false);
    setGameOverModalOpen(false);
    setReviewMode(false);
    setReviewIndex(0);
    setThemeMenuOpen(false);
    setMobileMovesOpen(false);
  }, [gameId]);

  // Auto-orient board once player's color is known (Black -> flipped by default)
  useEffect(() => {
    if (!gameRow?.id) return;
    if (flipInitializedRef.current === `${gameRow.id}-${myColor}`) return;
    flipInitializedRef.current = `${gameRow.id}-${myColor}`;
    setIsFlipped(myColor === COLORS.BLACK);
  }, [gameRow?.id, myColor]);

  // Auto-navigate both players into the rematch game once next_game_id is set
  useEffect(() => {
    if (gameRow?.next_game_id && gameRow.next_game_id !== gameId) {
      navigate(`/play?game=${encodeURIComponent(gameRow.next_game_id)}`, {
        replace: true,
      });
    }
  }, [gameRow?.next_game_id, gameId, navigate]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
      if (modalTimerRef.current) window.clearTimeout(modalTimerRef.current);
    };
  }, []);

  const isFinished =
    gameRow?.status === 'finished' ||
    gameState?.status === GAME_STATUS.FINISHED;
  const isDraw =
    (gameRow?.status === 'finished' && gameRow?.winner === 'draw') ||
    gameState?.status === GAME_STATUS.DRAW;
  const isGameOver = isFinished || isDraw;
  const isBusy = countdown !== null;
  const isMyTurn =
    !isSpectator &&
    !isGameOver &&
    gameRow?.status === 'playing' &&
    gameState?.turn === myColor;

  // Screen shake on new live events
  useEffect(() => {
    if (!liveVfxEvent || liveVfxEvent.timestamp === lastShakeEventTsRef.current) {
      return;
    }
    lastShakeEventTsRef.current = liveVfxEvent.timestamp;
    const nextShake = getShakeLevel(liveVfxEvent);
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
  }, [liveVfxEvent]);

  // Open Game Over modal & play finish sound when match ends
  useEffect(() => {
    if (isGameOver && !prevFinishedRef.current) {
      prevFinishedRef.current = true;
      setSelectedSquare(null);
      setPendingAbilityId(null);
      setPendingPromotion(null);
      setConfirmResign(false);

      if (
        gameRow?.finish_reason === 'Сдача' ||
        gameRow?.finish_reason === 'Время вышло' ||
        isDraw
      ) {
        playSoundForEvent(
          { fx: { sound: 'victory' } },
          GAME_STATUS.FINISHED
        );
      }

      if (modalTimerRef.current) {
        window.clearTimeout(modalTimerRef.current);
      }
      modalTimerRef.current = window.setTimeout(() => {
        setGameOverModalOpen(true);
      }, 450);
    } else if (!isGameOver) {
      prevFinishedRef.current = false;
    }
  }, [isGameOver, gameRow?.finish_reason, isDraw]);

  // Clear selection/targeting when turn switches away
  useEffect(() => {
    if (!isMyTurn) {
      setSelectedSquare(null);
      setPendingAbilityId(null);
      setPendingPromotion(null);
    }
  }, [isMyTurn]);

  // Escape cancels targeting or promotion
  useEffect(() => {
    if (!pendingAbilityId && !pendingPromotion) return undefined;
    function handleEsc(event) {
      if (event.key === 'Escape') {
        setPendingAbilityId(null);
        setPendingPromotion(null);
      }
    }
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [pendingAbilityId, pendingPromotion]);

  // Global hotkey F to flip board
  useEffect(() => {
    function handleFlipKey(event) {
      if (gameOverModalOpen || gameRow?.status === 'draft') return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        event.target?.isContentEditable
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
  }, [gameOverModalOpen, gameRow?.status]);

  // Analysis for Game Over accuracy & Review Mode
  const analysis = useMemo(() => {
    if (!isGameOver || snapshots.length < 1) {
      return null;
    }
    return analyzeGame(snapshots);
  }, [isGameOver, snapshots]);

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

  // Review keyboard navigation
  useEffect(() => {
    if (!reviewMode) return undefined;
    function handleKeyDown(event) {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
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
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reviewMode, reviewIndex, maxReviewIndex, goToReviewPly]);

  // Only show player's own 4-card deck (never expose opponent's deck)
  const myDeckAbilities = useMemo(() => {
    if (isSpectator || !gameState) return [];
    const deckIds =
      gameState.decks?.[myColor] ??
      (myColor === COLORS.WHITE ? gameRow?.white_deck : gameRow?.black_deck) ??
      [];
    const mapped = deckIds.map((id) => getAbilityById(id)).filter(Boolean);
    return mapped.length > 0 ? mapped : ABILITIES.slice(0, 4);
  }, [isSpectator, gameState, myColor, gameRow?.white_deck, gameRow?.black_deck]);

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
      !gameState ||
      !isMyTurn ||
      isBusy ||
      reviewMode
    ) {
      return [];
    }
    return getAbilityValidTargets(gameState, pendingAbility.id, myColor);
  }, [pendingAbility, gameState, isMyTurn, isBusy, reviewMode, myColor]);

  const legalMoves = useMemo(() => {
    if (
      !selectedSquare ||
      !gameState ||
      !isMyTurn ||
      isBusy ||
      pendingAbilityId ||
      reviewMode
    ) {
      return [];
    }
    return getLegalMoves(gameState, selectedSquare);
  }, [gameState, selectedSquare, isMyTurn, isBusy, pendingAbilityId, reviewMode]);

  function dispatchOnlineAbility(ability, target = null) {
    if (ability.fx?.animation === 'countdown_321') {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
      timersRef.current = [];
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
        performAbility(ability.id, target);
      }, 1000);

      timersRef.current = [t1, t2, t3];
      return;
    }

    performAbility(ability.id, target);
  }

  function attemptOnlineMove(from, to) {
    if (!gameState || !isMyTurn || isBusy || submitting) return;

    const movesFrom = getLegalMoves(gameState, from);
    const matching = movesFrom.find((m) => m.row === to.row && m.col === to.col);
    if (!matching) return;

    const movingPiece = getPieceAt(gameState.board, from.row, from.col);
    const isPromotionRank =
      movingPiece &&
      movingPiece.type === PIECE_TYPES.PAWN &&
      !hasEffect(movingPiece, EFFECT_TYPES.REAL_KING) &&
      ((movingPiece.color === COLORS.WHITE && to.row === 0) ||
        (movingPiece.color === COLORS.BLACK && to.row === 7));

    if (isPromotionRank && settings.askPromotion) {
      setSelectedSquare(null);
      setPendingPromotion({ from, to, color: movingPiece.color });
      return;
    }

    setSelectedSquare(null);
    performMove(from, to);
  }

  function handleSelectPromotion(pieceType) {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    performMove(from, to, { promotionType: pieceType });
  }

  function handleSquareClick(row, col) {
    if (!gameState || !isMyTurn || isBusy || pendingPromotion || reviewMode) {
      return;
    }

    // Active piece-targeting ability (e.g. Допрос)
    if (pendingAbility) {
      const isValid = validTargetSquares.some(
        (sq) => sq.row === row && sq.col === col
      );
      if (isValid) {
        const chosen = pendingAbility;
        setPendingAbilityId(null);
        dispatchOnlineAbility(chosen, { row, col });
        return;
      }
      playIllegalSound();
      return;
    }

    if (selectedSquare) {
      const targetMove = legalMoves.find((m) => m.row === row && m.col === col);
      if (targetMove) {
        attemptOnlineMove(selectedSquare, { row, col });
        return;
      }
      if (selectedSquare.row === row && selectedSquare.col === col) {
        setSelectedSquare(null);
        return;
      }
    }

    const clickedPiece = getPieceAt(gameState.board, row, col);
    if (clickedPiece && clickedPiece.color === myColor) {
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
    if (!isMyTurn || isBusy || pendingPromotion || reviewMode) return;
    attemptOnlineMove(from, to);
  }

  function handleUseAbility(abilityId) {
    if (
      !gameState ||
      !isMyTurn ||
      isBusy ||
      pendingPromotion ||
      reviewMode ||
      submitting ||
      !canUseAbility(gameState, abilityId, myColor)
    ) {
      return;
    }

    const ability = getAbilityById(abilityId);
    if (!ability) return;

    setSelectedSquare(null);
    if (ability.targeting !== ABILITY_TARGETING.INSTANT) {
      setPendingAbilityId((prev) => (prev === abilityId ? null : abilityId));
      return;
    }

    setPendingAbilityId(null);
    dispatchOnlineAbility(ability, null);
  }

  function handleResignClick() {
    if (isSpectator || isGameOver || isBusy) return;
    if (!confirmResign) {
      setConfirmResign(true);
      if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
      resignTimerRef.current = window.setTimeout(() => {
        setConfirmResign(false);
      }, 4000);
      return;
    }
    if (resignTimerRef.current) window.clearTimeout(resignTimerRef.current);
    setConfirmResign(false);
    performResign();
  }

  function handleEnterReview() {
    setGameOverModalOpen(false);
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setReviewMode(true);
    setReviewIndex(snapshots.length > 1 ? 1 : 0);
  }

  // -------------------------------------------------------------------------
  // Loading / Error / Waiting / Draft screens
  // -------------------------------------------------------------------------
  if (loading) {
    return (
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-10">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-8 py-10 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
          <h1 className="font-display text-lg font-extrabold text-[var(--text-main)]">
            Подключение к партии...
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Загружаем доску и профили соперников
          </p>
        </div>
      </section>
    );
  }

  if (error || !gameRow) {
    return (
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-10">
        <div className="flex w-full flex-col items-center gap-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-6 text-center sm:p-8">
          <AlertCircle className="h-10 w-10 text-[#d9534f]" />
          <div>
            <h1 className="font-display text-xl font-extrabold text-[var(--text-main)]">
              {error || 'Партия не найдена'}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Возможно, комната была отменена или ссылка устарела.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Button to="/online" variant="primary" size="md">
              <Globe className="h-4 w-4" />
              <span>В онлайн-лобби</span>
            </Button>
            <Button to="/play" variant="secondary" size="md">
              <Bot className="h-4 w-4" />
              <span>Офлайн-партия</span>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const whiteName = whiteProfile?.username || 'Белые';
  const blackName = blackProfile?.username || 'Чёрные';
  const whiteRating = whiteProfile?.rating ?? 1000;
  const blackRating = blackProfile?.rating ?? 1000;
  const whiteAvatarColor = whiteProfile?.avatarColor || '#3b82f6';
  const blackAvatarColor = blackProfile?.avatarColor || '#64748b';
  const whiteAvatarUrl = whiteProfile?.avatarUrl ?? null;
  const blackAvatarUrl = blackProfile?.avatarUrl ?? null;
  const modeConfig =
    GAME_MODE_CONFIGS[gameRow.energy_mode] ??
    GAME_MODE_CONFIGS[GAME_MODES.TACTICS];

  if (gameRow.status === 'waiting') {
    return (
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-10">
        <div className="flex w-full flex-col items-center gap-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-6 text-center sm:p-8">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
          <h1 className="font-display text-xl font-extrabold text-[var(--text-main)]">
            Ждём соперника...
          </h1>
          {gameRow.room_code && (
            <div className="font-mono rounded-lg border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-5 py-2.5 text-3xl font-extrabold tracking-[0.3em] text-[var(--text-main)]">
              {gameRow.room_code}
            </div>
          )}
          <Button to="/online" variant="secondary" size="md">
            Вернуться в онлайн-лобби
          </Button>
        </div>
      </section>
    );
  }

  if (gameRow.status === 'draft') {
    if (!hydratedDraft || hydratedDraft.pairs.length === 0) {
      return (
        <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-10">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-8 py-10 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
            <h1 className="font-display text-lg font-extrabold text-[var(--text-main)]">
              Подготовка онлайн-драфта...
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Генерируем 4 пары уникальных карт
            </p>
          </div>
        </section>
      );
    }

    return (
      <div className="flex w-full flex-1 flex-col justify-center">
        {isSpectator && (
          <div className="mx-auto mb-3 flex w-full max-w-4xl items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]">
            <Eye className="h-4 w-4 text-[var(--accent)]" />
            <span>Матч уже идёт, только просмотр</span>
          </div>
        )}
        <DraftScreen
          onlineState={hydratedDraft}
          myColor={myColor}
          whiteName={whiteName}
          blackName={blackName}
          modeConfig={modeConfig}
          timeControl={timeControl}
          onOnlinePick={performDraftPick}
          onlineSubmitting={submitting}
          backLabel="В онлайн-лобби"
          onBack={() => navigate('/online')}
        />
      </div>
    );
  }

  if (!gameState) {
    return (
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-10">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-8 py-10 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
          <h1 className="font-display text-lg font-extrabold text-[var(--text-main)]">
            Соперник найден! Расставляем фигуры...
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {whiteName} против {blackName}
          </p>
        </div>
      </section>
    );
  }

  // -------------------------------------------------------------------------
  // Live Match & Post-Game Review workspace
  // -------------------------------------------------------------------------
  const isTimedMatch = timeControl.initialMs !== null;
  const effectiveWinner =
    gameRow.winner && gameRow.winner !== 'draw'
      ? gameRow.winner
      : gameState.winner ?? null;

  const gameOverReason =
    gameRow.finish_reason ||
    (isDraw
      ? 'Пощада в дуэли королей'
      : gameState.lastMove?.realKingCaptured
        ? 'Скрытый король повержен'
        : 'Король повержен');

  const winnerLabel = isDraw
    ? 'Ничья'
    : effectiveWinner === COLORS.WHITE
      ? `Победа: ${whiteName}`
      : effectiveWinner === COLORS.BLACK
        ? `Победа: ${blackName}`
        : 'Партия завершена';

  // Rematch state
  const myRematchRequested =
    myColor === COLORS.WHITE
      ? Boolean(gameRow.rematch_white)
      : myColor === COLORS.BLACK
        ? Boolean(gameRow.rematch_black)
        : false;
  const opponentRematchRequested =
    myColor === COLORS.WHITE
      ? Boolean(gameRow.rematch_black)
      : myColor === COLORS.BLACK
        ? Boolean(gameRow.rematch_white)
        : false;

  const rematchNotice =
    !isSpectator && isGameOver
      ? myRematchRequested && opponentRematchRequested
        ? 'Создаём новую партию со сменой цветов...'
        : opponentRematchRequested
          ? 'Соперник предлагает реванш'
          : myRematchRequested
            ? 'Запрос на реванш отправлен — ждём соперника...'
            : null
      : null;

  const rematchLabel = myRematchRequested
    ? 'Ожидаем соперника...'
    : opponentRematchRequested
      ? 'Принять реванш'
      : 'Реванш';

  const onlineSummary = {
    isRated: Boolean(gameRow.is_rated),
    myColor,
    white: {
      name: whiteName,
      rating: whiteRating,
      delta: gameRow.white_elo_delta ?? 0,
      avatarColor: whiteAvatarColor,
      avatarUrl: whiteAvatarUrl,
    },
    black: {
      name: blackName,
      rating: blackRating,
      delta: gameRow.black_elo_delta ?? 0,
      avatarColor: blackAvatarColor,
      avatarUrl: blackAvatarUrl,
    },
  };

  // Displayed live vs review state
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
      ? liveClocks.whiteTimeMs
      : null;

  const displayedBlackTimeMs = reviewMode
    ? activeSnapshot?.blackTimeMs ?? null
    : isTimedMatch
      ? liveClocks.blackTimeMs
      : null;

  const whiteOnlineStatus =
    myColor === COLORS.WHITE
      ? 'online'
      : myColor === COLORS.BLACK
        ? opponentOnline === true
          ? 'online'
          : opponentOnline === false
            ? 'offline'
            : null
        : null;

  const blackOnlineStatus =
    myColor === COLORS.BLACK
      ? 'online'
      : myColor === COLORS.WHITE
        ? opponentOnline === true
          ? 'online'
          : opponentOnline === false
            ? 'offline'
            : null
        : null;

  const whitePlayerProps = {
    color: COLORS.WHITE,
    label: myColor === COLORS.WHITE ? `${whiteName} (Вы)` : whiteName,
    rating: whiteRating,
    avatarColor: whiteAvatarColor,
    avatarUrl: whiteAvatarUrl,
    onlineStatus: whiteOnlineStatus,
    subtitle: 'Белые',
    isActive: !isGameOver && !reviewMode && displayedTurn === COLORS.WHITE,
    isThinking: !isGameOver && !reviewMode && myColor !== COLORS.WHITE && displayedTurn === COLORS.WHITE,
    isWinner: isFinished && !isDraw && effectiveWinner === COLORS.WHITE,
    energy: displayedEnergy[COLORS.WHITE],
    capturedPieces: displayedCaptured[COLORS.WHITE],
    timeMs: displayedWhiteTimeMs,
    isClockActive:
      !isGameOver &&
      !reviewMode &&
      isTimedMatch &&
      (gameRow.move_count ?? 0) > 0 &&
      displayedTurn === COLORS.WHITE,
    isReviewClock: reviewMode,
  };

  const blackPlayerProps = {
    color: COLORS.BLACK,
    label: myColor === COLORS.BLACK ? `${blackName} (Вы)` : blackName,
    rating: blackRating,
    avatarColor: blackAvatarColor,
    avatarUrl: blackAvatarUrl,
    onlineStatus: blackOnlineStatus,
    subtitle: 'Чёрные',
    isActive: !isGameOver && !reviewMode && displayedTurn === COLORS.BLACK,
    isThinking: !isGameOver && !reviewMode && myColor !== COLORS.BLACK && displayedTurn === COLORS.BLACK,
    isWinner: isFinished && !isDraw && effectiveWinner === COLORS.BLACK,
    energy: displayedEnergy[COLORS.BLACK],
    capturedPieces: displayedCaptured[COLORS.BLACK],
    timeMs: displayedBlackTimeMs,
    isClockActive:
      !isGameOver &&
      !reviewMode &&
      isTimedMatch &&
      (gameRow.move_count ?? 0) > 0 &&
      displayedTurn === COLORS.BLACK,
    isReviewClock: reviewMode,
  };

  const topBarProps = isFlipped ? whitePlayerProps : blackPlayerProps;
  const bottomBarProps = isFlipped ? blackPlayerProps : whitePlayerProps;

  const isPlayerInputLocked =
    !isMyTurn || isBusy || Boolean(pendingPromotion) || reviewMode || submitting;

  const isKingDuelActive =
    !isSpectator && !isGameOver && !reviewMode && Boolean(gameState.isKingDuel);

  return (
    <section
      style={{ containerType: 'inline-size' }}
      className={`flex w-full flex-1 flex-col justify-center ${getShakeClassName(
        shakeLevel
      )}`}
    >
      {/* Online Game Over Modal with Elo deltas & Rematch */}
      {gameOverModalOpen && isGameOver && !reviewMode && (
        <GameOverModal
          status={isDraw ? GAME_STATUS.DRAW : GAME_STATUS.FINISHED}
          winner={effectiveWinner}
          reason={gameOverReason}
          whiteName={whiteName}
          blackName={blackName}
          moveCount={gameState.moveHistory.length}
          accuracy={analysis?.accuracy ?? null}
          onlineSummary={onlineSummary}
          rematchLabel={rematchLabel}
          rematchDisabled={myRematchRequested}
          rematchLoading={rematchBusy}
          rematchNotice={rematchNotice}
          setupNewLabel="В онлайн-лобби"
          onReview={handleEnterReview}
          onRematch={isSpectator ? null : performRequestRematch}
          onSetupNew={() => navigate('/online')}
          onClose={() => setGameOverModalOpen(false)}
        />
      )}

      {/* Mobile bottom-sheet drawer for full 2-column Move Log */}
      {mobileMovesOpen && !reviewMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Журнал ходов партии"
          onClick={() => setMobileMovesOpen(false)}
          className="fixed inset-0 z-50 flex items-end bg-[var(--bg-overlay)] backdrop-blur-xs lg:hidden"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
            }}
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

      {/* Main Board + Sidebar workspace */}
      <div
        className={[
          'mx-auto flex w-full flex-col items-center lg:flex-row lg:items-stretch lg:justify-center lg:gap-4 xl:gap-5',
          reviewMode
            ? 'justify-start gap-2'
            : 'min-h-[calc(100dvh-12px)] justify-between gap-1.5 lg:min-h-0 lg:justify-center',
        ].join(' ')}
      >
        {/* LEFT COLUMN */}
        <div
          className={[
            'flex w-full flex-col lg:min-w-[380px] lg:shrink-0 lg:gap-2',
            reviewMode
              ? 'gap-2 lg:w-[min(calc(100dvh-168px),calc(100cqi-420px))] xl:w-[min(calc(100dvh-168px),calc(100cqi-452px))]'
              : 'min-h-[calc(100dvh-12px)] justify-between gap-1.5 lg:min-h-0 lg:justify-start lg:w-[min(calc(100dvh-168px),calc(100cqi-384px))] xl:w-[min(calc(100dvh-168px),calc(100cqi-416px))]',
          ].join(' ')}
        >
          {/* Mobile compact header strip */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate('/online')}
                aria-label="В онлайн-лобби"
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] active:scale-[0.98]"
              >
                <Home className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Лобби</span>
              </button>

              <span className="truncate font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                {reviewMode ? (
                  <span className="text-[var(--text-main)]">
                    Разбор · {reviewIndex}/{maxReviewIndex}
                  </span>
                ) : (
                  <>
                    <span className="text-[var(--text-main)]">
                      {gameRow.is_rated ? 'Рейтинг' : 'Приват'}
                    </span>
                    {` · ${modeConfig?.name}`}
                    {isTimedMatch && ` · ${timeControl.label}`}
                  </>
                )}
              </span>
            </div>

            <button
              type="button"
              onClick={cycleBoardTheme}
              title={`Тема доски: ${boardTheme.name}`}
              aria-label="Сменить тему доски"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)]"
            >
              <Palette className="h-4 w-4" />
            </button>
          </div>

          {/* Spectator banner */}
          {isSpectator && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)]"
            >
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>Матч уже идёт, только просмотр</span>
              </div>
              {gameRow.room_code && (
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  #{gameRow.room_code}
                </span>
              )}
            </div>
          )}

          {/* Action error notice */}
          {actionError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-[#d9534f]/60 bg-[#d9534f]/10 px-3 py-2 text-xs text-[var(--text-main)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[#d9534f]" />
              <span>{actionError}</span>
            </div>
          )}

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
                    Остались только короли — можно завершить партию ничьей.
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={submitting || isBusy}
                onClick={performMercyDraw}
                className="shrink-0"
              >
                <Handshake className="h-3.5 w-3.5" />
                Пощадить
              </Button>
            </div>
          )}

          {/* Mobile game-over banner (when modal is closed) */}
          {isGameOver && !reviewMode && (
            <div className="flex flex-col gap-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-card)] px-3 py-2.5 lg:hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] text-[var(--text-secondary)]">
                    {gameOverReason}
                  </span>
                  <span className="font-display block truncate text-sm font-bold text-[var(--text-main)]">
                    {winnerLabel}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button variant="primary" size="sm" onClick={handleEnterReview}>
                    <BarChart3 className="h-3.5 w-3.5" />
                    Разбор
                  </Button>
                  {!isSpectator && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={myRematchRequested || rematchBusy}
                      onClick={performRequestRematch}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {opponentRematchRequested ? 'Принять' : 'Реванш'}
                    </Button>
                  )}
                </div>
              </div>
              {rematchNotice && (
                <span className="text-[11px] font-semibold text-[var(--accent)]">
                  {rematchNotice}
                </span>
              )}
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

          {/* Board + Flush Player Panels */}
          <div
            className={[
              'mx-auto flex w-full flex-col gap-1.5 lg:gap-2',
              reviewMode
                ? 'max-w-[min(100%,calc(100dvh-320px))] lg:max-w-none'
                : 'max-w-[min(100%,calc(100dvh-305px))] lg:max-w-none',
            ].join(' ')}
          >
            <div className={reviewMode ? 'lg:pl-[34px]' : ''}>
              <PlayerPanel {...topBarProps} />
            </div>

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
                  lastEvent={reviewMode ? null : liveVfxEvent}
                  trailEvent={
                    reviewMode
                      ? activeSnapshot?.lastEvent ?? null
                      : liveVfxEvent
                  }
                  trailTriggerKey={
                    reviewMode
                      ? `review-${reviewIndex}-${activeSnapshot?.lastEvent?.timestamp ?? 0}`
                      : liveVfxEvent
                        ? `online-live-${liveVfxEvent.timestamp ?? 0}`
                        : null
                  }
                  moveEvaluation={reviewMode ? null : gameState.moveEvaluation}
                  reviewBadge={reviewBadge}
                  reviewArrow={reviewArrow}
                  boardTheme={boardTheme}
                  isFlipped={isFlipped}
                  viewerColor={myColor}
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

            <div className={reviewMode ? 'lg:pl-[34px]' : ''}>
              <PlayerPanel {...bottomBarProps} />
            </div>
          </div>

          {/* Mobile bottom section */}
          <div className="flex flex-col gap-1.5 lg:hidden">
            {reviewMode && analysis ? (
              <GameReviewPanel
                analysis={analysis}
                reviewIndex={reviewIndex}
                maxIndex={maxReviewIndex}
                blackName={blackName}
                isFlipped={isFlipped}
                onFlipBoard={() => setIsFlipped((prev) => !prev)}
                onSelectPly={goToReviewPly}
                onFirst={() => goToReviewPly(0)}
                onPrev={() => goToReviewPly(reviewIndex - 1)}
                onNext={() => goToReviewPly(reviewIndex + 1)}
                onLast={() => goToReviewPly(maxReviewIndex)}
                onRematch={
                  isSpectator ? () => navigate('/online') : performRequestRematch
                }
                onExit={() => setReviewMode(false)}
              />
            ) : (
              <>
                {!isSpectator && (
                  <AbilityPanel
                    gameState={gameState}
                    abilities={myDeckAbilities}
                    ownerColor={myColor}
                    pendingAbilityId={pendingAbilityId}
                    disabled={isPlayerInputLocked}
                    layout="mobile"
                    onUseAbility={handleUseAbility}
                  />
                )}

                <div
                  style={{
                    paddingBottom:
                      'max(0.25rem, env(safe-area-inset-bottom, 0px))',
                  }}
                  className="grid grid-cols-4 gap-1.5 pt-0.5"
                >
                  {!isSpectator ? (
                    <button
                      type="button"
                      disabled={isGameOver || isBusy}
                      onClick={handleResignClick}
                      className={[
                        'flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border px-1 text-[10px] font-semibold active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
                        confirmResign
                          ? 'border-[#d9534f] bg-[#c43c35] text-white'
                          : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)]',
                      ].join(' ')}
                    >
                      <Flag className="h-4 w-4" />
                      <span className="leading-none">
                        {confirmResign ? 'Точно?' : 'Сдаться'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('/online')}
                      className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1 text-[10px] font-semibold text-[var(--text-main)]"
                    >
                      <Globe className="h-4 w-4 text-[var(--accent)]" />
                      <span className="leading-none">Лобби</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsFlipped((prev) => !prev)}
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
                    onClick={() => toggleSound()}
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
                      Ходы
                      {gameState.moveHistory.length > 0
                        ? ` (${gameState.moveHistory.length})`
                        : ''}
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
              blackName={blackName}
              isFlipped={isFlipped}
              onFlipBoard={() => setIsFlipped((prev) => !prev)}
              onSelectPly={goToReviewPly}
              onFirst={() => goToReviewPly(0)}
              onPrev={() => goToReviewPly(reviewIndex - 1)}
              onNext={() => goToReviewPly(reviewIndex + 1)}
              onLast={() => goToReviewPly(maxReviewIndex)}
              onRematch={
                isSpectator ? () => navigate('/online') : performRequestRematch
              }
              onExit={() => setReviewMode(false)}
            />
          ) : (
            <div className="flex h-full flex-col overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)]">
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-main)]">
                      {gameRow.is_rated ? (
                        <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                      )}
                      {gameRow.is_rated ? 'Онлайн · Рейтинг' : 'Приватный матч'}
                    </span>
                    <span className="rounded border border-[var(--border-main)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-main)]">
                      {modeConfig?.name}
                    </span>
                    {gameRow.deck_mode === DECK_MODES.DRAFT && (
                      <span className="rounded border border-[var(--accent)]/60 bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--accent)]">
                        Драфт
                      </span>
                    )}
                    {isTimedMatch && (
                      <span className="rounded border border-[var(--border-main)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                        {timeControl.label}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                    {isGameOver
                      ? `${winnerLabel} · ${gameOverReason}`
                      : isSpectator
                        ? `Ход: ${gameState.turn === COLORS.WHITE ? whiteName : blackName}`
                        : isMyTurn
                          ? 'Ваш ход'
                          : 'Ход соперника...'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/online')}
                  title="В онлайн-лобби"
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
                >
                  <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Лобби</span>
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
                        {winnerLabel}
                      </span>
                    </div>
                  </div>
                  {rematchNotice && (
                    <span className="text-xs font-semibold text-[var(--accent)]">
                      {rematchNotice}
                    </span>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="primary" size="sm" onClick={handleEnterReview}>
                      <BarChart3 className="h-3.5 w-3.5" />
                      Разбор
                    </Button>
                    {!isSpectator && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={myRematchRequested || rematchBusy}
                        onClick={performRequestRematch}
                      >
                        {rematchBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        {rematchLabel}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Move log */}
              <EventLog entries={gameState.moveHistory} variant="embedded" />

              {/* Only player's own 4-card deck (hidden for spectators) */}
              {!isSpectator ? (
                <AbilityPanel
                  gameState={gameState}
                  abilities={myDeckAbilities}
                  ownerColor={myColor}
                  pendingAbilityId={pendingAbilityId}
                  disabled={isPlayerInputLocked}
                  layout="desktop"
                  onUseAbility={handleUseAbility}
                />
              ) : (
                <div className="flex items-center gap-2.5 border-t border-[var(--border-main)] bg-[var(--bg-sidebar)]/60 px-4 py-4 text-xs text-[var(--text-secondary)]">
                  <Eye className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>
                    Колоды игроков скрыты в режиме просмотра, чтобы сохранить интригу матча.
                  </span>
                </div>
              )}

              {/* Bottom controls */}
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

                <div className="grid grid-cols-4 gap-1.5">
                  {!isSpectator ? (
                    <button
                      type="button"
                      disabled={isGameOver || isBusy}
                      onClick={handleResignClick}
                      title="Сдаться в текущей партии"
                      className={[
                        'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-2 text-[10px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40',
                        confirmResign
                          ? 'border-[#d9534f] bg-[#c43c35] text-white'
                          : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:border-[#d9534f] hover:text-[var(--text-cost-missing)]',
                      ].join(' ')}
                    >
                      <Flag className="h-4 w-4" />
                      <span className="leading-none">
                        {confirmResign ? 'Точно сдаться?' : 'Сдаться'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('/online')}
                      className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-2 text-[10px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)]"
                    >
                      <Globe className="h-4 w-4 text-[var(--accent)]" />
                      <span className="leading-none">Лобби</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsFlipped((prev) => !prev)}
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
                    onClick={() => toggleSound()}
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
    </section>
  );
}
