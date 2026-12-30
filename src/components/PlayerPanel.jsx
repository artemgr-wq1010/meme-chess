import { Bot, Clock, Crown, User, Zap } from 'lucide-react';
import { COLORS, MAX_ENERGY } from '../engine/index.js';
import { getBotIcon } from '../utils/botIcons.js';
import { formatClockMs } from '../utils/timeControls.js';
import { ChessPieceIcon } from './ChessPieceIcon.jsx';
import { PlayerAvatar } from './PlayerAvatar.jsx';

export function PlayerPanel({
  color,
  label,
  isBot = false,
  botProfile = null,
  rating = null,
  avatarColor = null,
  avatarUrl = null,
  onlineStatus = null,
  subtitle = null,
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
  const displayedRating =
    typeof rating === 'number' ? rating : botProfile?.rating ?? null;

  return (
    <div
      className={[
        'relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-lg border px-2.5 py-1.5 transition-colors duration-150 sm:gap-3 sm:px-3 sm:py-2',
        isWinner
          ? 'border-[var(--accent)] bg-[var(--bg-card)]'
          : isActive
            ? 'border-[var(--border-strong)] bg-[var(--bg-card)]'
            : 'border-[var(--border-main)] bg-[var(--bg-card)]',
      ].join(' ')}
    >
      {/* Left: Avatar + Name/Rating + Captured silhouettes */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        {avatarColor || avatarUrl ? (
          <PlayerAvatar
            username={label}
            avatarColor={avatarColor}
            avatarUrl={avatarUrl}
            size="sm"
            className={[
              'sm:h-9 sm:w-9 transition-all',
              isActive
                ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-card)]'
                : '',
            ].join(' ')}
          />
        ) : (
          <div
            aria-hidden="true"
            className={[
              'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-all sm:h-9 sm:w-9',
              isWhite
                ? 'border-[#b8b3a8] bg-[#f3f1ed] text-[#1c1a17]'
                : 'border-[#57524b] bg-[#262421] text-[#f3f1ed]',
              isActive
                ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-card)]'
                : '',
            ].join(' ')}
          >
            <AvatarIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2} />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {onlineStatus && (
              <span
                title={onlineStatus === 'online' ? 'В сети' : 'Нет в сети'}
                className={[
                  'inline-flex shrink-0 items-center gap-1',
                ].join(' ')}
              >
                <span
                  className={[
                    'h-2 w-2 rounded-full',
                    onlineStatus === 'online'
                      ? 'bg-[#22c55e]'
                      : 'bg-[var(--text-muted)]',
                  ].join(' ')}
                />
              </span>
            )}

            <span className="font-display truncate text-sm font-bold tracking-tight text-[var(--text-main)] sm:text-[15px]">
              {label}
            </span>

            {displayedRating !== null && (
              <span className="shrink-0 rounded border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-[var(--text-secondary)]">
                {displayedRating}
              </span>
            )}

            {onlineStatus === 'offline' && (
              <span className="hidden shrink-0 font-mono text-[10px] text-[var(--text-muted)] sm:inline">
                Нет в сети
              </span>
            )}

            {isWinner && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[var(--accent-text)] uppercase sm:px-2 sm:text-[10px]">
                <Crown className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                Победа
              </span>
            )}

            {!isWinner && isActive && (
              <span className="hidden shrink-0 items-center rounded border border-[var(--accent)]/60 bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-main)] min-[390px]:inline-flex sm:px-2">
                {isThinking ? 'Думает...' : 'Ход'}
              </span>
            )}
          </div>

          {/* Captured pieces row */}
          <div className="mt-0.5 flex min-h-[15px] flex-wrap items-center gap-0.5 sm:min-h-[17px]">
            {capturedPieces.length > 0 ? (
              <>
                {capturedPieces.slice(0, 12).map((piece) => (
                  <span key={piece.id} className="inline-block h-3.5 w-3.5 sm:h-4 sm:w-4">
                    <ChessPieceIcon type={piece.type} color={piece.color} />
                  </span>
                ))}
                {capturedPieces.length > 12 && (
                  <span className="ml-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)] sm:ml-1 sm:text-[11px]">
                    +{capturedPieces.length - 12}
                  </span>
                )}
              </>
            ) : (
              <span className="truncate font-mono text-[10px] text-[var(--text-muted)] sm:text-[11px]">
                {subtitle ?? (botProfile ? botProfile.role : isWhite ? 'Белые' : 'Чёрные')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: High-contrast energy counter + optional Chess Clock */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {energy !== null && (
          <div
            className={[
              'flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 font-mono transition-colors sm:gap-1.5 sm:px-2.5 sm:py-1.5',
              isActive
                ? 'border-[var(--accent)]/70 bg-[var(--bg-sidebar)] text-[var(--accent)]'
                : 'border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]',
            ].join(' ')}
          >
            <Zap
              className={`h-3.5 w-3.5 ${
                isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
              strokeWidth={2.1}
            />
            <span className="font-display text-sm font-bold leading-none text-[var(--text-main)] tabular-nums sm:text-[15px]">
              {energy}
            </span>
            <span className="text-[10px] font-medium leading-none text-[var(--text-muted)] sm:text-[11px]">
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
                'flex min-w-[70px] shrink-0 items-center justify-center gap-1 rounded-md border px-2 py-1 transition-colors duration-150 sm:min-w-[96px] sm:gap-1.5 sm:px-3 sm:py-1.5',
                isUrgent
                  ? 'border-[#d9534f] bg-[#c43c35] text-white'
                  : !isReviewClock && isClockActive
                    ? 'ui-accent-glow-sm border-[var(--accent)] bg-[var(--bg-clock-active)] text-[var(--text-clock-active)]'
                    : isReviewClock
                      ? 'border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-main)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]',
                isPulsing ? 'animate-clock-pulse' : '',
              ].join(' ')}
            >
              <Clock
                className={[
                  'hidden h-3.5 w-3.5 shrink-0 sm:block',
                  isUrgent
                    ? 'text-white'
                    : !isReviewClock && isClockActive
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--text-muted)]',
                ].join(' ')}
                strokeWidth={2.2}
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
