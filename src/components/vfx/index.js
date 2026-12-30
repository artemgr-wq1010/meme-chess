import { EVENT_TYPES, getAbilityById } from '../../engine/index.js';
import { getCategoryTheme } from '../../utils/categoryTheme.js';
import {
  CaptureVfx,
  DecoyRevealedVfx,
  GenericAbilityVfx,
  KingCaptureVfx,
  ReducedPulseVfx,
  WallShatterVfx,
} from './coreEffects.jsx';
import { MeteorVfx } from './meteorVfx.jsx';
import { GagarinCannonVfx } from './gagarinCannonVfx.jsx';
import { GiantFanVfx } from './giantFanVfx.jsx';
import { GreatWallVfx } from './greatWallVfx.jsx';
import { SnakeCollapseVfx, SnakeGambitVfx } from './snakeGambitVfx.jsx';
import { PeterFirstVfx } from './peterFirstVfx.jsx';
import { NapoleonOpeningVfx } from './napoleonOpening.jsx';
import { PrisonVfx } from './prison.jsx';
import { GenghisHordeVfx } from './genghisHorde.jsx';
import { BerlinDefenseVfx } from './berlinDefense.jsx';
import { QueenLineVfx } from './queenLine.jsx';
import { CoupVfx } from './coup.jsx';
import { RookBastionVfx } from './rookBastion.jsx';
import { KnightRoundupVfx } from './knightRoundup.jsx';
import { InterrogationVfx } from './interrogation.jsx';

const ABILITY_VFX_REGISTRY = Object.freeze({
  meteor: Object.freeze({ Component: MeteorVfx, durationMs: 920 }),
  gagarin_cannon: Object.freeze({ Component: GagarinCannonVfx, durationMs: 880 }),
  giant_fan: Object.freeze({ Component: GiantFanVfx, durationMs: 760 }),
  great_wall: Object.freeze({ Component: GreatWallVfx, durationMs: 720 }),
  snakeGambit: Object.freeze({ Component: SnakeGambitVfx, durationMs: 1260 }),
  peter_first: Object.freeze({ Component: PeterFirstVfx, durationMs: 1480 }),
  napoleon_debut: Object.freeze({ Component: NapoleonOpeningVfx, durationMs: 680 }),
  captivity: Object.freeze({ Component: PrisonVfx, durationMs: 720 }),
  genghis_horde: Object.freeze({ Component: GenghisHordeVfx, durationMs: 780 }),
  berlin_defense: Object.freeze({ Component: BerlinDefenseVfx, durationMs: 800 }),
  queen_formation: Object.freeze({ Component: QueenLineVfx, durationMs: 840 }),
  coup: Object.freeze({ Component: CoupVfx, durationMs: 840 }),
  rook_bastion: Object.freeze({ Component: RookBastionVfx, durationMs: 780 }),
  knight_roundup: Object.freeze({ Component: KnightRoundupVfx, durationMs: 760 }),
  interrogation: Object.freeze({
    Component: InterrogationVfx,
    durationMs: 840,
    getDurationMs: (vfxData) =>
      vfxData?.meta?.revealedRealKing === true ? 980 : 840,
  }),
});

/**
 * Normalizes any legacy or modern lastEvent into guaranteed vfxData shape.
 */
export function normalizeEventVfxData(event) {
  if (!event) return null;
  if (event.vfxData) {
    return event.vfxData;
  }
  return {
    from: event.from ?? null,
    to: event.to ?? null,
    spawnedCells: [],
    destroyedCells: [],
    affectedCells: Array.isArray(event.affectedSquares)
      ? event.affectedSquares
      : event.to
        ? [event.to]
        : [],
    movedPairs: [],
    path: Array.isArray(event.path) ? event.path : null,
    kingCell: null,
    meta: {},
  };
}

/**
 * Resolves one or more VFX descriptors to play for a given lastEvent.
 * Respects reduced-motion / vfx_enabled by returning a soft cell pulse instead of heavy VFX.
 */
