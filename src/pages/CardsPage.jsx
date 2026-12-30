import { useEffect, useState } from 'react';
import { Maximize2, Swords, X } from 'lucide-react';
import {
  ABILITIES,
  ABILITY_CATEGORIES,
  ABILITY_TARGETING_LABELS,
} from '../engine/index.js';
import { BOARD_THEMES, useBoardTheme } from '../utils/boardThemes.js';
import { getAbilityIcon } from '../utils/abilityIcons.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import { Button, CardPreviewBoard } from '../components/index.js';

const CATEGORY_FILTERS = [
  { value: 'all', label: 'Все', accent: null },
  ...Object.values(ABILITY_CATEGORIES).map((category) => {
    const theme = getCategoryTheme(category);
    return {
      value: category,
      label: theme.label,
      accent: theme.accent,
    };
  }),
];

function CardDetailModal({ ability, onClose }) {
  const { themeId, theme: boardTheme, setBoardTheme } = useBoardTheme();

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const Icon = getAbilityIcon(ability);
  const cat = getCategoryTheme(ability.category);
  const targetingLabel =
    ABILITY_TARGETING_LABELS[ability.targeting] ?? ability.targeting;
  const limitLabel = ability.maxUsesPerMatch
    ? `${ability.maxUsesPerMatch} за матч`
    : 'Без лимита';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-detail-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-3 sm:p-6 sm:backdrop-blur-xs"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        style={{ backgroundImage: cat.tint }}
        className="max-h-modal relative flex w-full max-w-xl flex-col overflow-y-auto overscroll-contain touch-pan-y rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] shadow-2xl shadow-black/60 [-webkit-overflow-scrolling:touch]"
      >
        <span
          aria-hidden="true"
          style={{ backgroundColor: cat.accent }}
          className="absolute inset-x-0 top-0 h-[3px]"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <Icon className="h-5 w-5 shrink-0 text-[var(--text-main)]" strokeWidth={2} />
            <div>
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: cat.accent }}
                  className="h-1.5 w-1.5 rounded-full"
                />
                <span>{cat.label}</span>
              </span>
              <h2
                id="card-detail-title"
                className="font-display text-xl font-extrabold tracking-tight text-[var(--text-main)]"
              >
                {ability.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-display inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-xs font-extrabold tabular-nums text-[var(--accent)]">
              {ability.cost} ЭН
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно карты"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-main)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Enlarged crisp preview board */}
        <div className="px-5 py-2">
          <CardPreviewBoard
            ability={ability}
            boardTheme={boardTheme}
            fadeBottom={false}
            interactiveHover={false}
            size="modal"
          />

          {/* Quick theme preview switcher */}
          <div className="mt-2.5 flex items-center justify-end gap-1.5">
            {BOARD_THEMES.map((option) => {
              const isSelected = option.id === themeId;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setBoardTheme(option.id)}
                  className={[
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-main)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)] hover:text-[var(--text-main)]',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className="grid h-3 w-3 grid-cols-2 grid-rows-2 overflow-hidden rounded-[2px]"
                  >
                    <span style={{ backgroundColor: option.light }} />
                    <span style={{ backgroundColor: option.dark }} />
                    <span style={{ backgroundColor: option.dark }} />
                    <span style={{ backgroundColor: option.light }} />
                  </span>
                  <span>{option.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full description & meta */}
        <div className="flex flex-col gap-4 px-5 pt-2 pb-5">
          <p className="text-sm leading-relaxed text-[var(--text-main)]/90">
            {ability.description}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-main)] pt-4">
            <span className="font-mono text-xs text-[var(--text-secondary)]">
              {targetingLabel} · {limitLabel}
              {ability.onlyFirstTurns
                ? ` · Первые ${ability.onlyFirstTurns} хода`
                : ''}
              {ability.onlyAfterTurn
                ? ` · После ${ability.onlyAfterTurn}-го хода`
                : ''}
            </span>

            <Button to="/play" variant="primary" size="sm">
              <Swords className="h-3.5 w-3.5" />
              Взять в колоду
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CardsPage() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [inspectedAbility, setInspectedAbility] = useState(null);

  const filteredAbilities =
    activeCategory === 'all'
      ? ABILITIES
      : ABILITIES.filter((ability) => ability.category === activeCategory);

  return (
    <section className="flex flex-1 flex-col gap-6 py-2">
      {inspectedAbility && (
        <CardDetailModal
          ability={inspectedAbility}
          onClose={() => setInspectedAbility(null)}
        />
      )}

      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-main)] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-4xl">
            База карт
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
            Все {ABILITIES.length} способностей со схемами действия. Нажмите на карту для увеличенного просмотра.
          </p>
        </div>

        <Button to="/play" variant="primary" size="md" className="w-full sm:w-auto">
          <Swords className="h-4 w-4" />
          Собрать колоду
        </Button>
      </div>

      {/* Warm category filters */}
      <div
        role="tablist"
        aria-label="Фильтр по категории карт"
        className="flex flex-wrap gap-2"
      >
        {CATEGORY_FILTERS.map((filter) => {
          const isSelected = activeCategory === filter.value;
          const count =
            filter.value === 'all'
              ? ABILITIES.length
              : ABILITIES.filter((a) => a.category === filter.value).length;

          return (
            <button
              key={filter.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveCategory(filter.value)}
              className={[
                'font-display inline-flex cursor-pointer items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-bold transition-colors',
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-main)]',
              ].join(' ')}
            >
              {filter.accent && (
                <span
                  aria-hidden="true"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-text)'
                      : filter.accent,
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

      {/* Wide responsive grid */}
      {filteredAbilities.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--border-main)] bg-[var(--bg-card)] px-6 py-12 text-center">
          <p className="font-display text-sm font-bold text-[var(--text-main)]">
            В этой категории пока нет карт
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {filteredAbilities.map((ability) => {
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
                onClick={() => setInspectedAbility(ability)}
                style={{ backgroundImage: cat.tint }}
                className="tactical-card-ready group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {/* 3px top category accent bar */}
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: cat.accent }}
                  className="ui-card-topbar absolute inset-x-0 top-0 z-20 h-[3px]"
                />

                {/* Top visual mini-board preview */}
                <div className="relative p-2.5 pb-0">
                  <CardPreviewBoard ability={ability} fadeBottom interactiveHover />

                  {/* High-contrast energy cost badge */}
                  <span className="font-display absolute top-4 right-4 z-20 inline-flex items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-2 py-0.5 text-xs font-extrabold leading-tight tabular-nums text-[var(--accent)] shadow">
                    {ability.cost}
                  </span>

                  {/* Subtle zoom hint on hover */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-4 left-4 z-20 flex h-6 w-6 items-center justify-center rounded bg-[var(--bg-sidebar)]/90 text-[var(--text-main)] opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </span>
                </div>

                {/* Card content */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 pt-2.5">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <Icon
                        className="h-4 w-4 shrink-0 text-[var(--text-main)]"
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
                        <h2 className="font-display mt-0.5 truncate text-[15px] font-bold leading-tight tracking-tight text-[var(--text-main)]">
                          {ability.name}
                        </h2>
                      </div>
                    </div>

                    <p className="line-clamp-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {ability.description}
                    </p>
                  </div>

                  {/* Single compact footer line */}
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-main)] pt-2.5 font-mono text-[10px] text-[var(--text-muted)]">
                    <span className="truncate">
                      {targetingLabel} · {limitLabel}
                      {ability.onlyFirstTurns
                        ? ` · ≤${ability.onlyFirstTurns} хода`
                        : ''}
                      {ability.onlyAfterTurn
                        ? ` · >${ability.onlyAfterTurn} хода`
                        : ''}
                    </span>
                    {ability.fx?.badge && (
                      <span className="shrink-0 font-bold text-[var(--text-secondary)]">
                        {ability.fx.badge}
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
