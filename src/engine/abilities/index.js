import { EVENT_TYPES, GAME_STATUS } from '../constants.js';
import { toSquare } from '../board.js';
import {
  checkSnakeCollapse,
  getOpponentColor,
  isTrueKing,
  tickBoardEffects,
  tickCellEffects,
} from '../boardHelpers.js';
import { clampEnergy } from '../rules.js';
import { napoleonDebutAbility } from './napoleonDebut.js';
import { peterFirstAbility } from './peterFirst.js';
import { knightRoundupAbility } from './knightRoundup.js';
import { greatWallAbility } from './greatWall.js';
import { rookBastionAbility } from './rookBastion.js';
import { captivityAbility } from './captivity.js';
import { interrogationAbility } from './interrogation.js';
import { giantFanAbility } from './giantFan.js';
import { gagarinCannonAbility } from './gagarinCannon.js';
import { genghisHordeAbility } from './genghisHorde.js';
import { berlinDefenseAbility } from './berlinDefense.js';
import { meteorAbility } from './meteor.js';
import { queenFormationAbility } from './queenFormation.js';
import { coupAbility } from './coup.js';
import { snakeGambitAbility } from './snakeGambit.js';

/**
 * Single source of truth for all registered meme cards & openings.
 * Add new ability files in src/engine/abilities/ and append them here.
 */
export const ABILITIES = Object.freeze([
  napoleonDebutAbility,
  peterFirstAbility,
  knightRoundupAbility,
  greatWallAbility,
  rookBastionAbility,
  gagarinCannonAbility,
  meteorAbility,
  captivityAbility,
  interrogationAbility,
  giantFanAbility,
  genghisHordeAbility,
  berlinDefenseAbility,
  queenFormationAbility,
  coupAbility,
  snakeGambitAbility,
]);

export const ABILITY_IDS = Object.freeze(
  ABILITIES.reduce((acc, ability) => {
    acc[ability.id.toUpperCase()] = ability.id;
    return acc;
  }, {})
);

const ABILITY_MAP = new Map(ABILITIES.map((ability) => [ability.id, ability]));

export function getAbilityById(abilityId) {
  return ABILITY_MAP.get(abilityId) ?? null;
}

export function getAbilityRestrictionReason(state, abilityId, player = state?.turn) {
  if (!state || state.status !== GAME_STATUS.PLAYING) {
    return 'Партия завершена';
  }

  if (player !== state.turn) {
    return 'Сейчас ход соперника';
  }

  const ability = getAbilityById(abilityId);
  if (!ability) {
    return 'Неизвестная способность';
  }

  const playerDeck = state.decks?.[player] ?? state.deck;
  if (Array.isArray(playerDeck) && !playerDeck.includes(ability.id)) {
    return 'Карты нет в колоде';
  }

  const currentEnergy = state.energy?.[player] ?? 0;
  if (currentEnergy < ability.cost) {
    return 'Недостаточно энергии';
  }

  if (ability.maxUsesPerMatch !== null && ability.maxUsesPerMatch !== undefined) {
    const usedCount = state.abilityUsage?.[player]?.[ability.id] ?? 0;
    if (usedCount >= ability.maxUsesPerMatch) {
      return `Лимит на партию (${ability.maxUsesPerMatch})`;
    }
  }

  if (ability.onlyFirstTurns !== null && ability.onlyFirstTurns !== undefined) {
    const currentTurnNumber = (state.turnCount?.[player] ?? 0) + 1;
    if (currentTurnNumber > ability.onlyFirstTurns) {
      return `Только в первые ${ability.onlyFirstTurns} хода`;
    }
  }

  if (ability.onlyAfterTurn !== null && ability.onlyAfterTurn !== undefined) {
    const currentTurnNumber = (state.turnCount?.[player] ?? 0) + 1;
    if (currentTurnNumber <= ability.onlyAfterTurn) {
      return `После ${ability.onlyAfterTurn}-го хода`;
    }
  }

  if (typeof ability.canUse === 'function' && !ability.canUse(state, player)) {
    return 'Нет подходящей цели на доске';
  }

  return null;
}

export function canUseAbility(state, abilityId, player = state?.turn) {
  return getAbilityRestrictionReason(state, abilityId, player) === null;
}

export function getAbilityValidTargets(state, abilityId, player = state?.turn) {
  if (!state || !abilityId) {
    return [];
  }
  const ability = getAbilityById(abilityId);
  if (!ability || typeof ability.getValidTargets !== 'function') {
    return [];
  }
  return ability.getValidTargets(state, player) ?? [];
}

function computeIsKingDuel(board) {
  let totalPieces = 0;
  let kingCount = 0;

  for (const row of board) {
    for (const piece of row) {
      if (!piece) {
        continue;
      }
      totalPieces += 1;
      if (isTrueKing(piece)) {
        kingCount += 1;
      }
      if (totalPieces > 2) {
        return false;
      }
    }
  }

  return totalPieces === 2 && kingCount === 2;
}

