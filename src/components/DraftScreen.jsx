import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Clock,
  Layers,
  Swords,
  User,
  Zap,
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
          style={
            botProfile
              ? {
                  backgroundColor: `${botProfile.accent}22`,
                  borderColor: `${botProfile.accent}70`,
                  color: botProfile.accent,
                }
              : undefined
          }
          className={[
            'flex h-5 w-5 shrink-0 items-center justify-center rounded border',
            !botProfile && color === COLORS.WHITE
              ? 'border-[#d8dee9]/60 bg-[#eceff4] text-[#16161a]'
              : !botProfile
                ? 'border-[#3d3d4a] bg-[#121215] text-[#e5e7eb]'
                : '',
          ].join(' ')}
        >
          <AvatarIcon className="h-3 w-3" strokeWidth={2.2} />
        </span>
        <span className="font-display truncate text-xs font-extrabold text-white">
          {label}
        </span>
        <span className="font-mono text-[10px] font-semibold text-[#7c8392]">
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
                className="flex h-7 w-7 items-center justify-center rounded-md border border-dashed border-[#343440] bg-[#121215]/90 sm:h-10 sm:w-10 sm:rounded-lg"
              >
                <span className="font-mono text-[9px] text-[#4b5563] sm:text-[10px]">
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
              style={{
                backgroundColor: cat.iconBg,
                borderColor: cat.accent,
                boxShadow: `0 0 10px -2px ${cat.glow}`,
              }}
              className="animate-piece-spawn relative flex h-7 w-7 items-center justify-center rounded-md border sm:h-10 sm:w-10 sm:rounded-lg"
            >
              <Icon
                style={{ color: cat.accent }}
                className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5"
                strokeWidth={2.2}
              />
              <span
                style={{ backgroundColor: cat.badgeBg, color: cat.badgeText }}
                className="font-display absolute -top-1 -right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded px-0.5 text-[8px] font-extrabold leading-none shadow sm:h-4 sm:min-w-4 sm:text-[9px]"
              >
                {card.cost}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SummaryDeckColumn({ title, cards, color, botProfile = null }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[#2c2c35] bg-[#121215] p-3">
      <div className="flex items-center justify-between gap-2 border-b border-[#2c2c35] pb-2">
        <span className="font-display text-sm font-extrabold text-white">
          {title}
        </span>
        <span
          style={botProfile ? { color: botProfile.accent } : undefined}
          className={`font-mono text-[10px] font-bold uppercase ${
            !botProfile
              ? color === COLORS.WHITE
                ? 'text-[#26c2a3]'
                : 'text-[#9ca3af]'
              : ''
          }`}
        >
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
              style={{
                borderColor: cat.accentSoft,
                backgroundImage: cat.gradientMuted,
              }}
              className="flex items-center justify-between gap-2 rounded-lg border bg-[#1e1e24] px-2.5 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  style={{ backgroundColor: cat.iconBg, color: cat.accent }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <span className="font-display block truncate text-xs font-extrabold text-white">
                    {card.name}
                  </span>
                  <span
                    style={{ color: cat.accent }}
                    className="block font-mono text-[9px] font-bold uppercase"
                  >
                    {cat.label}
                  </span>
                </div>
              </div>

              <span
                style={{ backgroundColor: cat.badgeBg, color: cat.badgeText }}
                className="font-display inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-extrabold"
              >
                <Zap className="h-2.5 w-2.5" />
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
}) {
  const [roundIndex, setRoundIndex] = useState(0);
  const [whiteCards, setWhiteCards] = useState([]);
  const [blackCards, setBlackCards] = useState([]);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [isCompleted, setIsCompleted] = useState(false);

  const launchTimerRef = useRef(null);
  const completedRef = useRef(false);

  const isBotMatch = opponentMode === OPPONENT_MODES.BOT;
  const totalRounds = Math.min(DRAFT_ROUNDS, pairs.length);
  const currentPair = !isCompleted ? pairs[roundIndex] ?? null : null;
  const pickerColor = getDraftPickerColor(roundIndex, opponentMode);
  const isWhitePicking = pickerColor === COLORS.WHITE;

  const whiteLabel = isBotMatch ? 'Вы' : 'Белые';
  const blackLabel = isBotMatch ? botProfile?.name ?? 'Бот' : 'Чёрные';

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
      if (isCompleted || !currentPair) {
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

      setWhiteCards(nextWhite);
      setBlackCards(nextBlack);

      if (roundIndex + 1 >= totalRounds) {
        setIsCompleted(true);
        launchTimerRef.current = window.setTimeout(() => {
          triggerLaunch(nextWhite, nextBlack);
        }, AUTO_LAUNCH_DELAY_MS);
      } else {
        setRoundIndex((prev) => prev + 1);
      }
    },
    [
      isCompleted,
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
    if (isCompleted || !currentPair) {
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
      <div className="flex flex-col overflow-hidden rounded-2xl border border-[#343440] bg-[#1e1e24] shadow-2xl shadow-black/70">
        {/* Top bar: Round progress, active picker badge, and live 4+4 deck slots */}
        <div className="flex flex-col gap-3.5 border-b border-[#2c2c35] bg-[#18181f] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#26c2a3]/18 text-[#26c2a3]">
                <Layers className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <span className="font-display text-sm font-extrabold tracking-tight text-white sm:text-base">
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
                          ? 'w-5 bg-[#26c2a3]'
                          : isCurrent
                            ? 'w-7 bg-white'
                            : 'w-4 bg-[#2c2c35]',
                      ].join(' ')}
                    />
                  );
                })}
              </div>
            </div>

            {/* Active match meta pills */}
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#9ca3af]">
              {modeConfig && (
                <span className="rounded bg-[#26c2a3]/14 px-2 py-0.5 font-semibold text-[#26c2a3]">
                  {modeConfig.name}
                </span>
              )}
              {timeControl && (
                <span className="inline-flex items-center gap-1 rounded border border-[#2c2c35] bg-[#121215] px-2 py-0.5 font-semibold text-[#d1d5db]">
                  <Clock className="h-2.5 w-2.5 text-[#9ca3af]" />
                  {timeControl.label}
                </span>
              )}
            </div>
          </div>

          {/* Prominent picker banner */}
          {!isCompleted && (
            <div
              className={[
                'flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 transition-colors',
                isWhitePicking
                  ? 'border-[#26c2a3]/60 bg-[#26c2a3]/12'
                  : 'border-[#f59e0b]/60 bg-[#f59e0b]/12',
              ].join(' ')}
            >
              <div className="flex items-center gap-2">
                <span
                  className={[
                    'h-2.5 w-2.5 rounded-full',
                    isWhitePicking ? 'bg-[#26c2a3]' : 'bg-[#f59e0b]',
                  ].join(' ')}
                />
                <span className="font-display text-xs font-extrabold text-white sm:text-sm">
                  {isBotMatch
                    ? 'Ваш выбор — заберите 1 карту, вторая уйдёт боту'
                    : isWhitePicking
                      ? 'Выбирают белые'
                      : 'Выбирают чёрные'}
                </span>
              </div>

              <span className="hidden font-mono text-[11px] text-[#9ca3af] sm:inline">
                Клавиши 1 или 2
              </span>
            </div>
          )}

          {/* Live 4 vs 4 deck slots */}
          <div className="flex items-center justify-between gap-3 pt-0.5">
            <DeckSlotRow
              label={whiteLabel}
              color={COLORS.WHITE}
              cards={whiteCards}
              align="left"
            />
            <span className="font-display shrink-0 text-xs font-extrabold text-[#4b5563]">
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
              <div className="text-center">
                <span className="font-mono text-[11px] font-semibold tracking-widest text-[#26c2a3] uppercase">
                  Колоды собраны
                </span>
                <h2 className="font-display mt-1 text-lg font-extrabold text-white sm:text-xl">
                  {whiteLabel} против {blackLabel}
                </h2>
              </div>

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
                  botProfile={botProfile}
                />
              </div>

              <div className="flex justify-center pt-1">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => triggerLaunch(whiteCards, blackCards)}
                  className="w-full sm:w-auto sm:min-w-[220px]"
                >
                  <Swords className="h-4.5 w-4.5" />
                  В бой!
                </Button>
              </div>
            </div>
          ) : (
            currentPair && (
              <div
                key={`draft-round-${roundIndex}`}
                className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5"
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

                  const isHovered = hoveredIndex === idx;
                  const isOtherHovered =
                    hoveredIndex !== null && hoveredIndex !== idx;

                  return (
                    <button
                      key={ability.id}
                      type="button"
                      onClick={() => handlePick(idx)}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() =>
                        setHoveredIndex((prev) => (prev === idx ? null : prev))
                      }
                      onFocus={() => setHoveredIndex(idx)}
                      onBlur={() =>
                        setHoveredIndex((prev) => (prev === idx ? null : prev))
                      }
                      style={{
                        backgroundImage: cat.gradientReady,
                        borderColor: isHovered ? cat.accent : cat.accentSoft,
                        boxShadow: isHovered
                          ? `0 18px 38px -10px ${cat.glow}, 0 0 0 1px ${cat.accent}`
                          : undefined,
                      }}
                      className={[
                        'group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-[#191921] text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                        isHovered
                          ? '-translate-y-1.5 scale-[1.01]'
                          : isOtherHovered
                            ? 'scale-[0.985] opacity-70'
                            : 'hover:-translate-y-1',
                      ].join(' ')}
                    >
                      {/* Top category bar */}
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: cat.accent }}
                        className="absolute inset-x-0 top-0 z-20 h-[3.5px]"
                      />

                      {/* Preview board + cost & hotkey badges */}
                      <div className="relative p-2.5 pb-0 sm:p-3.5 sm:pb-0">
                        <CardPreviewBoard
                          ability={ability}
                          fadeBottom
                          interactiveHover
                        />

                        {/* Hotkey indicator (1 / 2) */}
                        <span className="font-mono absolute top-4 left-4 z-20 flex h-6 w-6 items-center justify-center rounded-md border border-[#3d3d4a] bg-[#121215]/90 text-xs font-bold text-[#e5e7eb] shadow-md sm:top-5 sm:left-5">
                          {idx + 1}
                        </span>

                        {/* High-contrast energy cost badge */}
                        <span
                          style={{
                            backgroundColor: cat.badgeBg,
                            color: cat.badgeText,
                          }}
                          className="font-display absolute top-4 right-4 z-20 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold leading-none shadow-lg shadow-black/50 sm:top-5 sm:right-5 sm:text-sm"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          {ability.cost}
                        </span>
                      </div>

                      {/* Card details */}
                      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 pt-2.5 sm:p-4 sm:pt-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span
                              style={{
                                backgroundColor: cat.iconBg,
                                color: cat.accent,
                              }}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9"
                            >
                              <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" strokeWidth={2.2} />
                            </span>
                            <div className="min-w-0">
                              <span
                                style={{ color: cat.accent }}
                                className="block font-mono text-[10px] font-bold leading-none tracking-wider uppercase"
                              >
                                {cat.label}
                              </span>
                              <h3 className="font-display mt-0.5 truncate text-base font-extrabold tracking-tight text-white sm:text-lg">
                                {ability.name}
                              </h3>
                            </div>
                          </div>

                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#c2c7d1] sm:text-[13px]">
                            {ability.description}
                          </p>
                        </div>

                        {/* Interactive action pill + compact meta */}
                        <div className="flex items-center justify-between gap-2 border-t border-[#2c2c35]/80 pt-2.5">
                          <span className="truncate font-mono text-[10px] text-[#8b92a1]">
                            {targetingLabel} · {limitLabel}
                            {ability.onlyFirstTurns
                              ? ` · Ход ≤ ${ability.onlyFirstTurns}`
                              : ''}
                            {ability.onlyAfterTurn
                              ? ` · Ход > ${ability.onlyAfterTurn}`
                              : ''}
                          </span>

                          {isHovered ? (
                            <span
                              style={{
                                backgroundColor: cat.badgeBg,
                                color: cat.badgeText,
                              }}
                              className="font-display inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold shadow-sm"
                            >
                              <Check className="h-3 w-3" strokeWidth={2.8} />
                              Взять себе
                            </span>
                          ) : isOtherHovered ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#3d3d4a] bg-[#121215] px-2 py-1 font-mono text-[10px] font-semibold text-[#9ca3af]">
                              <ArrowRight className="h-3 w-3" />
                              Уйдёт сопернику
                            </span>
                          ) : (
                            <span
                              style={{ color: cat.accent }}
                              className="font-display shrink-0 text-[11px] font-extrabold"
                            >
                              Взять себе
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          )}
        </div>

        {/* Footer: Back to match settings with safe-area padding */}
        <div
          style={{
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))',
          }}
          className="flex items-center justify-between gap-2 border-t border-[#2c2c35] bg-[#16161b] px-3.5 pt-3 sm:px-6 sm:py-3"
        >
          <button
            type="button"
            onClick={handleBackClick}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#1e1e24] px-3.5 py-2 text-xs font-semibold text-[#b8beca] transition-colors hover:border-[#3d3d4a] hover:text-white sm:min-h-0 sm:py-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Назад к настройкам</span>
          </button>

          <span className="truncate font-mono text-[10px] text-[#7c8392] sm:text-[11px]">
            {isCompleted
              ? 'Запуск партии...'
              : 'Часы после 1-го хода'}
          </span>
        </div>
      </div>
    </section>
  );
}
