import { useEffect } from 'react';
import {
  BarChart3,
  Handshake,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import { COLORS, GAME_STATUS } from '../engine/index.js';
import { Button } from './Button.jsx';
import { PlayerAvatar } from './PlayerAvatar.jsx';

function OnlinePlayerRatingRow({ player, colorLabel, isRated, isWinner }) {
  const afterRating = Number.isFinite(player.rating) ? player.rating : 1000;
  const delta = Number.isFinite(player.delta) ? player.delta : 0;
  const beforeRating = isRated ? afterRating - delta : afterRating;
  const deltaText = delta > 0 ? `+${delta}` : `${delta}`;
  const deltaColorClass =
    delta > 0
      ? 'text-[#22c55e]'
      : delta < 0
        ? 'text-[#ef4444]'
        : 'text-[var(--text-muted)]';

  return (
    <div
      className={[
        'flex items-center justify-between gap-2.5 rounded-md border px-3 py-2 text-left',
        isWinner
          ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
          : 'border-[var(--border-main)] bg-[var(--bg-sidebar)]',
      ].join(' ')}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <PlayerAvatar
          username={player.name}
          avatarColor={player.avatarColor}
          avatarUrl={player.avatarUrl}
          size="sm"
        />
        <div className="min-w-0">
          <span className="font-display block truncate text-xs font-bold text-[var(--text-main)]">
            {player.name}
          </span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {colorLabel}
          </span>
        </div>
      </div>

      <div className="shrink-0 text-right font-mono text-xs">
        {isRated ? (
          <span className="inline-flex items-center gap-1 font-semibold">
            <span className="text-[var(--text-secondary)]">{beforeRating}</span>
            <span className="text-[var(--text-muted)]">→</span>
            <span className="font-bold text-[var(--text-main)]">{afterRating}</span>
            <span className={`font-bold ${deltaColorClass}`}>({deltaText})</span>
          </span>
        ) : (
          <span className="font-semibold text-[var(--text-secondary)]">
            {afterRating} Elo
          </span>
        )}
      </div>
    </div>
  );
}

export function GameOverModal({
  status,
  winner,
  reason,
  whiteName = 'Белые',
  blackName = 'Чёрные',
  moveCount = 0,
  accuracy = null,
  onlineSummary = null,
  rematchLabel = 'Реванш',
  rematchDisabled = false,
  rematchLoading = false,
  rematchNotice = null,
  setupNewLabel = 'Настроить новую партию',
  onReview,
  onRematch,
  onSetupNew,
  onClose,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose?.();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const isDraw = status === GAME_STATUS.DRAW;
  const title = isDraw
    ? 'Ничья'
    : winner === COLORS.WHITE
      ? whiteName && whiteName !== 'Белые'
        ? `Победа: ${whiteName}`
        : 'Победа белых'
      : blackName && blackName !== 'Чёрные'
        ? `Победа: ${blackName}`
        : 'Победа чёрных';

  const HeaderIcon = isDraw ? Handshake : Trophy;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative flex w-full max-w-[388px] flex-col overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] shadow-2xl shadow-black/60"
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно и посмотреть доску"
          className="absolute top-3.5 right-3.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-main)]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top summary */}
        <div className="flex flex-col items-center px-6 pt-7 pb-5 text-center">
          <HeaderIcon className="h-8 w-8 text-[var(--accent)]" strokeWidth={1.9} />

          <h2
            id="game-over-title"
            className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[var(--text-main)]"
          >
            {title}
          </h2>

          <p className="mt-1 text-sm text-[var(--text-secondary)]">{reason}</p>

          {/* Online players & Elo rating delta */}
          {onlineSummary && (
            <div className="mt-4 flex w-full flex-col gap-2">
              <OnlinePlayerRatingRow
                player={onlineSummary.white}
                colorLabel="Белые"
                isRated={onlineSummary.isRated}
                isWinner={!isDraw && winner === COLORS.WHITE}
              />
              <OnlinePlayerRatingRow
                player={onlineSummary.black}
                colorLabel="Чёрные"
                isRated={onlineSummary.isRated}
                isWinner={!isDraw && winner === COLORS.BLACK}
              />
            </div>
          )}

          {/* Compact summary row */}
          <div className="mt-4 flex w-full items-center justify-center gap-2 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3 py-2.5">
            <div className="flex-1 text-center">
              <span className="block truncate font-mono text-[10px] text-[var(--text-muted)] uppercase">
                {whiteName}
              </span>
              <span className="font-display text-base font-bold text-[var(--text-main)] tabular-nums">
                {accuracy?.[COLORS.WHITE] !== null &&
                accuracy?.[COLORS.WHITE] !== undefined
                  ? `${accuracy[COLORS.WHITE]}%`
                  : '—'}
              </span>
            </div>

            <span className="h-7 w-px bg-[var(--border-main)]" aria-hidden="true" />

            <div className="flex-1 text-center">
              <span className="block font-mono text-[10px] text-[var(--text-muted)] uppercase">
                Ходов
              </span>
              <span className="font-display text-base font-bold text-[var(--accent)] tabular-nums">
                {moveCount}
              </span>
            </div>

            <span className="h-7 w-px bg-[var(--border-main)]" aria-hidden="true" />

            <div className="flex-1 text-center">
              <span className="block truncate font-mono text-[10px] text-[var(--text-muted)] uppercase">
                {blackName}
              </span>
              <span className="font-display text-base font-bold text-[var(--text-main)] tabular-nums">
                {accuracy?.[COLORS.BLACK] !== null &&
                accuracy?.[COLORS.BLACK] !== undefined
                  ? `${accuracy[COLORS.BLACK]}%`
                  : '—'}
              </span>
            </div>
          </div>

          {rematchNotice && (
            <div
              role="status"
              className="mt-3 w-full rounded-md border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--text-main)]"
            >
              {rematchNotice}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 px-6 pb-6">
          <Button
            variant="primary"
            size="lg"
            onClick={onReview}
            className="w-full"
          >
            <BarChart3 className="h-4 w-4" />
            Разобрать партию
          </Button>

          {onRematch && (
            <Button
              variant="secondary"
              size="md"
              disabled={rematchDisabled || rematchLoading}
              onClick={onRematch}
              className="w-full"
            >
              {rematchLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              {rematchLabel}
            </Button>
          )}

          {onSetupNew && (
            <button
              type="button"
              onClick={onSetupNew}
              className="mt-1 inline-flex cursor-pointer items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{setupNewLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
