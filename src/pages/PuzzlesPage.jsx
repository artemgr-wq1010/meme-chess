import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Crosshair,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ABILITY_TARGETING,
  COLORS,
  EFFECT_TYPES,
  GAME_STATUS,
  PUZZLES,
  PUZZLE_DIFFICULTIES,
  PUZZLE_DIFFICULTY_META,
  applyMove,
  buildPuzzlePreview,
  buildPuzzleState,
  canUseAbility,
  executeAbility,
  getAbilityById,
  getAbilityValidTargets,
  getLegalMoves,
  getPieceAt,
  getPuzzleById,
  hasEffect,
  playBrilliantSound,
  playCountdownTickSound,
  playIllegalSound,
  playSoundForEvent,
  playVictorySound,
  squareToCoords,
  toggleSound,
} from '../engine/index.js';
import { useBoardTheme } from '../utils/boardThemes.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import { useSettings } from '../utils/useSettings.js';
import {
  loadPuzzleProgress,
  savePuzzleSolved,
  subscribePuzzleProgress,
} from '../utils/puzzleProgress.js';
import {
  getShakeClassName,
  getShakeDurationMs,
  getShakeLevel,
  isScreenShakeEnabled,
  shouldUseFullVfx,
} from '../utils/vfxSettings.js';
import {
  AbilityPanel,
  Button,
  CardPreviewBoard,
  ChessBoard,
} from '../components/index.js';

const DIFFICULTY_FILTERS = [
  { value: 'all', label: 'Все', color: null },
  {
    value: PUZZLE_DIFFICULTIES.EASY,
    label: PUZZLE_DIFFICULTY_META.easy.filterLabel,
    color: PUZZLE_DIFFICULTY_META.easy.color,
  },
  {
    value: PUZZLE_DIFFICULTIES.MEDIUM,
    label: PUZZLE_DIFFICULTY_META.medium.filterLabel,
    color: PUZZLE_DIFFICULTY_META.medium.color,
  },
  {
    value: PUZZLE_DIFFICULTIES.HARD,
    label: PUZZLE_DIFFICULTY_META.hard.filterLabel,
    color: PUZZLE_DIFFICULTY_META.hard.color,
  },
];

function DifficultyBadge({ difficulty }) {
  const meta =
    PUZZLE_DIFFICULTY_META[difficulty] ?? PUZZLE_DIFFICULTY_META.easy;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-main)]">
      <span
        aria-hidden="true"
        style={{ backgroundColor: meta.color }}
        className="h-1.5 w-1.5 rounded-full"
      />
      <span>{meta.label}</span>
    </span>
  );
}

