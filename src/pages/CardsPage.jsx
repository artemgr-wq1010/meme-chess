import { useEffect, useState } from 'react';
import { Maximize2, Swords, X, Zap } from 'lucide-react';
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
  { value: 'all', label: 'Все', accent: '#26c2a3' },
  ...Object.values(ABILITY_CATEGORIES).map((category) => {
    const theme = getCategoryTheme(category);
    return {
      value: category,
      label: theme.label,
      accent: theme.accent,
      badgeText: theme.badgeText,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0c10]/84 p-3 backdrop-blur-sm sm:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        style={{
          backgroundImage: cat.gradientReady,
          borderColor: cat.accentSoft,
          boxShadow: `0 24px 64px -12px rgba(0,0,0,0.8), 0 0 28px -8px ${cat.glow}`,
        }}
        className="relative flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border bg-[#1e1e24]"
      >
        <span
          aria-hidden="true"
          style={{ backgroundColor: cat.accent }}
          className="absolute inset-x-0 top-0 h-[3.5px]"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <span
              style={{
                backgroundColor: cat.iconBg,
                color: cat.accent,
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            >
              <Icon className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <div>
              <span
                style={{ color: cat.accent }}
                className="font-mono text-[11px] font-bold tracking-wider uppercase"
              >
                {cat.label}
              </span>
              <h2
                id="card-detail-title"
                className="font-display text-xl font-extrabold tracking-tight text-white"
              >
                {ability.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              style={{ backgroundColor: cat.badgeBg, color: cat.badgeText }}
              className="font-display inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm font-extrabold"
            >
              <Zap className="h-3.5 w-3.5" />
              {ability.cost} ЭН
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно карты"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#2c2c35] bg-[#121215] text-[#9ca3af] transition-colors hover:border-[#3d3d4a] hover:text-white"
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
            className="shadow-xl shadow-black/50"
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
                      ? 'border-[#26c2a3]/70 bg-[#26c2a3]/15 text-[#26c2a3]'
                      : 'border-[#2c2c35] bg-[#121215] text-[#9ca3af] hover:text-white',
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
          <p className="text-sm leading-relaxed text-[#d1d5db]">
            {ability.description}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2c2c35] pt-4">
            <span className="font-mono text-xs text-[#9ca3af]">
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

      <div className="flex flex-col justify-between gap-4 border-b border-[#2c2c35] pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="font-mono text-xs font-semibold tracking-widest text-[#26c2a3] uppercase">
            Арсенал · {ABILITIES.length} карт
          </span>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            База карт
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#a8afbd]">
            Наглядные схемы всех способностей на текущей теме доски. Нажмите на любую карту для увеличенного просмотра.
          </p>
        </div>

        <Button to="/play" variant="primary" size="md" className="w-full sm:w-auto">
          <Swords className="h-4 w-4" />
          Собрать колоду и играть
        </Button>
      </div>

      {/* Category filters with color indicators */}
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
              style={
                isSelected
                  ? {
                      backgroundColor: filter.accent,
                      borderColor: filter.accent,
                      color: filter.badgeText ?? '#071b17',
                    }
                  : undefined
              }
              className={[
                'font-display inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold transition-all duration-150',
                isSelected
                  ? 'shadow-sm'
                  : 'border-[#2c2c35] bg-[#1e1e24] text-[#b8beca] hover:border-[#3d3d4a] hover:text-white',
              ].join(' ')}
            >
              {!isSelected && filter.value !== 'all' && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: filter.accent }}
                  className="h-2 w-2 rounded-full"
                />
              )}
              <span>{filter.label}</span>
              <span className={isSelected ? 'opacity-75' : 'text-[#6b7280]'}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Wide responsive grid: 5 columns on xl -> clean 3x5 rectangle for 15 cards, 3 on lg, 2 on sm */}
      {filteredAbilities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2c2c35] bg-[#1e1e24] px-6 py-12 text-center">
          <p className="font-display text-sm font-bold text-white">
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
                style={{
                  backgroundImage: cat.gradientReady,
                  '--card-accent': cat.accent,
                  '--card-accent-soft': cat.accentSoft,
                  '--card-glow': cat.glow,
                }}
                className="tactical-card-ready group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-xl border border-[#2c2c35] bg-[#1e1e24] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]"
              >
                {/* Thin top category accent bar */}
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: cat.accent }}
                  className="absolute inset-x-0 top-0 z-20 h-[3px]"
                />

                {/* Top visual mini-board preview */}
                <div className="relative p-2.5 pb-0">
                  <CardPreviewBoard ability={ability} fadeBottom interactiveHover />

                  {/* High-contrast energy cost badge pinned over preview top-right */}
                  <span
                    style={{
                      backgroundColor: cat.badgeBg,
                      color: cat.badgeText,
                    }}
                    className="font-display absolute top-4 right-4 z-20 inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-extrabold leading-none shadow-lg shadow-black/45"
                  >
                    <Zap className="h-3 w-3" />
                    {ability.cost}
                  </span>

                  {/* Subtle zoom hint on hover */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-4 left-4 z-20 flex h-6 w-6 items-center justify-center rounded-md bg-[#121215]/80 text-[#e5e7eb] opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </span>
                </div>

                {/* Card content */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 pt-2.5">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        style={{
                          backgroundColor: cat.iconBg,
                          color: cat.accent,
                        }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0">
                        <span
                          style={{ color: cat.accent }}
                          className="block font-mono text-[10px] font-bold leading-none tracking-wider uppercase"
                        >
                          {cat.label}
                        </span>
                        <h2 className="font-display mt-0.5 truncate text-[15px] font-extrabold leading-tight tracking-tight text-white">
                          {ability.name}
                        </h2>
                      </div>
                    </div>

                    <p className="line-clamp-3 text-xs leading-relaxed text-[#b4bac6]">
                      {ability.description}
                    </p>
                  </div>

                  {/* Single compact footer line */}
                  <div className="flex items-center justify-between gap-2 border-t border-[#2c2c35]/80 pt-2.5 font-mono text-[10px] text-[#8b92a1]">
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
                      <span
                        style={{ color: cat.accent }}
                        className="shrink-0 font-bold"
                      >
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
