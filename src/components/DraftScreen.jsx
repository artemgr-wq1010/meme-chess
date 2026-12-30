import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Clock,
  Layers,
  Loader2,
  Swords,
  User,
} from 'lucide-react';
import {
  ABILITY_TARGETING_LABELS,
  COLORS,
  DRAFT_ROUNDS,
  OPPONENT_MODES,
  getDraftPickerColor,
  playAbilitySound,
  resolveDraftPick,
} from '../engine/index.js';
import { getAbilityIcon } from '../utils/abilityIcons.js';
import { getBotIcon } from '../utils/botIcons.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import { Button } from './Button.jsx';
import { CardPreviewBoard } from './CardPreviewBoard.jsx';

const SLOT_INDICES = [0, 1, 2, 3];
const AUTO_LAUNCH_DELAY_MS = 1200;

function DeckSlotRow({ label, color, cards, isBot = false, botProfile = null, align = 'left' }) {
  const AvatarIcon = botProfile
    ? getBotIcon(botProfile.icon)
    : isBot
      ? Bot
      : User;
  const isRight = align === 'right';

  return (
    <div
      className={`flex flex-1 flex-col gap-1.5 ${isRight ? 'items-end' : 'items-start'}`}
    >
      <div
        className={`flex items-center gap-1.5 ${isRight ? 'flex-row-reverse' : ''}`}
      >
        <span
          className={[
            'flex h-5 w-5 shrink-0 items-center justify-center rounded border',
            color === COLORS.WHITE
              ? 'border-[#b8b3a8] bg-[#f3f1ed] text-[#1c1a17]'
              : 'border-[#57524b] bg-[#262421] text-[#f3f1ed]',
          ].join(' ')}
        >
          <AvatarIcon className="h-3 w-3" strokeWidth={2} />
        </span>
        <span className="font-display truncate text-xs font-bold text-[var(--text-main)]">
          {label}
        </span>
        <span className="font-mono text-[10px] font-semibold text-[var(--text-muted)]">
          {cards.length}/{DRAFT_ROUNDS}
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5">
        {SLOT_INDICES.map((slotIdx) => {
          const card = cards[slotIdx] ?? null;
          if (!card) {
            return (
              <div
                key={slotIdx}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-dashed border-[var(--border-main)] bg-[var(--bg-main)] sm:h-9 sm:w-9"
              >
                <span className="font-mono text-[9px] text-[var(--text-muted)] sm:text-[10px]">
                  {slotIdx + 1}
                </span>
              </div>
            );
          }

          const Icon = getAbilityIcon(card);
          const cat = getCategoryTheme(card.category);

          return (
            <div
              key={card.id}
              title={`${card.name} (${card.cost} ЭН)`}
              className="animate-piece-spawn relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg-card)] sm:h-9 sm:w-9"
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: cat.accent }}
                className="absolute inset-x-0 top-0 h-[3px]"
              />
              <Icon
                className="h-3.5 w-3.5 text-[var(--text-main)] sm:h-4 sm:w-4"
                strokeWidth={2}
              />
              <span className="font-mono absolute right-0.5 bottom-0 text-[8px] font-bold leading-none text-[var(--accent)]">
                {card.cost}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryDeckColumn({ title, cards, color }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-3">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-main)] pb-2">
        <span className="font-display text-sm font-bold text-[var(--text-main)]">
          {title}
        </span>
        <span className="font-mono text-[10px] font-medium text-[var(--text-muted)]">
          {color === COLORS.WHITE ? 'Белые' : 'Чёрные'}
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        {cards.map((card) => {
          const Icon = getAbilityIcon(card);
          const cat = getCategoryTheme(card.category);

          return (
            <div
              key={card.id}
              className="relative flex items-center justify-between gap-2 overflow-hidden rounded-md border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-2"
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: cat.accent }}
                className="absolute inset-y-0 left-0 w-[3px]"
              />
              <div className="flex min-w-0 items-center gap-2 pl-1">
                <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-main)]" strokeWidth={2} />
                <div className="min-w-0">
                  <span className="font-display block truncate text-xs font-bold text-[var(--text-main)]">
                    {card.name}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[9px] text-[var(--text-secondary)]">
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: cat.accent }}
                      className="h-1.5 w-1.5 rounded-full"
                    />
                    {cat.label}
                  </span>
                </div>
              </div>

              <span className="font-display inline-flex shrink-0 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--accent)]">
                {card.cost}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DraftScreen({
  pairs = [],
  opponentMode = OPPONENT_MODES.BOT,
  botProfile = null,
  modeConfig = null,
  timeControl = null,
  onComplete,
  onBack,
  onlineState = null,
  myColor = null,
  whiteName = null,
  blackName = null,
  onOnlinePick = null,
  onlineSubmitting = false,
  backLabel = 'Назад к настройкам',
}) {
  const [localRoundIndex, setLocalRoundIndex] = useState(0);
  const [localWhiteCards, setLocalWhiteCards] = useState([]);
  const [localBlackCards, setLocalBlackCards] = useState([]);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [localCompleted, setLocalCompleted] = useState(false);

  const launchTimerRef = useRef(null);
  const completedRef = useRef(false);

  const isOnline = Boolean(onlineState);
  const effectivePairs = isOnline ? onlineState.pairs : pairs;
  const roundIndex = isOnline ? onlineState.round : localRoundIndex;
  const whiteCards = isOnline ? onlineState.whiteCards : localWhiteCards;
  const blackCards = isOnline ? onlineState.blackCards : localBlackCards;

  const isBotMatch = !isOnline && opponentMode === OPPONENT_MODES.BOT;
  const totalRounds = Math.min(DRAFT_ROUNDS, effectivePairs.length);
  const isCompleted = isOnline ? roundIndex >= totalRounds : localCompleted;
  const currentPair = !isCompleted ? effectivePairs[roundIndex] ?? null : null;
  const pickerColor = isOnline
    ? onlineState.pickerColor
    : getDraftPickerColor(roundIndex, opponentMode);
  const isWhitePicking = pickerColor === COLORS.WHITE;
  const isMyOnlineTurn = !isOnline || myColor === pickerColor;
  const canPickNow = !isCompleted && Boolean(currentPair) && isMyOnlineTurn && !onlineSubmitting;

  const whiteLabel = whiteName || (isBotMatch ? 'Вы' : 'Белые');
  const blackLabel = blackName || (isBotMatch ? botProfile?.name ?? 'Бот' : 'Чёрные');

  const triggerLaunch = useCallback(
    (finalWhite, finalBlack) => {
      if (completedRef.current) {
        return;
      }
      completedRef.current = true;
      if (launchTimerRef.current) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }
      onComplete?.({
        whiteDeck: finalWhite.map((c) => c.id),
        blackDeck: finalBlack.map((c) => c.id),
      });
    },
    [onComplete]
  );

  // Clean up auto-launch timer on unmount
  useEffect(() => {
    return () => {
      if (launchTimerRef.current) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }
    };
  }, []);

  const handlePick = useCallback(
    (chosenIndex) => {
      if (!canPickNow) {
        return;
      }

      if (isOnline) {
        setHoveredIndex(null);
        onOnlinePick?.(chosenIndex);
        return;
      }

      const resolved = resolveDraftPick(currentPair, chosenIndex, pickerColor);
      if (!resolved) {
        return;
      }

      playAbilitySound();
      setHoveredIndex(null);

      const nextWhite =
        resolved.pickerColor === COLORS.WHITE
          ? [...whiteCards, resolved.pickedCard]
          : [...whiteCards, resolved.givenCard];
      const nextBlack =
        resolved.pickerColor === COLORS.BLACK
          ? [...blackCards, resolved.pickedCard]
          : [...blackCards, resolved.givenCard];

      setLocalWhiteCards(nextWhite);
      setLocalBlackCards(nextBlack);

      if (roundIndex + 1 >= totalRounds) {
        setLocalCompleted(true);
        launchTimerRef.current = window.setTimeout(() => {
          triggerLaunch(nextWhite, nextBlack);
        }, AUTO_LAUNCH_DELAY_MS);
      } else {
        setLocalRoundIndex((prev) => prev + 1);
      }
    },
    [
      canPickNow,
      isOnline,
      onOnlinePick,
      currentPair,
      pickerColor,
      whiteCards,
      blackCards,
      roundIndex,
      totalRounds,
      triggerLaunch,
    ]
  );

  // Keyboard shortcuts: 1 / 2 to pick card cleanly regardless of keyboard layout
  useEffect(() => {
    if (!canPickNow) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.code === 'Digit1' || event.code === 'Numpad1') {
        event.preventDefault();
        handlePick(0);
      } else if (event.code === 'Digit2' || event.code === 'Numpad2') {
        event.preventDefault();
        handlePick(1);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCompleted, currentPair, handlePick]);

  function handleBackClick() {
    if (launchTimerRef.current) {
      window.clearTimeout(launchTimerRef.current);
      launchTimerRef.current = null;
    }
    onBack?.();
  }

  return (
    <section
      aria-label="Экран драфта колоды"
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center py-2 sm:py-4"
    >
      <div className="flex flex-col overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)]">
        {/* Top bar: Round progress, calm helper line, and live 4+4 deck slots */}
        <div className="flex flex-col gap-3.5 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-[var(--accent)]" strokeWidth={2} />
                <span className="font-display text-sm font-extrabold tracking-tight text-[var(--text-main)] sm:text-base">
                  {isCompleted
                    ? 'Драфт завершён'
                    : `Раунд ${roundIndex + 1} из ${totalRounds}`}
                </span>

                {/* 4-segment progress pills */}
                <div className="ml-1 hidden items-center gap-1 sm:flex" aria-hidden="true">
                  {SLOT_INDICES.map((step) => {
                    const isDone = isCompleted || step < roundIndex;
                    const isCurrent = !isCompleted && step === roundIndex;
                    return (
                      <span
                        key={step}
                        className={[
                          'h-1.5 rounded-full transition-all duration-200',
                          isDone
                            ? 'w-5 bg-[var(--accent)]'
                            : isCurrent
                              ? 'w-7 bg-[#f3f1ed]'
                              : 'w-4 bg-[var(--border-main)]',
                        ].join(' ')}
                      />
                    );
                  })}
                </div>
              </div>

              {!isCompleted && (
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {isOnline
                    ? isMyOnlineTurn
                      ? 'Ваш выбор: возьмите 1 карту себе, вторая уйдёт сопернику. Клавиши 1 или 2.'
                      : 'Выбирает соперник... Как только он определится, раунд обновится автоматически.'
                    : isBotMatch
                      ? 'Выберите 1 карту себе, вторая уйдёт боту. Клавиши 1 или 2.'
                      : isWhitePicking
                        ? 'Выбирают белые — вторая карта уйдёт чёрным. Клавиши 1 или 2.'
                        : 'Выбирают чёрные — вторая карта уйдёт белым. Клавиши 1 или 2.'}
                </p>
              )}
            </div>

            {/* Active match meta pills */}
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-secondary)]">
              {modeConfig && (
                <span className="rounded border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-0.5 font-medium text-[var(--text-main)]">
                  {modeConfig.name}
                </span>
              )}
              {timeControl && (
                <span className="inline-flex items-center gap-1 rounded border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-0.5 font-medium text-[var(--text-main)]">
                  <Clock className="h-2.5 w-2.5 text-[var(--text-secondary)]" />
                  {timeControl.label}
                </span>
              )}
            </div>
          </div>

          {/* Live 4 vs 4 deck slots */}
          <div className="flex items-center justify-between gap-3 pt-0.5">
            <DeckSlotRow
              label={whiteLabel}
              color={COLORS.WHITE}
              cards={whiteCards}
              align="left"
            />
            <span className="font-display shrink-0 text-xs font-bold text-[var(--text-muted)]">
              VS
            </span>
            <DeckSlotRow
              label={blackLabel}
              color={COLORS.BLACK}
              cards={blackCards}
              isBot={isBotMatch}
              botProfile={botProfile}
              align="right"
            />
          </div>
        </div>

        {/* Center arena: 2 cards to choose OR final 4v4 summary */}
        <div className="p-3 sm:p-6">
          {isCompleted ? (
            <div className="flex flex-col gap-4">
              <h2 className="font-display text-center text-lg font-extrabold text-[var(--text-main)] sm:text-xl">
                {whiteLabel} против {blackLabel}
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SummaryDeckColumn
                  title={whiteLabel}
                  cards={whiteCards}
                  color={COLORS.WHITE}
                />
                <SummaryDeckColumn
                  title={blackLabel}
                  cards={blackCards}
                  color={COLORS.BLACK}
                />
              </div>

              <div className="flex justify-center pt-1">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => triggerLaunch(whiteCards, blackCards)}
                  className="w-full sm:w-auto sm:min-w-[220px]"
                >
                  <Swords className="h-4 w-4" />
                  В бой
                </Button>
              </div>
            </div>
          ) : (
            currentPair && (
              <div className="flex flex-col gap-3">
                {isOnline && !isMyOnlineTurn && (
                  <div
                    role="status"
                    className="flex items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-4 py-2.5 text-sm font-semibold text-[var(--text-main)]"
                  >
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                    <span>Выбирает соперник...</span>
                  </div>
                )}

                <div
                  key={`draft-round-${roundIndex}`}
                  className={[
                    'grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5',
                    !canPickNow ? 'pointer-events-none opacity-60' : '',
                  ].join(' ')}
                >
                {currentPair.map((ability, idx) => {
                  const Icon = getAbilityIcon(ability);
                  const cat = getCategoryTheme(ability.category);
                  const targetingLabel =
                    ABILITY_TARGETING_LABELS[ability.targeting] ??
                    ability.targeting;
                  const limitLabel = ability.maxUsesPerMatch
                    ? `${ability.maxUsesPerMatch} / матч`
                    : 'Без лимита';

                  const isHovered = canPickNow && hoveredIndex === idx;
                  const isOtherHovered =
                    canPickNow && hoveredIndex !== null && hoveredIndex !== idx;

                  return (
                    <button
                      key={ability.id}
                      type="button"
                      disabled={!canPickNow}
                      onClick={() => handlePick(idx)}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() =>
                        setHoveredIndex((prev) => (prev === idx ? null : prev))
                      }
                      onFocus={() => setHoveredIndex(idx)}
                      onBlur={() =>
                        setHoveredIndex((prev) => (prev === idx ? null : prev))
                      }
                      style={{ backgroundImage: cat.tint }}
                      className={[
                        'group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-lg border text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                        isHovered
                          ? 'ui-accent-glow-sm -translate-y-1 border-[var(--accent)] bg-[var(--bg-elevated)]'
                          : isOtherHovered
                            ? 'border-[var(--border-main)] bg-[var(--bg-card)] opacity-75'
                            : 'border-[var(--border-strong)] bg-[var(--bg-card)] hover:-translate-y-1 hover:border-[var(--accent)] hover:bg-[var(--bg-card-hover)]',
                      ].join(' ')}
                    >
                      {/* 3px top category bar */}
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: cat.accent }}
                        className="ui-card-topbar absolute inset-x-0 top-0 z-20 h-[3px]"
                      />

                      {/* Preview board + cost & hotkey badges */}
                      <div className="relative p-2.5 pb-0 sm:p-3.5 sm:pb-0">
                        <CardPreviewBoard
                          ability={ability}
                          fadeBottom
                          interactiveHover
                        />

                        {/* Hotkey indicator (1 / 2) */}
                        <span className="font-mono absolute top-4 left-4 z-20 flex h-6 w-6 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)]/95 text-xs font-bold text-[var(--text-main)] sm:top-5 sm:left-5">
                          {idx + 1}
                        </span>

                        {/* High-contrast energy cost badge */}
                        <span className="font-display absolute top-4 right-4 z-20 inline-flex items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-xs font-extrabold leading-none tabular-nums text-[var(--accent)] sm:top-5 sm:right-5 sm:text-sm">
                          {ability.cost}
                        </span>
                      </div>

                      {/* Card details */}
                      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 pt-2.5 sm:p-4 sm:pt-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <Icon
                              className="h-4.5 w-4.5 shrink-0 text-[var(--text-main)]"
                              strokeWidth={2}
                            />
                            <div className="min-w-0">
                              <span className="flex items-center gap-1.5 font-mono text-[10px] font-medium leading-none text-[var(--text-secondary)]">
                                <span
                                  aria-hidden="true"
                                  style={{ backgroundColor: cat.accent }}
                                  className="h-1.5 w-1.5 rounded-full"
                                />
                                <span>{cat.label}</span>
                              </span>
                              <h3 className="font-display mt-0.5 truncate text-base font-bold tracking-tight text-[var(--text-main)] sm:text-lg">
                                {ability.name}
                              </h3>
                            </div>
                          </div>

                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-[13px]">
                            {ability.description}
                          </p>
                        </div>

                        {/* Interactive action pill + compact meta */}
                        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-main)] pt-2.5">
                          <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                            {targetingLabel} · {limitLabel}
                            {ability.onlyFirstTurns
                              ? ` · Ход ≤ ${ability.onlyFirstTurns}`
                              : ''}
                            {ability.onlyAfterTurn
                              ? ` · Ход > ${ability.onlyAfterTurn}`
                              : ''}
                          </span>

                          {isHovered ? (
                            <span className="font-display inline-flex shrink-0 items-center gap-1 rounded bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-text)]">
                              <Check className="h-3 w-3" strokeWidth={2.6} />
                              Взять себе
                            </span>
                          ) : isOtherHovered ? (
                            <span className="inline-flex shrink-0 items-center rounded border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2 py-1 font-mono text-[10px] text-[var(--text-muted)]">
                              Уйдёт сопернику
                            </span>
                          ) : (
                            <span className="font-display shrink-0 text-[11px] font-bold text-[var(--accent)]">
                              Взять себе
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
                </div>
              </div>
            )
          )}
        </div>

        {/* Footer: Back to match settings with safe-area padding */}
        <div
          style={{
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
          }}
          className="flex items-center justify-between gap-2 border-t border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3.5 pt-3 sm:px-6 sm:py-3"
        >
          <button
            type="button"
            onClick={handleBackClick}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] sm:min-h-0 sm:py-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </button>

          <span className="truncate font-mono text-[10px] text-[var(--text-muted)] sm:text-[11px]">
            {isCompleted ? 'Запуск партии...' : 'Часы после 1-го хода'}
          </span>
        </div>
      </div>
    </section>
  );
}