export function resolveVfxForEvent(event, useFullVfx = true) {
  if (!event) return [];

  const vfxData = normalizeEventVfxData(event);
  if (!vfxData) return [];

  const ability = event.abilityId ? getAbilityById(event.abilityId) : null;
  const categoryColor = ability
    ? getCategoryTheme(ability.category).accent
    : '#26c2a3';

  // Reduced-motion / VFX-disabled fallback: gentle cell highlight only (no flashes or heavy bursts)
  if (!useFullVfx) {
    if (event.type === EVENT_TYPES.MOVE) {
      return [];
    }
    const color =
      event.type === EVENT_TYPES.DECOY_REVEALED ||
      event.type === EVENT_TYPES.SNAKE_TRAPPED
        ? '#ef4444'
        : event.type === EVENT_TYPES.WALL_SELF_DESTRUCT
          ? '#3b82f6'
          : categoryColor;
    return [
      {
        kind: 'reduced_pulse',
        Component: ReducedPulseVfx,
        durationMs: 360,
        vfxData,
        color,
      },
    ];
  }

  const effects = [];

  // 1. Core combat events
  if (event.type === EVENT_TYPES.WALL_SELF_DESTRUCT) {
    effects.push({
      kind: 'wall_shatter',
      Component: WallShatterVfx,
      durationMs: 580,
      vfxData,
      color: '#3b82f6',
    });
    if (vfxData.meta?.isKingCapture) {
      effects.push({
        kind: 'king_capture',
        Component: KingCaptureVfx,
        durationMs: 960,
        vfxData,
        color: '#26c2a3',
      });
    }
  } else if (event.type === EVENT_TYPES.DECOY_REVEALED) {
    effects.push({
      kind: 'decoy_revealed',
      Component: DecoyRevealedVfx,
      durationMs: 780,
      vfxData,
      color: '#ef4444',
    });
  } else if (event.type === EVENT_TYPES.SNAKE_TRAPPED) {
    // If the snake immediately trapped itself right after casting snakeGambit, still show the pipe!
    if (Array.isArray(vfxData.path) && vfxData.path.length >= 2) {
      effects.push({
        kind: 'snake_gambit',
        Component: SnakeGambitVfx,
        durationMs: 1260,
        vfxData,
        color: '#22c55e',
      });
    }
    effects.push({
      kind: 'snake_collapse',
      Component: SnakeCollapseVfx,
      durationMs: 740,
      vfxData,
      color: '#ef4444',
    });
    return effects;
  } else if (event.type === EVENT_TYPES.CAPTURE) {
    if (vfxData.meta?.isKingCapture) {
      effects.push({
        kind: 'king_capture',
        Component: KingCaptureVfx,
        durationMs: 960,
        vfxData,
        color: '#26c2a3',
      });
    } else {
      effects.push({
        kind: 'capture',
        Component: CaptureVfx,
        durationMs: 320,
        vfxData,
        color: '#f3e5c8',
      });
    }
  } else if (event.type === EVENT_TYPES.ABILITY) {
    const bespoke = event.abilityId
      ? ABILITY_VFX_REGISTRY[event.abilityId]
      : null;

    if (bespoke) {
      const durationMs =
        typeof bespoke.getDurationMs === 'function'
          ? bespoke.getDurationMs(vfxData)
          : bespoke.durationMs;
      effects.push({
        kind: event.abilityId,
        Component: bespoke.Component,
        durationMs,
        vfxData,
        color: categoryColor,
      });
    } else {
      effects.push({
        kind: event.abilityId ?? 'generic_ability',
        Component: GenericAbilityVfx,
        durationMs: 560,
        vfxData,
        color: categoryColor,
      });
    }
  }

  // 2. Overlay Snake Collapse disintegration rings whenever a snake head died on this event
  if (
    Array.isArray(vfxData.meta?.snakeRevertedCells) &&
    vfxData.meta.snakeRevertedCells.length > 0
  ) {
    effects.push({
      kind: 'snake_collapse',
      Component: SnakeCollapseVfx,
      durationMs: 740,
      vfxData,
      color: '#ef4444',
    });
  }

  return effects;
}
