import { Bot, Clock, Crown, User, Zap } from 'lucide-react';
import { COLORS, MAX_ENERGY } from '../engine/index.js';
import { getBotIcon } from '../utils/botIcons.js';
import { formatClockMs } from '../utils/timeControls.js';
import { ChessPieceIcon } from './ChessPieceIcon.jsx';

export function PlayerPanel({
  color,
  label,
  isBot = false,
  botProfile = null,
  isActive = false,
  isThinking = false,
  isWinner = false,
  energy = null,
  capturedPieces = [],
  timeMs = null,
  isClockActive = false,
  isReviewClock = false,
}) {
  const isWhite = color === COLORS.WHITE;
  const AvatarIcon = botProfile
    ? getBotIcon(botProfile.icon)
    : isBot
      ? Bot
      : User;
  const accentColor = botProfile?.accent ?? '#26c2a3';

  return (
    <div
      style={
        isActive || isWinner
          ? {
              borderColor: `${accentColor}cc`,
            }
          : undefined
      }
      className={[
        'relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-lg border px-2.5 py-1.5 transition-all duration-150 sm:gap-3 sm:px-3.5 sm:py-2',
        isWinner
          ? 'bg-[#21242b] shadow-md'
          : isActive
            ? 'bg-[#22222b] shadow-md'
            : 'border-[#2c2c35] bg-[#1c1c22]',
      ].join(' ')}
    >
      {/* Left vertical accent stripe for active turn / winner */}
      {(isActive || isWinner) && (
        <span
          aria-hidden="true"
          style={{ backgroundColor: accentColor }}
          className="absolute inset-y-0 left-0 w-1"
        />
      )}

      {/* Left: Avatar + Name/Rating + Captured silhouettes */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <div
          aria-hidden="true"
          style={
            botProfile
              ? {
                  backgroundColor: `${botProfile.accent}20`,
                  borderColor: `${botProfile.accent}75`,
                  color: botProfile.accent,
                }
              : undefined
          }
          className={[
            'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-all sm:h-10 sm:w-10',
            !botProfile && isWhite
              ? 'border-[#d8dee9]/60 bg-[#eceff4] text-[#16161a]'
              : !botProfile
                ? 'border-[#3d3d4a] bg-[#121215] text-[#e5e7eb]'
                : '',
            isActive
              ? 'ring-2 ring-[#26c2a3] ring-offset-1 ring-offset-[#22222b] sm:ring-offset-2'
              : '',
          ].join(' ')}
        >
          <AvatarIcon className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.1} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="font-display truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
              {label}
            </span>

            {botProfile && (
              <span
                style={{
                  borderColor: `${botProfile.accent}45`,
                  color: botProfile.accent,
                }}
                className="shrink-0 rounded border bg-[#121215] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none"
              >
                {botProfile.rating}
              </span>
            )}

            {isWinner && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#26c2a3] px-1.5 py-0.5 font-mono text-[9px] font-extrabold tracking-wider text-[#081c18] uppercase sm:px-2 sm:text-[10px]">
                <Crown className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                Победа
              </span>
            )}

            {!isWinner && isActive && (
              <span
                style={{
                  borderColor: `${accentColor}65`,
                  backgroundColor: `${accentColor}22`,
                  color: accentColor,
                }}
                className="hidden shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase min-[390px]:inline-flex sm:px-2"
              >
                {isThinking ? 'Думает...' : 'Ход'}
              </span>
            )}
          </div>

          {/* Captured pieces row */}
          <div className="mt-0.5 flex min-h-[15px] flex-wrap items-center gap-0.5 sm:min-h-[18px]">
            {capturedPieces.length > 0 ? (
              <>
                {capturedPieces.slice(0, 12).map((piece) => (
                  <span key={piece.id} className="inline-block h-3.5 w-3.5 sm:h-4 sm:w-4">
                    <ChessPieceIcon type={piece.type} color={piece.color} />
                  </span>
                ))}
                {capturedPieces.length > 12 && (
                  <span className="ml-0.5 font-mono text-[10px] font-semibold text-[#9ca3af] sm:ml-1 sm:text-[11px]">
                    +{capturedPieces.length - 12}
                  </span>
                )}
              </>
            ) : (
              <span className="truncate font-mono text-[10px] text-[#7c8392] sm:text-[11px]">
                {botProfile ? botProfile.role : isWhite ? 'Белые' : 'Чёрные'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Expressive energy block + optional Chess Clock */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {energy !== null && (
          <div
            className={[
              'flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 font-mono transition-all sm:gap-1.5 sm:px-3 sm:py-1.5',
              isActive
                ? 'border-[#26c2a3]/75 bg-[#121215] text-[#26c2a3] shadow-[0_0_12px_rgba(38,194,163,0.22)]'
                : 'border-[#32323d] bg-[#121215] text-[#9ca3af]',
            ].join(' ')}
          >
            <Zap
              className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                isActive
                  ? 'fill-[#26c2a3]/30 text-[#26c2a3]'
                  : 'text-[#8b92a1]'
              }`}
              strokeWidth={2.2}
            />
            <span className="font-display text-sm font-extrabold leading-none text-white sm:text-base">
              {energy}
            </span>
            <span className="text-[10px] font-medium leading-none text-[#7c8392] sm:text-[11px]">
              /{MAX_ENERGY}
            </span>
          </div>
        )}

        {typeof timeMs === 'number' && (() => {
          const isFlagged = timeMs <= 0;
          const isLowTime = timeMs < 20_000;
          const isUrgent = isFlagged || (!isReviewClock && isClockActive && isLowTime);
          const isPulsing =
            !isReviewClock && isClockActive && timeMs > 0 && timeMs < 10_000;

          return (
            <div
              role="timer"
              aria-label={`Оставшееся время: ${formatClockMs(timeMs)}`}
              className={[
                'flex min-w-[70px] shrink-0 items-center justify-center gap-1 rounded-lg border px-2 py-1 transition-colors duration-150 sm:min-w-[98px] sm:gap-1.5 sm:px-3 sm:py-1.5',
                isUrgent
                  ? 'border-[#ef4444] bg-[#ca3431] text-white shadow-[0_0_14px_rgba(202,52,49,0.45)]'
                  : !isReviewClock && isClockActive
                    ? 'border-[#26c2a3] bg-[#f3f4f6] text-[#111317] shadow-[0_0_14px_rgba(38,194,163,0.28)]'
                    : isReviewClock
                      ? 'border-[#32323d] bg-[#141419] text-[#d1d5db]'
                      : 'border-[#2c2c35] bg-[#121215] text-[#8b92a1]',
                isPulsing ? 'animate-clock-pulse' : '',
              ].join(' ')}
            >
              <Clock
                className={[
                  'hidden h-3.5 w-3.5 shrink-0 sm:block',
                  isUrgent
                    ? 'text-white'
                    : !isReviewClock && isClockActive
                      ? 'text-[#198a73]'
                      : 'text-[#6b7280]',
                ].join(' ')}
                strokeWidth={2.3}
              />
              <span className="font-display text-sm font-extrabold leading-none tracking-tight tabular-nums sm:text-[17px]">
                {formatClockMs(timeMs)}
              </span>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
