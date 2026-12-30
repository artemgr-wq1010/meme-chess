import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  Check,
  Clock,
  Flame,
  Globe,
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
  const navigate = useNavigate();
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
      onClick={() => {
        if (canCancel && onCancel) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-0 sm:p-4 sm:backdrop-blur-xs md:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="h-viewport flex w-full max-w-6xl flex-col overflow-hidden rounded-none border-[var(--border-main)] bg-[var(--bg-main)] shadow-2xl shadow-black/60 sm:h-auto sm:max-h-[94dvh] sm:rounded-lg sm:border"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-main)] bg-[var(--bg-card)] px-4 py-3.5 sm:px-6 sm:py-4">
          <h2
            id="match-setup-title"
            className="font-display truncate text-lg font-extrabold tracking-tight text-[var(--text-main)] sm:text-xl"
          >
            Настройка партии
          </h2>

          {canCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Закрыть настройку"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-main)] sm:h-8 sm:w-8"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain touch-pan-y px-3.5 py-4 [-webkit-overflow-scrolling:touch] sm:px-6 sm:py-5">
          {/* Row: Opponent + Energy Mode side by side on wide screens */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.35fr_1fr]">
            {/* 1. Opponent format */}
            <section aria-labelledby="setup-opponent-heading" className="flex flex-col gap-2.5">
              <h3
                id="setup-opponent-heading"
                className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]"
              >
                1. Соперник
              </h3>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
                        'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                      ].join(' ')}
                    >
                      <Icon
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                        }`}
                        strokeWidth={1.9}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[var(--text-main)]">
                            {opponentConfig.name}
                          </span>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={2.5} />
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {opponentConfig.description}
                        </p>
                      </div>
                    </button>
                  );
                })}

                {/* 3rd option: Online Lobby */}
                <button
                  type="button"
                  onClick={() => navigate('/online')}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-card-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <Globe
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]"
                    strokeWidth={1.9}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[var(--text-main)]">
                        Онлайн
                      </span>
                      <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent)]">
                        PvP
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Поиск соперника на рейтинг или приватная комната по коду.
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* 2. Energy mode */}
            <section aria-labelledby="setup-mode-heading" className="flex flex-col gap-2.5">
              <h3
                id="setup-mode-heading"
                className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]"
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
                        'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                      ].join(' ')}
                    >
                      <Icon
                        className={`mt-0.5 h-5 w-5 shrink-0 ${
                          isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                        }`}
                        strokeWidth={1.9}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[var(--text-main)]">
                            {modeConfig.name}
                          </span>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={2.5} />
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                  className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]"
                >
                  Профиль бота
                </h3>
                <span className="text-xs text-[var(--text-muted)]">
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
                      className={[
                        'relative flex cursor-pointer flex-col justify-between gap-2 overflow-hidden rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                      ].join(' ')}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <BotIcon
                            className={`h-4.5 w-4.5 shrink-0 ${
                              isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                            }`}
                            strokeWidth={2}
                          />
                          <div className="min-w-0">
                            <span className="font-display block truncate text-sm font-bold text-[var(--text-main)]">
                              {bot.name}
                            </span>
                            <span className="block truncate font-mono text-[10px] text-[var(--text-muted)]">
                              {bot.role}
                            </span>
                          </div>
                        </div>

                        <span className="font-mono shrink-0 rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-main)]">
                          {bot.rating}
                        </span>
                      </div>

                      <p className="line-clamp-2 text-xs leading-snug text-[var(--text-secondary)]">
                        {bot.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Time Control Picker */}
          <section aria-labelledby="setup-time-heading" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="setup-time-heading"
                className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]"
              >
                3. Контроль времени
              </h3>
              <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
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
                      'flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                    ].join(' ')}
                  >
                    <TimeIcon
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                      }`}
                      strokeWidth={2}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display truncate text-sm font-bold text-[var(--text-main)]">
                          {tc.label}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                          {tc.category}
                        </span>
                      </div>
                      <span className="mt-0.5 block truncate font-mono text-[11px] text-[var(--text-secondary)]">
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
                  className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]"
                >
                  4. Колода
                </h3>

                {/* 2-tab switcher */}
                <div
                  role="tablist"
                  aria-label="Способ сборки колоды"
                  className="inline-flex rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isDraftMode}
                    onClick={() => setSelectedDeckMode(DECK_MODES.CUSTOM)}
                    className={[
                      'font-display inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1 text-xs font-bold transition-colors',
                      !isDraftMode
                        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]',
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
                      'font-display inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1 text-xs font-bold transition-colors',
                      isDraftMode
                        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]',
                    ].join(' ')}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Драфт
                  </button>
                </div>

                {!isDraftMode && (
                  <span
                    className={[
                      'font-mono rounded px-2 py-0.5 text-xs font-bold',
                      canStart
                        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                        : 'border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)]',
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
                  className="font-display inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
                >
                  <Shuffle className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Случайные 4
                </button>
              )}
            </div>

            {isDraftMode ? (
              <div className="flex items-start gap-3 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] p-4">
                <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" strokeWidth={1.9} />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--text-main)]">
                    Драфт из 4 раундов
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                      style={{ backgroundImage: isLocked ? undefined : cat.tint }}
                      className={[
                        'group relative flex flex-col justify-between overflow-hidden rounded-lg border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                        isSelected
                          ? 'ui-accent-glow-sm cursor-pointer border-[var(--accent)] bg-[var(--bg-elevated)]'
                          : isLocked
                            ? 'cursor-not-allowed border-[var(--border-main)] bg-[var(--bg-card-disabled)]'
                            : 'tactical-card-ready cursor-pointer border-[var(--border-main)] bg-[var(--bg-card)]',
                      ].join(' ')}
                    >
                      {/* 3px top category strip */}
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: cat.accent,
                          opacity: isSelected ? 1 : isLocked ? 0.45 : 0.9,
                        }}
                        className="ui-card-topbar absolute inset-x-0 top-0 z-20 h-[3px]"
                      />

                      {/* Mini board preview */}
                      <div className="relative p-2 pb-0">
                        <CardPreviewBoard
                          ability={ability}
                          fadeBottom
                          interactiveHover={!isLocked}
                        />

                        {isSelected && (
                          <span className="font-display absolute top-3.5 left-3.5 z-20 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-text)] shadow">
                            #{selectionIndex + 1}
                          </span>
                        )}

                        <span
                          className={[
                            'font-display absolute top-3.5 right-3.5 z-20 inline-flex items-center justify-center rounded border px-2 py-0.5 text-xs font-extrabold tabular-nums shadow',
                            isSelected
                              ? 'border-[var(--accent)]/70 bg-[var(--bg-sidebar)] text-[var(--accent)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-sidebar)] text-[var(--text-main)]',
                          ].join(' ')}
                        >
                          {ability.cost}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-2 p-3 pt-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isSelected ? 'text-[var(--text-main)]' : 'text-[var(--text-secondary)]'
                              }`}
                              strokeWidth={2}
                            />
                            <div className="min-w-0">
                              <span className="flex items-center gap-1 font-mono text-[9px] font-medium leading-none text-[var(--text-secondary)]">
                                <span
                                  aria-hidden="true"
                                  style={{ backgroundColor: cat.accent }}
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                />
                                <span>{cat.label}</span>
                              </span>
                              <span className="font-display mt-0.5 block truncate text-[13px] font-bold text-[var(--text-main)]">
                                {ability.name}
                              </span>
                            </div>
                          </div>

                          <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
                            {ability.description}
                          </p>
                        </div>

                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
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
          className="sticky bottom-0 z-30 flex shrink-0 flex-col justify-between gap-2.5 border-t border-[var(--border-main)] bg-[var(--bg-card)] px-4 pt-3 sm:flex-row sm:items-center sm:px-6 sm:py-3.5"
        >
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[var(--text-secondary)] sm:gap-2 sm:text-xs">
            <span className="text-[var(--text-main)]">
              {selectedOpponentMode === OPPONENT_MODES.BOT
                ? `${activeBotProfile.name} (${activeBotProfile.rating})`
                : 'Pass & Play'}
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-main)]">{activeModeConfig?.name}</span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-main)]">{activeTimeControl.label}</span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className={canStart ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}>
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
