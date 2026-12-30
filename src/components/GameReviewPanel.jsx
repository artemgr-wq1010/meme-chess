import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  COLORS,
  REVIEW_BADGES,
  REVIEW_BADGE_ORDER,
} from '../engine/index.js';
import { Button } from './Button.jsx';

function EvalGraph({ timeline, activePly, onSelectPly }) {
  const width = 320;
  const height = 66;
  const midY = height / 2;

  const { areaPath, linePath, points } = useMemo(() => {
    if (!timeline || timeline.length === 0) {
      return { areaPath: '', linePath: '', points: [] };
    }

    const total = Math.max(1, timeline.length - 1);
    const pts = timeline.map((item, idx) => {
      const x = (idx / total) * width;
      const clamped = Math.max(-15, Math.min(15, item.evalNumeric ?? 0));
      const normalized = Math.tanh(clamped / 6.5); // -1..1
      const y = midY - normalized * (midY - 5);
      return { x, y, ply: item.ply, badge: item.badge };
    });

    const line = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
      .join(' ');

    const area =
      pts.length > 0
        ? `${line} L${pts[pts.length - 1].x.toFixed(1)},${height} L${pts[0].x.toFixed(1)},${height} Z`
        : '';

    return { areaPath: area, linePath: line, points: pts };
  }, [timeline]);

  const activePoint = points[activePly] ?? points[0] ?? null;

  return (
    <div className="relative overflow-hidden rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)]">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="block h-[66px] w-full"
        aria-label="График преимущества по ходам"
      >
        {/* Theme-aware upper/lower split like Lichess/Chess.com */}
        <rect x="0" y="0" width={width} height={midY} fill="var(--graph-top)" />
        <rect x="0" y={midY} width={width} height={midY} fill="var(--graph-bottom)" />

        {/* Muted fill under advantage curve */}
        <path d={areaPath} fill="var(--graph-area)" />

        {/* Equal 0.0 midline */}
        <line
          x1="0"
          y1={midY}
          x2={width}
          y2={midY}
          stroke="var(--border-strong)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Crisp theme-aware advantage curve */}
        <path
          d={linePath}
          fill="none"
          stroke="var(--graph-line)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Active ply vertical scrubber line */}
        {activePoint && (
          <>
            <line
              x1={activePoint.x}
              y1="0"
              x2={activePoint.x}
              y2={height}
              stroke="var(--accent)"
              strokeOpacity="0.7"
              strokeWidth="1.2"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="3.5"
              fill="var(--accent)"
              stroke="var(--bg-sidebar)"
              strokeWidth="1.5"
            />
          </>
        )}
      </svg>

      {/* Clickable hit zones for every ply on the graph */}
      <div
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, timeline.length)}, minmax(0, 1fr))`,
        }}
        className="absolute inset-0 grid"
      >
        {timeline.map((item) => (
          <button
            key={item.ply}
            type="button"
            onClick={() => onSelectPly(item.ply)}
            aria-label={`Перейти на ход ${item.ply}`}
            title={`Ход ${item.ply}`}
            className="h-full w-full cursor-pointer bg-transparent hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-none"
          />
        ))}
      </div>
    </div>
  );
}

function buildReviewRows(analyzedMoves) {
  const rows = [];
  let turnNum = 1;

  for (const move of analyzedMoves) {
    if (move.isTerminalAdmin) {
      rows.push({ number: turnNum, fullWidth: move });
      turnNum += 1;
      continue;
    }

    if (move.player === COLORS.WHITE) {
      rows.push({ number: turnNum, white: move, black: null });
      turnNum += 1;
    } else {
      const last = rows[rows.length - 1];
      if (last && !last.fullWidth && last.black === null) {
        last.black = move;
      } else {
        rows.push({ number: turnNum, white: null, black: move });
        turnNum += 1;
      }
    }
  }

  return rows;
}

function ReviewMoveButton({ move, isActive, onSelect }) {
  if (!move) {
    return <span className="px-1.5 text-[var(--text-muted)]">—</span>;
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(move.ply)}
      className={[
        'flex min-w-0 cursor-pointer items-center justify-between gap-1 rounded px-1.5 py-1 text-left transition-colors',
        isActive
          ? 'bg-[var(--bg-elevated)] text-[var(--text-main)] ring-1 ring-[var(--accent)]'
          : 'text-[var(--text-main)] hover:bg-[var(--bg-card)]',
      ].join(' ')}
    >
      <span className="truncate">{move.notation}</span>
      {move.badgeMeta && (
        <span
          style={{
            backgroundColor: move.badgeMeta.color,
            color: move.badgeMeta.textColor,
          }}
          className="font-display shrink-0 rounded-full px-1.5 py-px text-[9px] font-extrabold leading-none"
        >
          {move.badgeMeta.symbol}
        </span>
      )}
    </button>
  );
}

const PLAYBACK_SPEEDS = [
  { label: '1x', delayMs: 1100 },
  { label: '1.5x', delayMs: 700 },
  { label: '2x', delayMs: 420 },
];

export function GameReviewPanel({
  analysis,
  reviewIndex,
  maxIndex,
  blackName = 'Чёрные',
  isFlipped = false,
  onFlipBoard,
  onSelectPly,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onRematch,
  onExit,
}) {
  const listRef = useRef(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);

  const activeSpeed = PLAYBACK_SPEEDS[speedIndex] ?? PLAYBACK_SPEEDS[0];

  const currentMove =
    reviewIndex > 0 ? analysis.moves[reviewIndex - 1] ?? null : null;
  const rows = useMemo(
    () => buildReviewRows(analysis.moves ?? []),
    [analysis.moves]
  );

  // Auto-play timer stepping smoothly through review moves (also triggers BoardVfxLayer)
  useEffect(() => {
    if (!isAutoPlaying) {
      return undefined;
    }
    if (reviewIndex >= maxIndex) {
      setIsAutoPlaying(false);
      return undefined;
    }
    const timerId = window.setTimeout(() => {
      onNext?.();
    }, activeSpeed.delayMs);
    return () => window.clearTimeout(timerId);
  }, [isAutoPlaying, reviewIndex, maxIndex, activeSpeed.delayMs, onNext]);

  function handleToggleAutoPlay() {
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
      return;
    }
    if (reviewIndex >= maxIndex) {
      onSelectPly?.(0);
    }
    setIsAutoPlaying(true);
  }

  function handleCycleSpeed() {
    setSpeedIndex((prev) => (prev + 1) % PLAYBACK_SPEEDS.length);
  }

  function stopAndCall(fn) {
    setIsAutoPlaying(false);
    fn?.();
  }

  // Auto-keep active move roughly in view when stepping with keyboard
  useEffect(() => {
    const activeEl = listRef.current?.querySelector('[data-active-ply="true"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [reviewIndex]);

  const badgeMeta = currentMove?.badgeMeta ?? null;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)]">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[var(--accent)]" />
          <span className="font-display text-sm font-bold text-[var(--text-main)]">
            Разбор партии
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onFlipBoard && (
            <button
              type="button"
              onClick={onFlipBoard}
              aria-pressed={isFlipped}
              aria-label="Перевернуть доску (F)"
              title="Перевернуть доску (F)"
              className={[
                'flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border transition-colors',
                isFlipped
                  ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--accent)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-main)]',
              ].join(' ')}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="rounded bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
            {reviewIndex} / {maxIndex}
          </span>
        </div>
      </div>

      {/* Accuracy + Advantage Graph */}
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-[var(--border-main)] p-3.5">
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center justify-between rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-[2px] border border-black/20 bg-[#f3f1ed]" />
              <span className="text-xs font-medium text-[var(--text-secondary)]">Белые</span>
            </div>
            <span className="font-display text-base font-bold text-[var(--text-main)] tabular-nums">
              {analysis.accuracy?.[COLORS.WHITE] !== null &&
              analysis.accuracy?.[COLORS.WHITE] !== undefined
                ? `${analysis.accuracy[COLORS.WHITE]}%`
                : '—'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-[2px] border border-white/15 bg-[#262421]" />
              <span className="truncate text-xs font-medium text-[var(--text-secondary)]">
                {blackName}
              </span>
            </div>
            <span className="font-display shrink-0 text-base font-bold text-[var(--text-main)] tabular-nums">
              {analysis.accuracy?.[COLORS.BLACK] !== null &&
              analysis.accuracy?.[COLORS.BLACK] !== undefined
                ? `${analysis.accuracy[COLORS.BLACK]}%`
                : '—'}
            </span>
          </div>
        </div>

        <EvalGraph
          timeline={analysis.timeline}
          activePly={reviewIndex}
          onSelectPly={onSelectPly}
        />
      </div>

      {/* Coach commentary: warm elevated card with 3px vertical bar in eval color */}
      <div className="shrink-0 border-b border-[var(--border-main)] p-3.5">
        {currentMove ? (
          <div className="relative flex items-start gap-3 overflow-hidden rounded-md bg-[var(--bg-card-hover)] p-3 pl-4">
            <span
              aria-hidden="true"
              style={{ backgroundColor: badgeMeta?.color ?? '#969188' }}
              className="absolute inset-y-0 left-0 w-[3px]"
            />

            <span
              style={
                badgeMeta
                  ? {
                      backgroundColor: badgeMeta.color,
                      color: badgeMeta.textColor,
                    }
                  : undefined
              }
              className="font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-sidebar)] text-[11px] font-extrabold text-[var(--text-main)]"
            >
              {badgeMeta?.symbol ?? '—'}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display text-xs font-bold text-[var(--text-main)]">
                  {badgeMeta?.label ?? 'Итог'}
                </span>
                <span className="font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                  · {currentMove.notation}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-main)]/90">
                {currentMove.comment}
              </p>
            </div>
          </div>
        ) : (
          <div className="relative flex items-center gap-3 overflow-hidden rounded-md bg-[var(--bg-card-hover)] p-3 pl-4">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-[3px] bg-[var(--accent)]"
            />
            <Sparkles className="h-4.5 w-4.5 shrink-0 text-[var(--accent)]" />
            <div>
              <span className="font-display block text-xs font-bold text-[var(--text-main)]">
                Стартовая позиция
              </span>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Листайте ходы клавишами влево/вправо или кликните по графику.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Compact badge counters (White vs Black) */}
      <div className="shrink-0 border-b border-[var(--border-main)] px-3.5 py-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          {REVIEW_BADGE_ORDER.map((badgeId) => {
            const meta = REVIEW_BADGES[badgeId];
            const whiteCount = analysis.badgeCounts?.[COLORS.WHITE]?.[badgeId] ?? 0;
            const blackCount = analysis.badgeCounts?.[COLORS.BLACK]?.[badgeId] ?? 0;

            return (
              <div
                key={badgeId}
                title={meta.label}
                className="flex items-center justify-between gap-1 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2 py-1 font-mono text-[10px]"
              >
                <span className="font-bold text-[var(--text-main)]">{whiteCount}</span>
                <span
                  style={{ backgroundColor: meta.color, color: meta.textColor }}
                  className="font-display rounded-full px-1.5 py-px text-[9px] font-extrabold leading-none"
                >
                  {meta.symbol}
                </span>
                <span className="font-bold text-[var(--text-secondary)]">{blackCount}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Clickable 2-column move list */}
      <div
        ref={listRef}
        className="min-h-[120px] flex-1 overflow-y-auto bg-[var(--bg-sidebar)] px-2 py-1.5 font-mono text-xs"
      >
        {rows.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
            Нет записанных ходов
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {rows.map((row) =>
              row.fullWidth ? (
                <button
                  key={`rw-${row.fullWidth.ply}`}
                  type="button"
                  data-active-ply={reviewIndex === row.fullWidth.ply}
                  onClick={() => onSelectPly(row.fullWidth.ply)}
                  className={[
                    'w-full cursor-pointer rounded px-2 py-1 text-center text-[11px] transition-colors',
                    reviewIndex === row.fullWidth.ply
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-main)] ring-1 ring-[var(--accent)]'
                      : 'bg-[var(--bg-main)] text-[var(--text-secondary)] hover:text-[var(--text-main)]',
                  ].join(' ')}
                >
                  {row.fullWidth.notation}
                </button>
              ) : (
                <div
                  key={`rrow-${row.number}`}
                  data-active-ply={
                    reviewIndex === row.white?.ply ||
                    reviewIndex === row.black?.ply
                  }
                  className="grid grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 rounded px-1 py-0.5 odd:bg-[var(--bg-row-alt)]"
                >
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {row.number}.
                  </span>
                  <ReviewMoveButton
                    move={row.white}
                    isActive={reviewIndex === row.white?.ply}
                    onSelect={onSelectPly}
                  />
                  <ReviewMoveButton
                    move={row.black}
                    isActive={reviewIndex === row.black?.ply}
                    onSelect={onSelectPly}
                  />
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Bottom playback controls */}
      <div
        style={{
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
        }}
        className="sticky bottom-0 z-20 flex shrink-0 flex-col gap-2 border-t border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3 pt-2.5 lg:static lg:p-3"
      >
        <div className="grid grid-cols-6 gap-1.5">
          <button
            type="button"
            disabled={reviewIndex <= 0}
            onClick={() => stopAndCall(onFirst)}
            aria-label="В начало (Home)"
            title="В начало (Home)"
            className="flex min-h-[42px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:pointer-events-none disabled:opacity-35 lg:min-h-[36px]"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={reviewIndex <= 0}
            onClick={() => stopAndCall(onPrev)}
            aria-label="Предыдущий ход"
            title="Назад"
            className="flex min-h-[42px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:pointer-events-none disabled:opacity-35 lg:min-h-[36px]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={maxIndex <= 0}
            onClick={handleToggleAutoPlay}
            aria-label={isAutoPlaying ? 'Пауза автоплея' : 'Запустить автоплей'}
            title={isAutoPlaying ? 'Пауза' : 'Автоплей'}
            className={[
              'flex min-h-[42px] cursor-pointer items-center justify-center rounded-md border transition-colors disabled:pointer-events-none disabled:opacity-35 lg:min-h-[36px]',
              isAutoPlaying
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--accent)] hover:border-[var(--accent)]',
            ].join(' ')}
          >
            {isAutoPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={handleCycleSpeed}
            aria-label={`Скорость автоплея: ${activeSpeed.label}`}
            title="Скорость автоплея"
            className="font-mono flex min-h-[42px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] lg:min-h-[36px]"
          >
            {activeSpeed.label}
          </button>

          <button
            type="button"
            disabled={reviewIndex >= maxIndex}
            onClick={() => stopAndCall(onNext)}
            aria-label="Следующий ход"
            title="Вперёд"
            className="flex min-h-[42px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:pointer-events-none disabled:opacity-35 lg:min-h-[36px]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={reviewIndex >= maxIndex}
            onClick={() => stopAndCall(onLast)}
            aria-label="В конец (End)"
            title="В конец (End)"
            className="flex min-h-[42px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:pointer-events-none disabled:opacity-35 lg:min-h-[36px]"
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => stopAndCall(onRematch)}
            className="min-h-[42px] lg:min-h-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Реванш
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => stopAndCall(onExit)}
            className="min-h-[42px] lg:min-h-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Выйти
          </Button>
        </div>
      </div>
    </div>
  );
}
