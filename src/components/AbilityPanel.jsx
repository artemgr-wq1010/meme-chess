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
              hasReadyCard ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
            }`}
            strokeWidth={2.2}
          />
          <span className="font-display text-xs font-bold tracking-wide text-[var(--text-main)]">
            Энергия{playerLabel ? ` · ${playerLabel}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          {!compact && modeConfig && (
            <span className="text-[var(--text-muted)]">
              +{modeConfig.moveGain} / +{modeConfig.captureGain}
            </span>
          )}
          <span
            className={`font-display text-xs font-extrabold tabular-nums ${
              hasReadyCard ? 'text-[var(--accent)]' : 'text-[var(--text-main)]'
            }`}
          >
            {energy}/{maxEnergy}
          </span>
        </div>
      </div>

      {/* 10 warm layered energy segments */}
      <div
        role="progressbar"
        aria-label="Шкала энергии"
        aria-valuemin={0}
        aria-valuemax={maxEnergy}
        aria-valuenow={energy}
        className="grid grid-cols-10 gap-1 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-1"
      >
        {ENERGY_SLOTS.map((step) => {
          const isFilled = step <= energy;
          return (
            <div
              key={step}
              className={[
                'relative flex items-center justify-center rounded-[3px] transition-colors duration-150',
                compact ? 'h-2.5' : 'h-4',
                isFilled
                  ? hasReadyCard
                    ? 'bg-[var(--accent)]'
                    : 'bg-[var(--accent)]/80'
                  : 'bg-[var(--bg-card)]',
              ].join(' ')}
            >
              {!compact && (
                <span
                  aria-hidden="true"
                  className={`font-mono text-[9px] font-bold leading-none ${
                    isFilled ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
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
  ownerColor = null,
  pendingAbilityId = null,
  highlightedAbilityId = null,
  disabled = false,
  layout = 'desktop',
  onUseAbility,
}) {
  const activeColor = ownerColor ?? gameState.turn;
  const activeEnergy = gameState.energy?.[activeColor] ?? 0;
  const isOwnerTurn = gameState.turn === activeColor;
  const playerLabel = activeColor === COLORS.WHITE ? 'Белые' : 'Чёрные';
  const modeConfig =
    GAME_MODE_CONFIGS[gameState.mode] ?? GAME_MODE_CONFIGS[GAME_MODES.TACTICS];

  const hasReadyCard =
    !disabled &&
    isOwnerTurn &&
    abilities.some((ability) => canUseAbility(gameState, ability.id, activeColor));

  // Compact mobile layout: 10-slot energy bar + legible 2x2 warm tile grid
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
            const restriction = getAbilityRestrictionReason(gameState, ability.id, activeColor);
            const isUsable =
              !disabled &&
              isOwnerTurn &&
              canUseAbility(gameState, ability.id, activeColor);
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
                style={{ backgroundImage: isUsable ? cat.tint : undefined }}
                className={[
                  'relative flex min-h-[46px] items-center justify-between gap-2 overflow-hidden rounded-md border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                  isHinted
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)] ring-1 ring-[var(--accent)]'
                    : isPendingTarget
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                      : isUsable
                        ? 'cursor-pointer border-[var(--border-strong)] bg-[var(--bg-card)] hover:border-[var(--accent)] hover:bg-[var(--bg-card-hover)] active:scale-[0.99]'
                        : 'cursor-not-allowed border-[var(--border-main)] bg-[var(--bg-card-disabled)]',
                ].join(' ')}
              >
                {/* 3px top category accent bar */}
                <span
                  aria-hidden="true"
                  style={{
                    backgroundColor: cat.accent,
                    opacity: isUsable ? 1 : 0.45,
                  }}
                  className="ui-card-topbar absolute inset-x-0 top-0 h-[3px]"
                />

                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isUsable ? 'text-[var(--text-main)]' : 'text-[var(--text-secondary)]'
                    }`}
                    strokeWidth={2}
                  />

                  <div className="min-w-0 flex-1">
                    <span
                      className={`font-display block truncate text-xs font-bold leading-tight ${
                        isUsable ? 'text-[var(--text-main)]' : 'text-[var(--text-main)]'
                      }`}
                    >
                      {ability.name}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 truncate font-mono text-[9px] font-medium leading-none text-[var(--text-secondary)]">
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: cat.accent }}
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                      />
                      <span className="truncate">
                        {isPendingTarget
                          ? 'Выберите цель'
                          : !disabled && hasEnoughEnergy && !isUsable && restriction
                            ? restriction
                            : cat.label}
                      </span>
                    </span>
                  </div>
                </div>

                {/* High-contrast cost badge */}
                <span
                  className={[
                    'font-display inline-flex shrink-0 items-center justify-center rounded border px-1.5 py-1 text-[11px] font-extrabold leading-none tabular-nums',
                    isUsable
                      ? 'border-[var(--accent)]/60 bg-[var(--bg-sidebar)] text-[var(--accent)]'
                      : !hasEnoughEnergy
                        ? 'border-[var(--border-cost-missing)] bg-[var(--bg-cost-missing)] text-[var(--text-cost-missing)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]',
                  ].join(' ')}
                >
                  {ability.cost}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Desktop layout: 2x2 warm layered tactical tiles
  return (
    <div className="flex shrink-0 flex-col gap-3 p-3.5">
      <EnergyBar
        energy={activeEnergy}
        hasReadyCard={hasReadyCard}
        modeConfig={modeConfig}
        playerLabel={playerLabel}
      />

      <div className="grid grid-cols-2 gap-2">
        {abilities.map((ability) => {
          const hasEnoughEnergy = activeEnergy >= ability.cost;
          const restriction = getAbilityRestrictionReason(gameState, ability.id, activeColor);
          const isUsable =
            !disabled &&
            isOwnerTurn &&
            canUseAbility(gameState, ability.id, activeColor);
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
              style={{ backgroundImage: isUsable ? cat.tint : undefined }}
              className={[
                'group relative flex flex-col justify-between gap-2 overflow-hidden rounded-lg border p-3 pt-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                isHinted
                  ? 'border-[var(--accent)] bg-[var(--bg-elevated)] ring-1 ring-[var(--accent)]'
                  : isPendingTarget
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                    : isUsable
                      ? 'tactical-card-ready cursor-pointer border-[var(--border-strong)] bg-[var(--bg-card)]'
                      : 'cursor-not-allowed border-[var(--border-main)] bg-[var(--bg-card-disabled)]',
              ].join(' ')}
            >
              {/* 3px top category strip */}
              <span
                aria-hidden="true"
                style={{
                  backgroundColor: cat.accent,
                  opacity: isUsable ? 1 : 0.45,
                }}
                className="absolute inset-x-0 top-0 h-[3px]"
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isUsable ? 'text-[var(--text-main)]' : 'text-[var(--text-secondary)]'
                    }`}
                    strokeWidth={2}
                  />
                  <span className="inline-flex min-w-0 items-center gap-1 truncate font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: cat.accent }}
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                    />
                    <span className="truncate">{cat.label}</span>
                  </span>
                </div>

                {/* High-contrast cost badge */}
                <span
                  className={[
                    'font-display inline-flex shrink-0 items-center justify-center rounded border px-1.5 py-0.5 text-xs font-extrabold leading-tight tabular-nums',
                    isUsable
                      ? 'border-[var(--accent)]/60 bg-[var(--bg-sidebar)] text-[var(--accent)]'
                      : !hasEnoughEnergy
                        ? 'border-[var(--border-cost-missing)] bg-[var(--bg-cost-missing)] text-[var(--text-cost-missing)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]',
                  ].join(' ')}
                >
                  {ability.cost}
                </span>
              </div>

              <div className="min-w-0">
                <span
                  className={`font-display block truncate text-[13px] font-bold tracking-tight ${
                    isUsable ? 'text-[var(--text-main)]' : 'text-[var(--text-main)]'
                  }`}
                >
                  {ability.name}
                </span>
                <p
                  className={`mt-1 line-clamp-2 text-[11px] leading-snug ${
                    isUsable ? 'text-[var(--text-secondary)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {ability.description}
                </p>
              </div>

              {isPendingTarget && (
                <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                  {ability.targeting === ABILITY_TARGETING.PIECE
                    ? 'Выберите фигуру · Esc отмена'
                    : 'Выберите клетку · Esc отмена'}
                </span>
              )}

              {!disabled && hasEnoughEnergy && !isUsable && restriction && (
                <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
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
