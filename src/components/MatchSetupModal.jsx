import { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Flame,
  Infinity as InfinityIcon,
  Layers,
  LayoutGrid,
  Shuffle,
  Swords,
  Timer,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ABILITIES,
  ABILITY_TARGETING_LABELS,
  BOT_PROFILES,
  DECK_MODES,
  GAME_MODES,
  GAME_MODE_CONFIGS,
  OPPONENT_MODES,
  OPPONENT_MODE_CONFIGS,
  getBotProfileById,
} from '../engine/index.js';
import { getAbilityIcon } from '../utils/abilityIcons.js';
import { getBotIcon, getSavedBotId, saveBotId } from '../utils/botIcons.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import {
  TIME_CONTROLS,
  getSavedTimeControlId,
  getTimeControlById,
  saveTimeControlId,
} from '../utils/timeControls.js';
import { Button } from './Button.jsx';
import { CardPreviewBoard } from './CardPreviewBoard.jsx';

const DECK_SIZE = 4;

const OPPONENT_MODE_ORDER = [
  OPPONENT_MODES.BOT,
  OPPONENT_MODES.PASS_AND_PLAY,
];

const MODE_ORDER = [GAME_MODES.TACTICS, GAME_MODES.CHAOS];

function normalizeDeck(initialDeck) {
  const validIds = new Set(ABILITIES.map((ability) => ability.id));
  const targetSize = Math.min(DECK_SIZE, ABILITIES.length);

  if (Array.isArray(initialDeck)) {
    const uniqueValid = [];
    for (const id of initialDeck) {
      if (validIds.has(id) && !uniqueValid.includes(id)) {
        uniqueValid.push(id);
      }
      if (uniqueValid.length === targetSize) {
        break;
      }
    }
    if (uniqueValid.length === targetSize) {
      return uniqueValid;
    }
  }

  return ABILITIES.slice(0, targetSize).map((ability) => ability.id);
}

function pickRandomDeck() {
  const pool = ABILITIES.map((ability) => ability.id);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(DECK_SIZE, pool.length));
}