export function executeAbility(state, abilityId, target = null, context = {}) {
  const player = context.player ?? state?.turn;
  if (!canUseAbility(state, abilityId, player)) {
    return state;
  }

  const ability = getAbilityById(abilityId);
  const timestamp = context.timestamp ?? Date.now();
  const moveNumber = state.moveHistory.length + 1;
  const opponent = getOpponentColor(player);

  // Tick existing piece & cell effects before applying the new ability
  // so effects spawned by this ability start with their full turnsLeft.
  const preExecutionState = {
    ...state,
    board: tickBoardEffects(state.board),
    cells: tickCellEffects(state.cells),
  };

  const executed = ability.execute(preExecutionState, player, target, {
    ...context,
    moveNumber,
    timestamp,
  });

  if (!executed || executed === preExecutionState) {
    return state;
  }

  const meta = executed.meta ?? {};
  const from = meta.from ?? null;
  const to = meta.to ?? target ?? null;
  const path = Array.isArray(meta.path) ? meta.path : null;
  const convertedCount =
    typeof meta.convertedCount === 'number' ? meta.convertedCount : null;
  const snakeWeak = Boolean(meta.snakeWeak);
  const affectedSquares = meta.affectedSquares ?? (to ? [to] : []);
  const summaryDetail = meta.summaryDetail ?? '';
  const logNote = meta.logNote ?? null;
  const realKingRevealed = Boolean(meta.realKingRevealed);
  const resolvedFx = meta.fxOverride
    ? { ...(ability.fx ?? {}), ...meta.fxOverride }
    : ability.fx ?? null;

  const nextEnergy = {
    ...state.energy,
    [player]: clampEnergy((state.energy?.[player] ?? 0) - ability.cost),
  };

  const prevUsage = state.abilityUsage?.[player] ?? {};
  const nextAbilityUsage = {
    ...state.abilityUsage,
    [player]: {
      ...prevUsage,
      [ability.id]: (prevUsage[ability.id] ?? 0) + 1,
    },
  };

  const nextTurnCount = {
    ...state.turnCount,
    [player]: (state.turnCount?.[player] ?? 0) + 1,
  };

  const badgeSymbol = resolvedFx?.badge ?? '!!';
  const moveEvaluation =
    to && badgeSymbol
      ? {
          symbol: badgeSymbol,
          tone:
            badgeSymbol === '??'
              ? 'blunder'
              : badgeSymbol === '?!'
                ? 'inaccuracy'
                : 'brilliant',
          row: to.row,
          col: to.col,
        }
      : null;

  const moveRecord = {
    kind: 'ability',
    moveNumber,
    color: player,
    abilityId: ability.id,
    abilityName: ability.name,
    category: ability.category,
    cost: ability.cost,
    from,
    to,
    path,
    convertedCount,
    snakeWeak,
    fromSquare: from ? toSquare(from.row, from.col) : null,
    toSquare: to ? toSquare(to.row, to.col) : null,
    summaryDetail,
    logNote,
    realKingRevealed,
    affectedSquares,
    evaluation: moveEvaluation,
  };

  const vfxOverride = meta.vfxData ?? {};
  const vfxData = {
    from: vfxOverride.from !== undefined ? vfxOverride.from : from,
    to: vfxOverride.to !== undefined ? vfxOverride.to : to,
    spawnedCells: Array.isArray(vfxOverride.spawnedCells)
      ? vfxOverride.spawnedCells
      : [],
    destroyedCells: Array.isArray(vfxOverride.destroyedCells)
      ? vfxOverride.destroyedCells
      : [],
    affectedCells: Array.isArray(vfxOverride.affectedCells)
      ? vfxOverride.affectedCells
      : affectedSquares,
    movedPairs: Array.isArray(vfxOverride.movedPairs)
      ? vfxOverride.movedPairs
      : [],
    path: vfxOverride.path !== undefined ? vfxOverride.path : path,
    kingCell: vfxOverride.kingCell ?? null,
    meta: {
      ...(vfxOverride.meta ?? {}),
      ...(realKingRevealed ? { revealedRealKing: true } : {}),
    },
  };

  const lastEvent = {
    type: EVENT_TYPES.ABILITY,
    abilityId: ability.id,
    player,
    from,
    to,
    path,
    convertedCount,
    snakeWeak,
    affectedSquares,
    realKingRevealed,
    vfxData,
    fx: resolvedFx,
    timestamp,
  };

  return checkSnakeCollapse({
    ...state,
    board: executed.board,
    cells: executed.cells ?? preExecutionState.cells,
    captured: executed.captured ?? state.captured,
    isKingDuel: computeIsKingDuel(executed.board),
    turn: opponent,
    turnCount: nextTurnCount,
    abilityUsage: nextAbilityUsage,
    energy: nextEnergy,
    lastMove: moveRecord,
    lastEvent,
    moveEvaluation,
    moveHistory: [...state.moveHistory, moveRecord],
  });
}

// Alias for convenient compatibility
export function applyAbilityEffect(state, abilityId, context = {}) {
  return executeAbility(state, abilityId, context.target ?? null, context);
}
