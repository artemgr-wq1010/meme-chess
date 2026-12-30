import { Zap } from 'lucide-react';
import {
  ABILITIES,
  ABILITY_TARGETING,
  COLORS,
  GAME_MODES,
  GAME_MODE_CONFIGS,
  MAX_ENERGY,
  canUseAbility,
  getAbilityRestrictionReason,
} from '../engine/index.js';
import { getAbilityIcon } from '../utils/abilityIcons.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';

const ENERGY_SLOTS = Array.from({ length: MAX_ENERGY }, (_, index) => index + 1);

export function EnergyBar({
  energy,
  maxEnergy = MAX_ENERGY,
  hasReadyCard = false,
  modeConfig = null,
  playerLabel = '',
  compact = false,
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Zap
            className={`h-3.5 w-3.5 ${
              hasReadyCard
                ? 'fill-[#26c2a3]/30 text-[#26c2a3]'
                : 'text-[#9ca3af]'
            }`}
            strokeWidth={2.2}
          />
          <span className="font-display text-xs font-bold tracking-wide text-[#f3f4f6]">
            Энергия{playerLabel ? ` · ${playerLabel}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          {!compact && modeConfig && (
            <span className="text-[#9ca3af]">
              +{modeConfig.moveGain} / +{modeConfig.captureGain}
            </span>
          )}
          <span
            className={`font-display text-xs font-extrabold ${
              hasReadyCard ? 'text-[#26c2a3]' : 'text-[#f3f4f6]'
            }`}
          >
            {energy}/{maxEnergy}
          </span>
        </div>
      </div>

      {/* 10 distinct divisions (1..10) with soft glow when a card is playable */}
      <div
        role="progressbar"
        aria-label="Шкала энергии"
        aria-valuemin={0}
        aria-valuemax={maxEnergy}
        aria-valuenow={energy}
        className={[
          'grid grid-cols-10 gap-1 rounded-md bg-[#121215] p-1 transition-shadow duration-300',
          hasReadyCard
            ? 'ring-1 ring-[#26c2a3]/55 shadow-[0_0_14px_rgba(38,194,163,0.34)]'
            : 'ring-1 ring-[#2c2c35]',
        ].join(' ')}
      >
        {ENERGY_SLOTS.map((step) => {
          const isFilled = step <= energy;
          return (
            <div
              key={step}
              className={[
                'relative flex items-center justify-center rounded-[3px] transition-all duration-200',
                compact ? 'h-2.5' : 'h-4',
                isFilled
                  ? hasReadyCard
                    ? 'bg-[#26c2a3] shadow-[0_0_8px_rgba(38,194,163,0.55)]'
                    : 'bg-[#26c2a3]/85'
                  : 'bg-[#1e1e24]',
              ].join(' ')}
            >
              {!compact && (
                <span
                  aria-hidden="true"
                  className={`font-mono text-[9px] font-bold leading-none ${
                    isFilled ? 'text-[#081c18]/85' : 'text-[#6b7280]'
                  }`}
                >
                  {step}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AbilityPanel({
  gameState,
  abilities = ABILITIES,
  pendingAbilityId = null,
  highlightedAbilityId = null,
  disabled = false,
  layout = 'desktop',
  onUseAbility,
}) {
  const activeColor = gameState.turn;
  const activeEnergy = gameState.energy?.[activeColor] ?? 0;
  const playerLabel = activeColor === COLORS.WHITE ? 'Белые' : 'Чёрные';
  const modeConfig =
    GAME_MODE_CONFIGS[gameState.mode] ?? GAME_MODE_CONFIGS[GAME_MODES.TACTICS];

  const hasReadyCard =
    !disabled &&
    abilities.some((ability) => canUseAbility(gameState, ability.id));

  // Compact mobile layout: 10-slot energy bar + legible 2x2 tactical tile grid (min 44px touch targets)
  if (layout === 'mobile') {
    return (
      <div className="flex flex-col gap-1.5">
        <EnergyBar
          energy={activeEnergy}
          hasReadyCard={hasReadyCard}
          compact
        />

        <div className="grid grid-cols-2 gap-1.5">
          {abilities.map((ability) => {
            const hasEnoughEnergy = activeEnergy >= ability.cost;
            const restriction = getAbilityRestrictionReason(gameState, ability.id);
            const isUsable = !disabled && canUseAbility(gameState, ability.id);
            const isPendingTarget = pendingAbilityId === ability.id;
            const isHinted = highlightedAbilityId === ability.id;
            const Icon = getAbilityIcon(ability);
            const cat = getCategoryTheme(ability.category);

            return (
              <button
                key={ability.id}
                type="button"
                disabled={!isUsable}
                title={`${ability.name} (${ability.cost} ЭН) — ${ability.description}`}
                onClick={() => onUseAbility(ability.id)}
                style={{
                  backgroundImage: isUsable ? cat.gradientReady : cat.gradientMuted,
                  borderColor: isHinted
                    ? '#f59e0b'
                    : isPendingTarget
                      ? cat.accent
                      : isUsable
                        ? cat.accentSoft
                        : undefined,
                  boxShadow: isHinted
                    ? '0 0 18px rgba(245,158,11,0.55)'
                    : isPendingTarget
                      ? `0 0 14px -2px ${cat.glow}`
                      : undefined,
                  '--card-accent': cat.accent,
                  '--card-accent-soft': cat.accentSoft,
                  '--card-glow': cat.glow,
                }}
                className={[
                  'relative flex min-h-[46px] items-center justify-between gap-2 overflow-hidden rounded-lg border px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                  isHinted ? 'ring-2 ring-[#f59e0b]' : '',
                  isUsable
                    ? 'tactical-card-ready cursor-pointer bg-[#1e1e26] active:scale-[0.98]'
                    : 'cursor-not-allowed border-[#2c2c35] bg-[#18181f]',
                ].join(' ')}
              >
                {/* Thin top category accent bar */}
                <span
                  aria-hidden="true"
                  style={{
                    backgroundColor: cat.accent,
                    opacity: isUsable ? 1 : 0.45,
                  }}
                  className="absolute inset-x-0 top-0 h-[2.5px]"
                />

                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span
                    style={{
                      backgroundColor: isUsable ? cat.iconBg : '#22222b',
                      color: isUsable ? cat.accent : '#b4bac6',
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <span
                      className={`font-display block truncate text-xs font-extrabold leading-tight ${
                        isUsable ? 'text-white' : 'text-[#d5d9e2]'
                      }`}
                    >
                      {ability.name}
                    </span>
                    <span
                      style={
                        isPendingTarget
                          ? { color: cat.accent }
                          : { color: isUsable ? cat.accent : '#8b92a1' }
                      }
                      className="mt-0.5 block truncate font-mono text-[9px] font-semibold leading-none uppercase"
                    >
                      {isPendingTarget
                        ? 'Выберите цель'
                        : !disabled && hasEnoughEnergy && !isUsable && restriction
                          ? restriction
                          : cat.label}
                    </span>
                  </div>
                </div>

                {/* High-contrast energy cost badge */}
                <span
                  style={
                    isUsable
                      ? { backgroundColor: cat.badgeBg, color: cat.badgeText }
                      : undefined
                  }
                  className={[
                    'font-display inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 text-[11px] font-extrabold leading-none',
                    !isUsable && !hasEnoughEnergy
                      ? 'border border-[#5c2c34] bg-[#2e1c21] text-[#f2a6b0]'
                      : !isUsable
                        ? 'border border-[#383845] bg-[#23232c] text-[#b4bac6]'
                        : '',
                  ].join(' ')}
                >
                  <Zap className="h-2.5 w-2.5" />
                  {ability.cost}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Desktop layout: 2x2 category-colored esports tactical tiles
  return (
    <div className="flex shrink-0 flex-col gap-3.5 p-4">
      <EnergyBar
        energy={activeEnergy}
        hasReadyCard={hasReadyCard}
        modeConfig={modeConfig}
        playerLabel={playerLabel}
      />

      <div className="grid grid-cols-2 gap-2.5">
        {abilities.map((ability) => {
          const hasEnoughEnergy = activeEnergy >= ability.cost;
          const restriction = getAbilityRestrictionReason(gameState, ability.id);
          const isUsable = !disabled && canUseAbility(gameState, ability.id);
          const isPendingTarget = pendingAbilityId === ability.id;
          const isHinted = highlightedAbilityId === ability.id;
          const Icon = getAbilityIcon(ability);
          const cat = getCategoryTheme(ability.category);

          return (
            <button
              key={ability.id}
              type="button"
              disabled={!isUsable}
              title={ability.description}
              onClick={() => onUseAbility(ability.id)}
              style={{
                backgroundImage: isUsable ? cat.gradientReady : cat.gradientMuted,
                borderColor: isHinted
                  ? '#f59e0b'
                  : isPendingTarget
                    ? cat.accent
                    : isUsable
                      ? cat.accentSoft
                      : undefined,
                boxShadow: isHinted
                  ? '0 0 20px rgba(245,158,11,0.5)'
                  : isPendingTarget
                    ? `0 0 18px -2px ${cat.glow}`
                    : undefined,
                '--card-accent': cat.accent,
                '--card-accent-soft': cat.accentSoft,
                '--card-glow': cat.glow,
              }}
              className={[
                'group relative flex flex-col justify-between gap-2 overflow-hidden rounded-xl border p-3 pt-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                isHinted ? 'ring-2 ring-[#f59e0b]' : '',
                isUsable
                  ? 'tactical-card-ready cursor-pointer bg-[#1e1e26]'
                  : 'cursor-not-allowed border-[#2c2c35] bg-[#17171d]',
              ].join(' ')}
            >
              {/* Top category bar */}
              <span
                aria-hidden="true"
                style={{
                  backgroundColor: cat.accent,
                  opacity: isUsable ? 1 : 0.45,
                }}
                className="absolute inset-x-0 top-0 h-[3px]"
              />

              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    style={{
                      backgroundColor: isUsable ? cat.iconBg : '#22222c',
                      color: isUsable ? cat.accent : '#b4bac6',
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  >
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span
                    style={{ color: isUsable ? cat.accent : '#9ca3af' }}
                    className="font-mono text-[10px] font-semibold tracking-wider uppercase"
                  >
                    {cat.label}
                  </span>
                </div>

                {/* Bold high-contrast energy cost badge */}
                <span
                  style={
                    isUsable
                      ? { backgroundColor: cat.badgeBg, color: cat.badgeText }
                      : undefined
                  }
                  className={[
                    'font-display inline-flex shrink-0 items-center gap-0.5 rounded-md px-2 py-0.5 text-xs font-extrabold leading-tight shadow-sm',
                    !isUsable && !hasEnoughEnergy
                      ? 'border border-[#5c2c34] bg-[#2e1c21] text-[#f2a6b0]'
                      : !isUsable
                        ? 'border border-[#383845] bg-[#23232c] text-[#b4bac6]'
                        : '',
                  ].join(' ')}
                >
                  <Zap className="h-3 w-3" />
                  {ability.cost}
                </span>
              </div>

              <div className="min-w-0">
                <span
                  className={`font-display block truncate text-[13px] font-extrabold tracking-tight ${
                    isUsable ? 'text-white' : 'text-[#e2e5ec]'
                  }`}
                >
                  {ability.name}
                </span>
                <p
                  className={`mt-1 line-clamp-2 text-[11px] leading-snug ${
                    isUsable ? 'text-[#b8beca]' : 'text-[#9ca3af]'
                  }`}
                >
                  {ability.description}
                </p>
              </div>

              {isPendingTarget && (
                <span
                  style={{ color: cat.accent }}
                  className="font-mono text-[10px] font-semibold"
                >
                  {ability.targeting === ABILITY_TARGETING.PIECE
                    ? 'Выберите фигуру · отмена'
                    : 'Выберите клетку · отмена'}
                </span>
              )}

              {!disabled && hasEnoughEnergy && !isUsable && restriction && (
                <span className="truncate font-mono text-[10px] text-[#9ca3af]">
                  {restriction}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