function PuzzleListView({ progress, onSelectPuzzle }) {
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [onlyUnsolved, setOnlyUnsolved] = useState(false);

  const solvedCount = useMemo(
    () => PUZZLES.filter((p) => progress[p.id]?.solved).length,
    [progress]
  );

  const cleanSolvedCount = useMemo(
    () =>
      PUZZLES.filter(
        (p) => progress[p.id]?.solved && progress[p.id]?.usedHint === false
      ).length,
    [progress]
  );

  const progressPct =
    PUZZLES.length > 0 ? Math.round((solvedCount / PUZZLES.length) * 100) : 0;

  const filteredPuzzles = useMemo(() => {
    return PUZZLES.filter((puzzle) => {
      if (difficultyFilter !== 'all' && puzzle.difficulty !== difficultyFilter) {
        return false;
      }
      if (onlyUnsolved && progress[puzzle.id]?.solved) {
        return false;
      }
      return true;
    });
  }, [difficultyFilter, onlyUnsolved, progress]);

  const puzzlePreviews = useMemo(
    () =>
      new Map(PUZZLES.map((puzzle) => [puzzle.id, buildPuzzlePreview(puzzle)])),
    []
  );

  return (
    <section className="flex w-full flex-col gap-5 py-2 sm:py-3">
      {/* Header + Progress Bar */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-main)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-3xl">
            Задачи
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
            Нестандартные тактические комбинации с картами способностей за 1–3 хода.
          </p>
        </div>

        {/* Compact progress widget */}
        <div className="flex w-full flex-col gap-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-4 py-3 sm:w-auto sm:min-w-[260px]">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-xs font-bold text-[var(--text-main)]">
              Решено {solvedCount} из {PUZZLES.length}
            </span>
            <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
              {progressPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Прогресс решения задач"
            aria-valuemin={0}
            aria-valuemax={PUZZLES.length}
            aria-valuenow={solvedCount}
            className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-sidebar)]"
          >
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
            />
          </div>
          {cleanSolvedCount > 0 && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-secondary)]">
              <Sparkles className="h-3 w-3 text-[var(--accent)]" />
              Без подсказок: {cleanSolvedCount}
            </span>
          )}
        </div>
      </div>

      {/* Filters + Unsolved toggle */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Фильтр сложности задач"
          className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 [touch-action:pan-x_pan-y] sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {DIFFICULTY_FILTERS.map((filter) => {
            const isSelected = difficultyFilter === filter.value;
            const count =
              filter.value === 'all'
                ? PUZZLES.length
                : PUZZLES.filter((p) => p.difficulty === filter.value).length;

            return (
              <button
                key={filter.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setDifficultyFilter(filter.value)}
                className={[
                  'font-display inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-2 text-xs font-bold transition-colors sm:min-h-0 sm:gap-2 sm:px-3.5',
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-main)]',
                ].join(' ')}
              >
                {filter.color && (
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--accent-text)'
                        : filter.color,
                    }}
                    className="h-2 w-2 rounded-full"
                  />
                )}
                <span>{filter.label}</span>
                <span className={isSelected ? 'text-[var(--accent-text)]/75' : 'text-[var(--text-muted)]'}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={onlyUnsolved}
          onClick={() => setOnlyUnsolved((prev) => !prev)}
          className={[
            'inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors',
            onlyUnsolved
              ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-main)]'
              : 'border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]',
          ].join(' ')}
        >
          <span
            aria-hidden="true"
            className={[
              'flex h-4 w-7 items-center rounded-full p-0.5 transition-colors',
              onlyUnsolved ? 'bg-[var(--accent)]' : 'bg-[var(--bg-sidebar)]',
            ].join(' ')}
          >
            <span
              className={[
                'h-3 w-3 rounded-full transition-transform',
                onlyUnsolved
                  ? 'translate-x-3 bg-[#1c1a17]'
                  : 'translate-x-0 bg-[#c2beb7]',
              ].join(' ')}
            />
          </span>
          <span>Только нерешённые</span>
        </button>
      </div>

      {/* Puzzle Grid */}
      {filteredPuzzles.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--border-main)] bg-[var(--bg-card)] px-6 py-12 text-center">
          <p className="font-display text-sm font-bold text-[var(--text-main)]">
            Подходящих задач нет
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Сбросьте фильтр или переключите тумблер, чтобы увидеть решённые задачи.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {filteredPuzzles.map((puzzle) => {
            const diffMeta =
              PUZZLE_DIFFICULTY_META[puzzle.difficulty] ??
              PUZZLE_DIFFICULTY_META.easy;
            const entry = progress[puzzle.id];
            const isSolved = Boolean(entry?.solved);
            const solvedClean = isSolved && entry?.usedHint === false;
            const preview = puzzlePreviews.get(puzzle.id);

            return (
              <button
                key={puzzle.id}
                type="button"
                onClick={() => onSelectPuzzle(puzzle.id)}
                className="tactical-card-ready group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {/* 3px top accent bar */}
                <span
                  aria-hidden="true"
                  style={{
                    backgroundColor: isSolved ? '#22c55e' : diffMeta.color,
                  }}
                  className="absolute inset-x-0 top-0 z-20 h-[3px]"
                />

                {/* 8x8 square mini-board preview */}
                <div className="relative p-3 pb-0">
                  <CardPreviewBoard
                    preview={preview}
                    aspectClass="aspect-square"
                    fadeBottom={false}
                    interactiveHover
                  />

                  <span className="font-mono absolute top-4.5 left-4.5 z-20 rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)]/95 px-2 py-0.5 text-[11px] font-bold text-[var(--text-main)]">
                    #{String(puzzle.number).padStart(2, '0')}
                  </span>

                  {isSolved && (
                    <span
                      title={
                        solvedClean
                          ? 'Решено без подсказок'
                          : 'Решено с подсказкой'
                      }
                      className="absolute top-4.5 right-4.5 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-[#262421] bg-[#22c55e] text-[#052e16]"
                    >
                      {solvedClean ? (
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={2.4} />
                      ) : (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                      )}
                    </span>
                  )}
                </div>

                {/* Card content */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <DifficultyBadge difficulty={puzzle.difficulty} />
                      <span className="truncate font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                        {puzzle.tag}
                      </span>
                    </div>

                    <h2 className="font-display mt-2 truncate text-base font-bold tracking-tight text-[var(--text-main)]">
                      {puzzle.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {puzzle.goalText}
                    </p>
                  </div>

                  {/* Status footer */}
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-main)] pt-2.5 text-[11px]">
                    {solvedClean ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#16a34a]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#16a34a]" />
                        Решено · без подсказок
                      </span>
                    ) : isSolved ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                        <Check className="h-3.5 w-3.5 text-[#16a34a]" />
                        Решено с подсказкой
                      </span>
                    ) : (
                      <span className="font-mono text-[var(--text-muted)]">
                        Ходов: {puzzle.steps.length}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function PuzzleSolverView({ puzzle, onBack, onSolved, onNextPuzzle, hasNext }) {
  const { theme: boardTheme } = useBoardTheme();
  const { settings } = useSettings();
  const soundOn = settings.soundEnabled;

  const [gameState, setGameState] = useState(() => buildPuzzleState(puzzle));
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [pendingAbilityId, setPendingAbilityId] = useState(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [shakeLevel, setShakeLevel] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [countdownTitle, setCountdownTitle] = useState('');

  // Solver feedback & hint state
  const [solverStatus, setSolverStatus] = useState('playing'); // 'playing' | 'wrong' | 'replying' | 'solved'
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [hintLevel, setHintLevel] = useState(0); // 0 = none, 1 = text, 2 = text + highlight
  const [usedHint, setUsedHint] = useState(false);

  const timersRef = useRef([]);
  const shakeTimerRef = useRef(null);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (shakeTimerRef.current) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
  }, []);

  const resetPuzzle = useCallback(() => {
    clearAllTimers();
    setGameState(buildPuzzleState(puzzle));
    setStepIndex(0);
    setSelectedSquare(null);
    setPendingAbilityId(null);
    setShakeLevel(null);
    setCountdown(null);
    setCountdownTitle('');
    setSolverStatus('playing');
    setFeedbackMessage('');
    setHintLevel(0);
    setUsedHint(false);
  }, [puzzle, clearAllTimers]);

  // Reset solver whenever switching to a different puzzle
  useEffect(() => {
    resetPuzzle();
    return () => clearAllTimers();
  }, [puzzle.id, resetPuzzle, clearAllTimers]);

  const triggerShake = useCallback((eventOrLevel = 'medium') => {
    const level =
      typeof eventOrLevel === 'string'
        ? shouldUseFullVfx() && isScreenShakeEnabled()
          ? eventOrLevel
          : null
        : getShakeLevel(eventOrLevel);
    if (!level) return;

    if (shakeTimerRef.current) {
      window.clearTimeout(shakeTimerRef.current);
    }
    setShakeLevel(null);
    window.requestAnimationFrame(() => {
      setShakeLevel(level);
      shakeTimerRef.current = window.setTimeout(() => {
        setShakeLevel(null);
      }, getShakeDurationMs(level));
    });
  }, []);

  const isLocked =
    solverStatus === 'wrong' ||
    solverStatus === 'replying' ||
    solverStatus === 'solved' ||
    countdown !== null;

  const puzzleAbilities = useMemo(
    () => (puzzle.whiteDeck ?? []).map((id) => getAbilityById(id)).filter(Boolean),
    [puzzle.whiteDeck]
  );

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
    if (!pendingAbility || isLocked) {
      return [];
    }
    return getAbilityValidTargets(gameState, pendingAbility.id, gameState.turn);
  }, [pendingAbility, isLocked, gameState]);

  const legalMoves = useMemo(() => {
    if (!selectedSquare || isLocked || pendingAbilityId) {
      return [];
    }
    return getLegalMoves(gameState, selectedSquare);
  }, [selectedSquare, isLocked, pendingAbilityId, gameState]);

  // Level-2 hint highlight (ability card OR target square)
  const highlightedAbilityId =
    hintLevel >= 2 &&
    solverStatus === 'playing' &&
    puzzle.hintTarget?.type === 'ability'
      ? puzzle.hintTarget.abilityId
      : null;

  const hintSquare = useMemo(() => {
    if (
      hintLevel < 2 ||
      solverStatus !== 'playing' ||
      puzzle.hintTarget?.type !== 'square' ||
      !puzzle.hintTarget.square
    ) {
      return null;
    }
    return squareToCoords(puzzle.hintTarget.square);
  }, [hintLevel, solverStatus, puzzle.hintTarget]);

  // Escape cancels piece targeting; KeyF flips board
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (event.key === 'Escape' && pendingAbilityId) {
        event.preventDefault();
        setPendingAbilityId(null);
      } else if (event.code === 'KeyF') {
        event.preventDefault();
        setIsFlipped((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingAbilityId]);

  function resolveBadgeCoords(action, stateAfter) {
    if (action.to) return action.to;
    if (action.target) return action.target;
    if (stateAfter.lastEvent?.to) return stateAfter.lastEvent.to;
    if (stateAfter.lastMove?.to) return stateAfter.lastMove.to;
    return { row: 0, col: 0 };
  }

  function evaluatePlayerAction(action, prevState, nextState) {
    const currentStep = puzzle.steps?.[stepIndex] ?? null;
    const isWin = Boolean(puzzle.winCondition?.(nextState, action));
    const isAccepted = currentStep
      ? Boolean(currentStep.accept(action, nextState, prevState))
      : isWin;

    const badgePos = resolveBadgeCoords(action, nextState);

    if (nextState.lastEvent) {
      triggerShake(nextState.lastEvent);
    }

    // 1. Wrong move or card -> show ?? + illegal sound, roll back after ~700ms
    if (!isAccepted && !isWin) {
      const trapMsg = currentStep?.trapFeedback?.(action) ?? null;
      playIllegalSound();

      setGameState({
        ...nextState,
        moveEvaluation: {
          symbol: '??',
          tone: 'blunder',
          row: badgePos.row,
          col: badgePos.col,
        },
      });
      setSolverStatus('wrong');
      setFeedbackMessage(trapMsg || 'Не то — попробуй ещё раз');

      const rollbackTimer = window.setTimeout(() => {
        setGameState(prevState);
        setSolverStatus('playing');
        setSelectedSquare(null);
        setPendingAbilityId(null);
      }, 700);
      timersRef.current.push(rollbackTimer);
      return;
    }

    // 2. Puzzle solved!
    if (isWin) {
      playBrilliantSound();
      const winTimer = window.setTimeout(() => {
        playVictorySound();
      }, 160);
      timersRef.current.push(winTimer);

      setGameState({
        ...nextState,
        status: GAME_STATUS.FINISHED,
        winner: COLORS.WHITE,
        moveEvaluation: {
          symbol: '!!',
          tone: 'brilliant',
          row: badgePos.row,
          col: badgePos.col,
        },
      });
      setSolverStatus('solved');
      setFeedbackMessage(puzzle.explanation);
      onSolved?.(puzzle.id, usedHint);
      return;
    }

    // 3. Correct intermediate step -> show blue "!", then execute scripted opponent reply after ~450ms
    playSoundForEvent(nextState.lastEvent, GAME_STATUS.PLAYING);

    const intermediateState = {
      ...nextState,
      moveEvaluation: {
        symbol: '!',
        tone: 'great',
        row: badgePos.row,
        col: badgePos.col,
      },
    };
    setGameState(intermediateState);
    setStepIndex((prev) => prev + 1);
    setSolverStatus('replying');
    setFeedbackMessage('Точный ход! Соперник отвечает...');

    const reply = currentStep?.reply ?? null;
    const replyTimer = window.setTimeout(() => {
      if (reply) {
        let afterReply = intermediateState;
        if (reply.abilityId) {
          const targetCoords = reply.target
            ? typeof reply.target === 'string'
              ? squareToCoords(reply.target)
              : reply.target
            : null;
          afterReply = executeAbility(
            intermediateState,
            reply.abilityId,
            targetCoords
          );
        } else if (reply.from && reply.to) {
          const fromCoords =
            typeof reply.from === 'string'
              ? squareToCoords(reply.from)
              : reply.from;
          const toCoords =
            typeof reply.to === 'string'
              ? squareToCoords(reply.to)
              : reply.to;
          afterReply = applyMove(intermediateState, fromCoords, toCoords, {
            rng: () => 1,
          });
        }

        if (afterReply !== intermediateState) {
          if (puzzle.winCondition?.(afterReply, { type: 'reply', reply })) {
            if (afterReply.lastEvent?.fx?.shake) {
              triggerShake();
            }
            playBrilliantSound();
            const winTimer = window.setTimeout(() => {
              playVictorySound();
            }, 160);
            timersRef.current.push(winTimer);

            const replyBadgePos = reply.to
              ? typeof reply.to === 'string'
                ? squareToCoords(reply.to)
                : reply.to
              : afterReply.lastEvent?.to ??
                afterReply.lastMove?.to ?? { row: 0, col: 0 };

            setGameState({
              ...afterReply,
              status: GAME_STATUS.FINISHED,
              winner: COLORS.WHITE,
              moveEvaluation: {
                symbol: '!!',
                tone: 'brilliant',
                row: replyBadgePos.row,
                col: replyBadgePos.col,
              },
            });
            setSolverStatus('solved');
            setFeedbackMessage(puzzle.explanation);
            onSolved?.(puzzle.id, usedHint);
            return;
          }

          playSoundForEvent(afterReply.lastEvent, GAME_STATUS.PLAYING);
          if (afterReply.lastEvent) {
            triggerShake(afterReply.lastEvent);
          }
          setGameState(afterReply);
        }
      }
      setSolverStatus('playing');
      setFeedbackMessage('');
    }, 450);
    timersRef.current.push(replyTimer);
  }

  function performPlayerMove(from, to) {
    if (isLocked) return;
    const prevState = gameState;
    const nextState = applyMove(prevState, from, to, { rng: () => 1 });
    if (nextState === prevState) {
      return;
    }
    setSelectedSquare(null);
    evaluatePlayerAction({ type: 'move', from, to }, prevState, nextState);
  }

  function performPlayerAbility(ability, target = null) {
    if (isLocked) return;
    const prevState = gameState;

    if (ability.fx?.animation === 'countdown_321') {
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
        const nextState = executeAbility(prevState, ability.id, target);
        if (nextState !== prevState) {
          evaluatePlayerAction(
            { type: 'ability', abilityId: ability.id, target },
            prevState,
            nextState
          );
        }
      }, 1000);
      timersRef.current.push(t1, t2, t3);
      return;
    }

    const nextState = executeAbility(prevState, ability.id, target);
    if (nextState === prevState) {
      playIllegalSound();
      return;
    }
    evaluatePlayerAction(
      { type: 'ability', abilityId: ability.id, target },
      prevState,
      nextState
    );
  }

  function handleSquareClick(row, col) {
    if (isLocked) return;

    if (pendingAbilityId) {
      const ability = getAbilityById(pendingAbilityId);
      if (!ability || !canUseAbility(gameState, ability.id)) {
        setPendingAbilityId(null);
        return;
      }
      if (ability.targeting === ABILITY_TARGETING.PIECE) {
        const isValid = validTargetSquares.some(
          (sq) => sq.row === row && sq.col === col
        );
        if (!isValid) {
          playIllegalSound();
          return;
        }
      }
      setPendingAbilityId(null);
      performPlayerAbility(ability, { row, col });
      return;
    }

    if (selectedSquare) {
      const isTargetLegal = legalMoves.some(
        (m) => m.row === row && m.col === col
      );
      if (isTargetLegal) {
        performPlayerMove(selectedSquare, { row, col });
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

  function handleUseAbility(abilityId) {
    if (isLocked || !canUseAbility(gameState, abilityId)) {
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
    performPlayerAbility(ability, null);
  }

  function handleHintClick() {
    if (solverStatus === 'solved') return;
    setUsedHint(true);
    setHintLevel((prev) => Math.min(2, prev + 1));
  }

  const clearDrawingsKey = `${puzzle.id}-${gameState.moveHistory.length}-${gameState.lastEvent?.timestamp ?? 0}-${solverStatus}`;

  return (
    <section
      style={{ containerType: 'inline-size' }}
      className={`flex w-full flex-1 flex-col justify-start pb-[max(1rem,env(safe-area-inset-bottom,0px))] lg:justify-center lg:pb-0 ${getShakeClassName(
        shakeLevel
      )}`}
    >
      <div className="mx-auto flex w-full flex-col items-center justify-start gap-2.5 lg:flex-row lg:items-stretch lg:justify-center lg:gap-4 xl:gap-5">
        {/* LEFT COLUMN: Large Square Board (height-constrained on mobile so goal, cards & controls fit) */}
        <div className="flex w-full flex-col gap-1.5 lg:w-[min(calc(100dvh-110px),calc(100cqi-384px))] lg:min-w-[380px] lg:shrink-0 lg:gap-2 xl:w-[min(calc(100dvh-110px),calc(100cqi-416px))]">
          {/* Mobile top header strip */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>К списку</span>
            </button>

            <div className="flex min-w-0 items-center gap-1.5">
              <span className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                #{String(puzzle.number).padStart(2, '0')}
              </span>
              <span className="font-display truncate text-xs font-bold text-[var(--text-main)]">
                {puzzle.title}
              </span>
              <DifficultyBadge difficulty={puzzle.difficulty} />
            </div>
          </div>

          {/* Mobile compact Goal strip right above board */}
          <div className="flex items-center gap-2 rounded-md border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1.5 lg:hidden">
            <Target className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            <p className="truncate text-xs font-semibold text-[var(--text-main)]">
              {puzzle.goalText}
            </p>
          </div>

          {/* Targeting mode prompt banner */}
          {pendingAbility && solverStatus === 'playing' && (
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
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingAbilityId(null)}
                className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Отмена</span>
              </button>
            </div>
          )}

          {/* Chess Board (natural scroll flow on mobile; fixed viewport fit on lg+) */}
          <div className="mx-auto w-full max-w-[440px] lg:max-w-none">
            <ChessBoard
              board={gameState.board}
              cells={gameState.cells}
              turn={gameState.turn}
              selectedSquare={selectedSquare}
              legalMoves={legalMoves}
              lastMove={gameState.lastMove}
              lastEvent={gameState.lastEvent}
              trailEvent={gameState.lastEvent}
              trailTriggerKey={`pz-${puzzle.id}-${gameState.lastEvent?.timestamp ?? 0}`}
              moveEvaluation={gameState.moveEvaluation}
              boardTheme={boardTheme}
              isFlipped={isFlipped}
              isBotMatch={true}
              reviewMode={false}
              clearDrawingsKey={clearDrawingsKey}
              countdown={countdown}
              countdownTitle={countdownTitle}
              targetingMode={Boolean(pendingAbilityId)}
              validTargetSquares={validTargetSquares}
              targetingAccentColor={targetingAccentColor}
              hintSquare={hintSquare}
              disabled={isLocked}
              onSquareClick={handleSquareClick}
              onPieceDrop={performPlayerMove}
            />
          </div>
        </div>

        {/* RIGHT PANEL (flows naturally on mobile without nested scroll trap; fixed card on lg+) */}
        <aside className="flex w-full max-w-[440px] flex-col lg:max-h-[calc(100dvh-32px)] lg:w-[364px] lg:max-w-none lg:shrink-0 xl:w-[396px]">
          <div className="flex flex-col overflow-x-clip rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] lg:h-full lg:overflow-hidden">
            {/* Desktop Header */}
            <div className="hidden shrink-0 flex-col gap-2.5 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3.5 lg:flex">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>К списку</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                    #{String(puzzle.number).padStart(2, '0')}
                  </span>
                  <DifficultyBadge difficulty={puzzle.difficulty} />
                </div>
              </div>

              <div>
                <h1 className="font-display text-lg font-extrabold tracking-tight text-[var(--text-main)]">
                  {puzzle.title}
                </h1>
                <span className="mt-1 inline-block font-mono text-[11px] text-[var(--accent)]">
                  {puzzle.tag}
                </span>
              </div>
            </div>

            {/* Goal + Feedback + Hint */}
            <div className="flex flex-1 flex-col gap-2.5 p-3 lg:gap-3 lg:overflow-y-auto lg:p-4">
              {/* Goal card (desktop) */}
              <div className="hidden rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-3.5 lg:block">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                  <Target className="h-3.5 w-3.5" />
                  <span>Цель</span>
                </div>
                <p className="font-display mt-1 text-sm font-bold leading-snug text-[var(--text-main)]">
                  {puzzle.goalText}
                </p>
              </div>

              {/* Dynamic Status / Feedback Banner */}
              {solverStatus === 'solved' ? (
                <div className="relative flex flex-col gap-3 overflow-hidden rounded-md bg-[var(--bg-card-hover)] p-3.5 pl-4">
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[3px] bg-[#22c55e]"
                  />
                  <div className="flex items-center gap-2 text-[#22c55e]">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                    <span className="font-display text-base font-bold text-[var(--text-main)]">
                      Задача решена
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-main)]/90">
                    {puzzle.explanation}
                  </p>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={hasNext ? onNextPuzzle : onBack}
                    className="w-full"
                  >
                    <span>{hasNext ? 'Следующая задача' : 'К списку задач'}</span>
                  </Button>
                </div>
              ) : solverStatus === 'wrong' ? (
                <div
                  role="alert"
                  className="relative flex items-start gap-2.5 overflow-hidden rounded-md bg-[var(--bg-card-hover)] p-3.5 pl-4"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[3px] bg-[#d9534f]"
                  />
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-cost-missing)]" />
                  <p className="text-xs font-medium leading-relaxed text-[var(--text-main)]">
                    {feedbackMessage || 'Не то — попробуй ещё раз'}
                  </p>
                </div>
              ) : solverStatus === 'replying' ? (
                <div className="relative flex items-center gap-2 overflow-hidden rounded-md bg-[var(--bg-card-hover)] p-3 pl-4 text-xs font-medium text-[var(--text-main)]">
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[3px] bg-[#4a90d9]"
                  />
                  <Sparkles className="h-4 w-4 shrink-0 text-[#4a90d9]" />
                  <span>{feedbackMessage}</span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3.5 py-2.5">
                  <span className="font-display text-xs font-bold text-[var(--text-main)]">
                    Ваш ход (Белые)
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Шаг {Math.min(stepIndex + 1, puzzle.steps.length)} из{' '}
                    {puzzle.steps.length}
                  </span>
                </div>
              )}

              {/* Hint banner */}
              {hintLevel >= 1 && solverStatus !== 'solved' && (
                <div className="relative overflow-hidden rounded-md bg-[var(--bg-card-hover)] p-3 pl-4">
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[3px] bg-[var(--accent)]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Подсказка {hintLevel === 2 ? '· цель подсвечена' : ''}
                    </span>
                    {hintLevel === 1 && puzzle.hintTarget && (
                      <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                        Нажмите ещё раз для подсветки
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-main)]">
                    {puzzle.hint}
                  </p>
                </div>
              )}
            </div>

            {/* Available cards for this puzzle + Energy bar */}
            {puzzleAbilities.length > 0 ? (
              <div className="border-t border-[var(--border-main)]">
                <div className="p-2.5 lg:hidden">
                  <AbilityPanel
                    gameState={gameState}
                    abilities={puzzleAbilities}
                    pendingAbilityId={pendingAbilityId}
                    highlightedAbilityId={highlightedAbilityId}
                    disabled={isLocked}
                    layout="mobile"
                    onUseAbility={handleUseAbility}
                  />
                </div>
                <div className="hidden lg:block">
                  <AbilityPanel
                    gameState={gameState}
                    abilities={puzzleAbilities}
                    pendingAbilityId={pendingAbilityId}
                    highlightedAbilityId={highlightedAbilityId}
                    disabled={isLocked}
                    layout="desktop"
                    onUseAbility={handleUseAbility}
                  />
                </div>
              </div>
            ) : (
              <div className="border-t border-[var(--border-main)] px-4 py-2.5 text-center font-mono text-[11px] text-[var(--text-secondary)] lg:py-3">
                В этой задаче карты не требуются — играйте фигурами
              </div>
            )}

            {/* Bottom Controls */}
            <div
              style={{
                paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
              }}
              className="shrink-0 border-t border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3 pt-2.5 lg:p-3"
            >
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  disabled={solverStatus === 'solved' || hintLevel >= 2}
                  onClick={handleHintClick}
                  title={
                    hintLevel === 0
                      ? 'Показать текстовую подсказку'
                      : 'Подсветить нужную карту или клетку'
                  }
                  className={[
                    'flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-2 text-[10px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40 lg:min-h-0',
                    hintLevel > 0
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--accent)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]',
                  ].join(' ')}
                >
                  <Lightbulb className="h-4 w-4" />
                  <span className="leading-none">
                    {hintLevel === 1 ? 'Показать' : 'Подсказка'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={resetPuzzle}
                  title="Сбросить задачу к началу"
                  className="flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-2 text-[10px] font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] lg:min-h-0"
                >
                  <RotateCcw className="h-4 w-4 text-[var(--accent)]" />
                  <span className="leading-none">Сбросить</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsFlipped((prev) => !prev)}
                  aria-pressed={isFlipped}
                  title="Перевернуть доску (F)"
                  className={[
                    'flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-2 text-[10px] font-semibold transition-colors lg:min-h-0',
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
                  className="flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-2 text-[10px] font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] lg:min-h-0"
                >
                  {soundOn ? (
                    <Volume2 className="h-4 w-4 text-[var(--accent)]" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                  <span className="leading-none">Звук</span>
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

export function PuzzlesPage() {
  const { puzzleId } = useParams();
  const navigate = useNavigate();
  const [progress, setProgress] = useState(() => loadPuzzleProgress());

  useEffect(() => {
    return subscribePuzzleProgress((next) => {
      setProgress(next);
    });
  }, []);

  const activePuzzle = useMemo(
    () => (puzzleId ? getPuzzleById(puzzleId) : null),
    [puzzleId]
  );

  const nextPuzzle = useMemo(() => {
    if (!activePuzzle) return null;
    const idx = PUZZLES.findIndex((p) => p.id === activePuzzle.id);
    if (idx === -1 || idx + 1 >= PUZZLES.length) {
      return null;
    }
    return PUZZLES[idx + 1];
  }, [activePuzzle]);

  function handleSolved(solvedId, usedHint) {
    setProgress(savePuzzleSolved(solvedId, usedHint));
  }

  if (activePuzzle) {
    return (
      <PuzzleSolverView
        puzzle={activePuzzle}
        onBack={() => navigate('/puzzles')}
        onSolved={handleSolved}
        hasNext={Boolean(nextPuzzle)}
        onNextPuzzle={() => {
          if (nextPuzzle) {
            navigate(`/puzzles/${nextPuzzle.id}`);
          } else {
            navigate('/puzzles');
          }
        }}
      />
    );
  }

  return (
    <PuzzleListView
      progress={progress}
      onSelectPuzzle={(id) => navigate(`/puzzles/${id}`)}
    />
  );
}
