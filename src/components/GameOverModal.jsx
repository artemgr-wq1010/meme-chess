import { useEffect } from 'react';
import {
  BarChart3,
  Handshake,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import { COLORS, GAME_STATUS } from '../engine/index.js';
import { Button } from './Button.jsx';

export function GameOverModal({
  status,
  winner,
  reason,
  blackName = 'Чёрные',
  moveCount = 0,
  accuracy = null,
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
      ? 'Победа белых'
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0c10]/78 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative flex w-full max-w-[396px] flex-col overflow-hidden rounded-2xl border border-[#343440] bg-[#1e1e24] shadow-2xl shadow-black/80"
      >
        {/* Top diamond-turquoise accent bar */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3.5px] bg-[#26c2a3]"
        />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно и посмотреть доску"
          className="absolute top-3.5 right-3.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#2c2c35] bg-[#121215] text-[#9ca3af] transition-colors hover:border-[#3d3d4a] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top banner */}
        <div
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(38,194,163,0.16) 0%, rgba(30,30,36,0) 100%)',
          }}
          className="flex flex-col items-center px-6 pt-7 pb-5 text-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#26c2a3]/45 bg-[#26c2a3]/15 text-[#26c2a3] shadow-lg shadow-[#26c2a3]/20">
            <HeaderIcon className="h-7 w-7" strokeWidth={2.2} />
          </span>

          <h2
            id="game-over-title"
            className="font-display mt-4 text-2xl font-extrabold tracking-tight text-white"
          >
            {title}
          </h2>

          <p className="mt-1 text-sm font-medium text-[#a8afbd]">{reason}</p>

          {/* Compact summary pills */}
          <div className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#2c2c35] bg-[#121215] px-3 py-2.5">
            <div className="flex-1 text-center">
              <span className="block font-mono text-[10px] text-[#7c8392] uppercase">
                Белые
              </span>
              <span className="font-display text-base font-extrabold text-white">
                {accuracy?.[COLORS.WHITE] !== null &&
                accuracy?.[COLORS.WHITE] !== undefined
                  ? `${accuracy[COLORS.WHITE]}%`
                  : '—'}
              </span>
            </div>

            <span className="h-7 w-px bg-[#2c2c35]" aria-hidden="true" />

            <div className="flex-1 text-center">
              <span className="block font-mono text-[10px] text-[#7c8392] uppercase">
                Ходов
              </span>
              <span className="font-display text-base font-extrabold text-[#26c2a3]">
                {moveCount}
              </span>
            </div>

            <span className="h-7 w-px bg-[#2c2c35]" aria-hidden="true" />

            <div className="flex-1 text-center">
              <span className="block truncate font-mono text-[10px] text-[#7c8392] uppercase">
                {blackName}
              </span>
              <span className="font-display text-base font-extrabold text-white">
                {accuracy?.[COLORS.BLACK] !== null &&
                accuracy?.[COLORS.BLACK] !== undefined
                  ? `${accuracy[COLORS.BLACK]}%`
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 px-6 pb-6">
          <Button
            variant="primary"
            size="lg"
            onClick={onReview}
            className="w-full"
          >
            <BarChart3 className="h-4.5 w-4.5" />
            Разобрать партию
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={onRematch}
            className="w-full"
          >
            <RotateCcw className="h-4 w-4" />
            Реванш
          </Button>

          <button
            type="button"
            onClick={onSetupNew}
            className="mt-1 inline-flex cursor-pointer items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-[#9ca3af] transition-colors hover:text-[#26c2a3]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Настроить новую партию</span>
          </button>
        </div>
      </div>
    </div>
  );
}