export function MatchSetupModal({
  initialOpponentMode = OPPONENT_MODES.BOT,
  initialBotId = null,
  initialMode = GAME_MODES.TACTICS,
  initialTimeControlId = null,
  initialDeckMode = DECK_MODES.CUSTOM,
  initialDeck = null,
  canCancel = false,
  onStart,
  onCancel,
}) {
  const [selectedOpponentMode, setSelectedOpponentMode] = useState(
    OPPONENT_MODE_CONFIGS[initialOpponentMode]
      ? initialOpponentMode
      : OPPONENT_MODES.BOT
  );
  const [selectedBotId, setSelectedBotId] = useState(() =>
    getBotProfileById(initialBotId ?? getSavedBotId()).id
  );
  const [selectedMode, setSelectedMode] = useState(
    GAME_MODE_CONFIGS[initialMode] ? initialMode : GAME_MODES.TACTICS
  );
  const [selectedTimeControlId, setSelectedTimeControlId] = useState(() =>
    getTimeControlById(initialTimeControlId ?? getSavedTimeControlId()).id
  );
  const [selectedDeckMode, setSelectedDeckMode] = useState(
    initialDeckMode === DECK_MODES.DRAFT ? DECK_MODES.DRAFT : DECK_MODES.CUSTOM
  );
  const [selectedDeck, setSelectedDeck] = useState(() =>
    normalizeDeck(initialDeck)
  );

  const isDraftMode = selectedDeckMode === DECK_MODES.DRAFT;
  const requiredCount = Math.min(DECK_SIZE, ABILITIES.length);
  const isDeckFull = selectedDeck.length >= requiredCount;
  const canStart = isDraftMode || selectedDeck.length === requiredCount;

  useEffect(() => {
    if (!canCancel || !onCancel) {
      return undefined;
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onCancel();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canCancel, onCancel]);

  const opponentModes = OPPONENT_MODE_ORDER.map(
    (id) => OPPONENT_MODE_CONFIGS[id]
  ).filter(Boolean);
  const modes = MODE_ORDER.map((id) => GAME_MODE_CONFIGS[id]).filter(Boolean);

  const activeOpponentConfig =
    OPPONENT_MODE_CONFIGS[selectedOpponentMode] ??
    OPPONENT_MODE_CONFIGS[OPPONENT_MODES.BOT];
  const activeBotProfile = getBotProfileById(selectedBotId);
  const activeModeConfig =
    GAME_MODE_CONFIGS[selectedMode] ?? GAME_MODE_CONFIGS[GAME_MODES.TACTICS];
  const activeTimeControl = getTimeControlById(selectedTimeControlId);

  function handleToggleCard(abilityId) {
    setSelectedDeck((prev) => {
      if (prev.includes(abilityId)) {
        return prev.filter((id) => id !== abilityId);
      }
      if (prev.length >= requiredCount) {
        return prev;
      }
      return [...prev, abilityId];
    });
  }

  function handleRandomDeck() {
    setSelectedDeck(pickRandomDeck());
  }

  function handleSelectBot(botId) {
    const valid = saveBotId(botId);
    setSelectedBotId(valid);
  }

  function handleSelectTimeControl(tcId) {
    const valid = saveTimeControlId(tcId);
    setSelectedTimeControlId(valid);
  }

  function handleSubmit() {
    if (!canStart) {
      return;
    }
    const savedBot = saveBotId(selectedBotId);
    const savedTc = saveTimeControlId(selectedTimeControlId);
    onStart({
      opponentMode: selectedOpponentMode,
      botId: savedBot,
      mode: selectedMode,
      timeControlId: savedTc,
      deckMode: selectedDeckMode,
      deck: [...selectedDeck],
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-setup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0d10]/85 p-0 backdrop-blur-sm sm:p-4 md:p-6"
    >
      <div className="flex h-[100dvh] w-full max-w-6xl flex-col overflow-hidden rounded-none border-[#343440] bg-[#16161a] shadow-2xl shadow-black/75 sm:h-auto sm:max-h-[94dvh] sm:rounded-2xl sm:border">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#2c2c35] bg-[#1e1e24] px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <span className="font-mono text-[10px] font-semibold tracking-widest text-[#26c2a3] uppercase sm:text-[11px]">
              Настройка партии
            </span>
            <h2
              id="match-setup-title"
              className="font-display mt-0.5 truncate text-base font-extrabold tracking-tight text-white sm:text-xl"
            >
              Соперник, режим и колода
            </h2>
          </div>

          {canCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Закрыть настройку"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#2c2c35] bg-[#121215] text-[#9ca3af] transition-colors hover:border-[#3d3d4a] hover:text-white sm:h-8 sm:w-8"
            >
              <X className="h-4.5 w-4.5 sm:h-4 sm:w-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3.5 py-4 sm:gap-5 sm:px-6 sm:py-5">
          {/* Row: Opponent + Energy Mode side by side on wide screens */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {/* 1. Opponent format */}
            <section aria-labelledby="setup-opponent-heading" className="flex flex-col gap-2.5">
              <h3
                id="setup-opponent-heading"
                className="font-mono text-xs font-semibold tracking-wider text-[#9ca3af] uppercase"
              >
                1. Соперник
              </h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {opponentModes.map((opponentConfig) => {
                  const isSelected = selectedOpponentMode === opponentConfig.id;
                  const Icon = opponentConfig.id === OPPONENT_MODES.BOT ? Bot : Users;

                  return (
                    <button
                      key={opponentConfig.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedOpponentMode(opponentConfig.id)}
                      className={[
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                        isSelected
                          ? 'border-[#26c2a3] bg-[#26c2a3]/12 shadow-sm shadow-[#26c2a3]/15'
                          : 'border-[#2c2c35] bg-[#1e1e24] hover:border-[#3d3d4a] hover:bg-[#24242d]',
                      ].join(' ')}
                    >
                      <span
                        className={[
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                          isSelected
                            ? 'bg-[#26c2a3] text-[#071b17]'
                            : 'bg-[#121215] text-[#b4bac6]',
                        ].join(' ')}
                      >
                        <Icon className="h-5 w-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-white">
                            {opponentConfig.name}
                          </span>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-[#26c2a3]" strokeWidth={2.6} />
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#a8afbd]">
                          {opponentConfig.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Energy mode */}
            <section aria-labelledby="setup-mode-heading" className="flex flex-col gap-2.5">
              <h3
                id="setup-mode-heading"
                className="font-mono text-xs font-semibold tracking-wider text-[#9ca3af] uppercase"
              >
                2. Режим энергии
              </h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {modes.map((modeConfig) => {
                  const isSelected = selectedMode === modeConfig.id;
                  const isChaos = modeConfig.id === GAME_MODES.CHAOS;
                  const Icon = isChaos ? Flame : Swords;

                  return (
                    <button
                      key={modeConfig.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedMode(modeConfig.id)}
                      className={[
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                        isSelected
                          ? 'border-[#26c2a3] bg-[#26c2a3]/12 shadow-sm shadow-[#26c2a3]/15'
                          : 'border-[#2c2c35] bg-[#1e1e24] hover:border-[#3d3d4a] hover:bg-[#24242d]',
                      ].join(' ')}
                    >
                      <span
                        className={[
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                          isSelected
                            ? 'bg-[#26c2a3] text-[#071b17]'
                            : 'bg-[#121215] text-[#b4bac6]',
                        ].join(' ')}
                      >
                        <Icon className="h-5 w-5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-white">
                            {modeConfig.name}
                          </span>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-[#26c2a3]" strokeWidth={2.6} />
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#a8afbd]">
                          {modeConfig.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Bot character picker (only visible in Bot mode) */}
          {selectedOpponentMode === OPPONENT_MODES.BOT && (
            <section aria-labelledby="setup-bot-heading" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="setup-bot-heading"
                  className="font-mono text-xs font-semibold tracking-wider text-[#9ca3af] uppercase"
                >
                  Выберите соперника-бота
                </h3>
                <span className="font-mono text-[11px] text-[#7c8392]">
                  Каждый бот играет своей колодой и стилем
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {BOT_PROFILES.map((bot) => {
                  const isSelected = bot.id === selectedBotId;
                  const BotIcon = getBotIcon(bot.icon);

                  return (
                    <button
                      key={bot.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectBot(bot.id)}
                      style={{
                        backgroundImage: isSelected
                          ? `linear-gradient(180deg, ${bot.accent}24 0%, rgba(30,30,36,0) 70%)`
                          : `linear-gradient(180deg, ${bot.accent}10 0%, rgba(30,30,36,0) 58%)`,
                        borderColor: isSelected ? bot.accent : undefined,
                        boxShadow: isSelected
                          ? `0 8px 22px -8px ${bot.accent}66`
                          : undefined,
                      }}
                      className={[
                        'relative flex cursor-pointer flex-col justify-between gap-2 overflow-hidden rounded-xl border p-3.5 pt-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                        isSelected
                          ? 'bg-[#22222c]'
                          : 'border-[#2c2c35] bg-[#1e1e24] hover:border-[#3d3d4a] hover:bg-[#23232c]',
                      ].join(' ')}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: bot.accent,
                          opacity: isSelected ? 1 : 0.65,
                        }}
                        className="absolute inset-x-0 top-0 h-[3px]"
                      />

                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            style={{
                              backgroundColor: isSelected
                                ? bot.accent
                                : `${bot.accent}22`,
                              color: isSelected ? '#091110' : bot.accent,
                            }}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                          >
                            <BotIcon className="h-4.5 w-4.5" strokeWidth={2.2} />
                          </span>
                          <div className="min-w-0">
                            <span className="font-display block truncate text-sm font-extrabold text-white">
                              {bot.name}
                            </span>
                            <span
                              style={{ color: bot.accent }}
                              className="block truncate font-mono text-[10px] font-semibold uppercase"
                            >
                              {bot.role}
                            </span>
                          </div>
                        </div>

                        <span className="font-display shrink-0 rounded-md border border-[#343442] bg-[#121215] px-2 py-0.5 text-xs font-extrabold text-white">
                          {bot.rating}
                        </span>
                      </div>

                      <p className="line-clamp-2 text-xs leading-snug text-[#b4bac6]">
                        {bot.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Time Control Picker (applies to both Bot and Pass & Play) */}
          <section aria-labelledby="setup-time-heading" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="setup-time-heading"
                className="font-mono text-xs font-semibold tracking-wider text-[#9ca3af] uppercase"
              >
                3. Контроль времени
              </h3>
              <span className="font-mono text-[11px] text-[#7c8392]">
                Часы запускаются после первого хода белых
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {TIME_CONTROLS.map((tc) => {
                const isSelected = tc.id === selectedTimeControlId;
                const TimeIcon =
                  tc.id === '1+0'
                    ? Zap
                    : tc.id === '3+2'
                      ? Clock
                      : tc.id === '5+0'
                        ? Timer
                        : InfinityIcon;

                return (
                  <button
                    key={tc.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectTimeControl(tc.id)}
                    className={[
                      'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                      isSelected
                        ? 'border-[#26c2a3] bg-[#26c2a3]/12 shadow-sm shadow-[#26c2a3]/15'
                        : 'border-[#2c2c35] bg-[#1e1e24] hover:border-[#3d3d4a] hover:bg-[#24242d]',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        isSelected
                          ? 'bg-[#26c2a3] text-[#071b17]'
                          : 'bg-[#121215] text-[#b4bac6]',
                      ].join(' ')}
                    >
                      <TimeIcon className="h-4 w-4" strokeWidth={2.2} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display truncate text-sm font-extrabold text-white">
                          {tc.label}
                        </span>
                        <span
                          className={`shrink-0 font-mono text-[10px] font-semibold uppercase ${
                            isSelected ? 'text-[#26c2a3]' : 'text-[#7c8392]'
                          }`}
                        >
                          {tc.category}
                        </span>
                      </div>
                      <span className="mt-0.5 block truncate font-mono text-[11px] text-[#9ca3af]">
                        {tc.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Deck mode switcher (Custom Deck vs Draft) + builder */}
          <section aria-labelledby="setup-deck-heading" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3
                  id="setup-deck-heading"
                  className="font-mono text-xs font-semibold tracking-wider text-[#9ca3af] uppercase"
                >
                  4. Колода
                </h3>

                {/* 2-tab switcher: Custom Deck vs Draft */}
                <div
                  role="tablist"
                  aria-label="Способ сборки колоды"
                  className="inline-flex rounded-lg border border-[#2c2c35] bg-[#121215] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isDraftMode}
                    onClick={() => setSelectedDeckMode(DECK_MODES.CUSTOM)}
                    className={[
                      'font-display inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition-colors',
                      !isDraftMode
                        ? 'bg-[#26c2a3] text-[#071b17] shadow-sm'
                        : 'text-[#9ca3af] hover:text-white',
                    ].join(' ')}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Своя колода
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isDraftMode}
                    onClick={() => setSelectedDeckMode(DECK_MODES.DRAFT)}
                    className={[
                      'font-display inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition-colors',
                      isDraftMode
                        ? 'bg-[#26c2a3] text-[#071b17] shadow-sm'
                        : 'text-[#9ca3af] hover:text-white',
                    ].join(' ')}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Драфт
                  </button>
                </div>

                {!isDraftMode && (
                  <span
                    className={[
                      'font-display rounded-md px-2 py-0.5 text-xs font-extrabold',
                      canStart
                        ? 'bg-[#26c2a3] text-[#071b17]'
                        : 'bg-[#1e1e24] text-[#9ca3af]',
                    ].join(' ')}
                  >
                    {selectedDeck.length} / {requiredCount}
                  </span>
                )}
              </div>

              {!isDraftMode && (
                <button
                  type="button"
                  onClick={handleRandomDeck}
                  className="font-display inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#343440] bg-[#1e1e24] px-3 text-xs font-bold text-[#f3f4f6] transition-colors hover:border-[#26c2a3] hover:text-[#26c2a3]"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Случайные 4
                </button>
              )}
            </div>

            {isDraftMode ? (
              <div className="flex items-start gap-3.5 rounded-xl border border-[#26c2a3]/45 bg-[#1e1e24] p-4 shadow-sm shadow-[#26c2a3]/10">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#26c2a3]/15 text-[#26c2a3]">
                  <Layers className="h-5 w-5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold text-white">
                    Драфт из 4 раундов
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#b4bac6]">
                    4 раунда выбора: из двух случайных карт одну забираете себе, вторую отдаёте сопернику.{' '}
                    {selectedOpponentMode === OPPONENT_MODES.BOT
                      ? 'Бот сыграет именно теми 4 картами, которые вы ему отдадите.'
                      : 'В Pass & Play игроки выбирают по очереди: Белые, Чёрные, Белые, Чёрные.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-4">
              {ABILITIES.map((ability) => {
                const selectionIndex = selectedDeck.indexOf(ability.id);
                const isSelected = selectionIndex !== -1;
                const isLocked = !isSelected && isDeckFull;
                const Icon = getAbilityIcon(ability);
                const cat = getCategoryTheme(ability.category);
                const targetingLabel =
                  ABILITY_TARGETING_LABELS[ability.targeting] ?? ability.targeting;
                const limitLabel = ability.maxUsesPerMatch
                  ? `${ability.maxUsesPerMatch} / матч`
                  : 'Без лимита';

                return (
                  <button
                    key={ability.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isLocked}
                    onClick={() => handleToggleCard(ability.id)}
                    style={{
                      backgroundImage: isSelected ? cat.gradientReady : cat.gradientMuted,
                      borderColor: isSelected ? cat.accent : undefined,
                      boxShadow: isSelected ? `0 8px 22px -6px ${cat.glow}` : undefined,
                      '--card-accent': cat.accent,
                      '--card-accent-soft': cat.accentSoft,
                      '--card-glow': cat.glow,
                    }}
                    className={[
                      'group relative flex flex-col justify-between overflow-hidden rounded-xl border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                      isSelected
                        ? 'cursor-pointer bg-[#22222b]'
                        : isLocked
                          ? 'cursor-not-allowed border-[#2c2c35] bg-[#191920]'
                          : 'tactical-card-ready cursor-pointer border-[#32323d] bg-[#1e1e24]',
                    ].join(' ')}
                  >
                    {/* Top category strip */}
                    <span
                      aria-hidden="true"
                      style={{
                        backgroundColor: cat.accent,
                        opacity: isSelected ? 1 : isLocked ? 0.5 : 0.85,
                      }}
                      className="absolute inset-x-0 top-0 z-20 h-[3px]"
                    />

                    {/* Mini board preview */}
                    <div className="relative p-2 pb-0">
                      <CardPreviewBoard
                        ability={ability}
                        fadeBottom
                        interactiveHover={!isLocked}
                      />

                      {isSelected && (
                        <span
                          style={{ backgroundColor: cat.badgeBg, color: cat.badgeText }}
                          className="font-display absolute top-3.5 left-3.5 z-20 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold shadow-md"
                        >
                          #{selectionIndex + 1}
                        </span>
                      )}

                      <span
                        style={
                          isSelected || !isLocked
                            ? { backgroundColor: cat.badgeBg, color: cat.badgeText }
                            : undefined
                        }
                        className={[
                          'font-display absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-xs font-extrabold shadow-md',
                          isLocked
                            ? 'border border-[#383846] bg-[#24242d] text-[#d1d5db]'
                            : '',
                        ].join(' ')}
                      >
                        <Zap className="h-3 w-3" />
                        {ability.cost}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-3 pt-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            style={{
                              backgroundColor: isSelected ? cat.badgeBg : cat.iconBg,
                              color: isSelected ? cat.badgeText : cat.accent,
                            }}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                          >
                            <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </span>
                          <div className="min-w-0">
                            <span
                              style={{ color: cat.accent }}
                              className="block font-mono text-[9px] font-bold leading-none tracking-wider uppercase"
                            >
                              {cat.label}
                            </span>
                            <span className="font-display mt-0.5 block truncate text-[13px] font-extrabold text-white">
                              {ability.name}
                            </span>
                          </div>
                        </div>

                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[#b8beca]">
                          {ability.description}
                        </p>
                      </div>

                      <span className="font-mono text-[10px] text-[#7c8392]">
                        {targetingLabel} · {limitLabel}
                        {ability.onlyFirstTurns
                          ? ` · Ход ≤ ${ability.onlyFirstTurns}`
                          : ''}
                        {ability.onlyAfterTurn
                          ? ` · Ход > ${ability.onlyAfterTurn}`
                          : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Footer with safe-area padding & 44px CTA */}
        <div
          style={{
            paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom, 0px))',
          }}
          className="sticky bottom-0 z-30 flex shrink-0 flex-col justify-between gap-2.5 border-t border-[#2c2c35] bg-[#1e1e24]/98 px-4 pt-3 backdrop-blur-md sm:flex-row sm:items-center sm:px-6 sm:py-3.5"
        >
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#9ca3af] sm:gap-2 sm:text-xs">
            <span className="text-white">
              {selectedOpponentMode === OPPONENT_MODES.BOT
                ? `${activeBotProfile.name} (${activeBotProfile.rating})`
                : 'Pass & Play'}
            </span>
            <span className="text-[#4b5563]">·</span>
            <span className="text-white">{activeModeConfig?.name}</span>
            <span className="text-[#4b5563]">·</span>
            <span className="text-white">{activeTimeControl.label}</span>
            <span className="text-[#4b5563]">·</span>
            <span className={canStart ? 'text-[#26c2a3]' : ''}>
              {isDraftMode
                ? 'Драфт (4 раунда)'
                : canStart
                  ? `Готово (${selectedDeck.length}/${requiredCount})`
                  : `Ещё ${requiredCount - selectedDeck.length}`}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            {canCancel && onCancel && (
              <Button
                variant="secondary"
                size="md"
                onClick={onCancel}
                className="min-h-[44px] sm:min-h-0"
              >
                Отмена
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              disabled={!canStart}
              onClick={handleSubmit}
              className="min-h-[44px] flex-1 sm:flex-none"
            >
              {isDraftMode ? 'Начать драфт' : 'Начать партию'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
