import {
  ABILITY_TARGETING,
  BOARD_SIZE,
  BOT_ABILITY_CHANCE,
  BOT_DELAY_MAX_MS,
  BOT_DELAY_MIN_MS,
  COLORS,
  EFFECT_TYPES,
  GAME_STATUS,
  PIECE_TYPES,
} from './constants.js';
import { getPieceAt } from './board.js';
import {
  getOpponentColor,
  hasEffect,
  hasHiddenKing,
} from './boardHelpers.js';
import { applyMove, getLegalMoves } from './rules.js';
import {
  ABILITIES,
  canUseAbility,
  executeAbility,
  getAbilityById,
  getAbilityValidTargets,
} from './abilities/index.js';
import { evaluatePosition } from './analyzer.js';
import { BOT_STYLES, getBotProfileById } from './bots.js';

const PIECE_VALUES = Object.freeze({
  [PIECE_TYPES.KING]: 100,
  [PIECE_TYPES.QUEEN]: 9,
  [PIECE_TYPES.ROOK]: 5,
  [PIECE_TYPES.BISHOP]: 3,
  [PIECE_TYPES.KNIGHT]: 3,
  [PIECE_TYPES.PAWN]: 1,
});

const CENTER_SQUARES = new Set(['3-3', '3-4', '4-3', '4-4']);
const EXTENDED_CENTER = new Set([
  '2-2',
  '2-3',
  '2-4',
  '2-5',
  '3-2',
  '3-5',
  '4-2',
  '4-5',
  '5-2',
  '5-3',
  '5-4',
  '5-5',
]);

function pickRandom(items, rng) {
  if (!items || items.length === 0) {
    return null;
  }
  if (items.length === 1) {
    return items[0];
  }
  const index = Math.min(
    items.length - 1,
    Math.max(0, Math.floor(rng() * items.length))
  );
  return items[index];
}

/**
 * Strips opponent's secret king metadata (realKing / decoyKing) before lookahead
 * simulations so bots never cheat and treat enemy disguised pieces honestly.
 */
function sanitizeStateForBot(state, botColor) {
  const opponent = getOpponentColor(botColor);
  const sanitizedBoard = state.board.map((row) =>
    row.map((piece) => {
      if (!piece || piece.color !== opponent) {
        return piece;
      }
      if (
        !hasEffect(piece, EFFECT_TYPES.REAL_KING) &&
        !hasEffect(piece, EFFECT_TYPES.DECOY_KING)
      ) {
        return piece;
      }
      return {
        ...piece,
        effects: (piece.effects ?? []).filter(
          (e) =>
            e.type !== EFFECT_TYPES.REAL_KING &&
            e.type !== EFFECT_TYPES.DECOY_KING
        ),
      };
    })
  );

  return {
    ...state,
    board: sanitizedBoard,
  };
}

/**
 * Selects a fair target for piece-targeted abilities (e.g., Interrogation).
 * Never peeks at which enemy pawn actually holds realKing.
 */
function pickBotAbilityTarget(state, abilityId, botColor, rng) {
  const ability = getAbilityById(abilityId);
  if (!ability || ability.targeting !== ABILITY_TARGETING.PIECE) {
    return null;
  }

  const validTargets = getAbilityValidTargets(state, abilityId, botColor);
  if (validTargets.length === 0) {
    return null;
  }

  if (abilityId === 'interrogation') {
    const opponent = getOpponentColor(botColor);
    const opponentDisguised = hasHiddenKing(state.board, opponent);

    if (opponentDisguised) {
      const unclearedPawns = validTargets.filter(
        ({ piece }) =>
          piece.type === PIECE_TYPES.PAWN &&
          !hasEffect(piece, EFFECT_TYPES.CLEARED)
      );
      if (unclearedPawns.length > 0) {
        const chosen = pickRandom(unclearedPawns, rng);
        return { row: chosen.row, col: chosen.col };
      }
    }

    // Otherwise prefer a random valuable enemy piece (Queen/Rook/Bishop/Knight)
    const valuablePieces = validTargets.filter(
      ({ piece }) => (PIECE_VALUES[piece.type] ?? 0) >= 3
    );
    if (valuablePieces.length > 0) {
      const chosen = pickRandom(valuablePieces, rng);
      return { row: chosen.row, col: chosen.col };
    }
  }

  const chosen = pickRandom(validTargets, rng);
  return chosen ? { row: chosen.row, col: chosen.col } : null;
}

function buildAbilityAction(state, abilityId, botColor, rng) {
  const target = pickBotAbilityTarget(state, abilityId, botColor, rng);
  return { type: 'ability', abilityId, target };
}

function collectLegalMoves(state, color) {
  const allMoves = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = getPieceAt(state.board, row, col);
      if (!piece || piece.color !== color) {
        continue;
      }

      const from = { row, col };
      const legalMoves = getLegalMoves(state, from);
      for (const move of legalMoves) {
        const targetPiece = getPieceAt(state.board, move.row, move.col);
        allMoves.push({
          from,
          to: { row: move.row, col: move.col },
          move,
          piece,
          targetPiece,
        });
      }
    }
  }
  return allMoves;
}

function evalForColor(board, energy, color) {
  const raw = evaluatePosition(
    board,
    energy?.[COLORS.WHITE] ?? 0,
    energy?.[COLORS.BLACK] ?? 0
  );
  if (raw === 'M') {
    // Determine whose king survived
    let hasOwnKing = false;
    for (let r = 0; r < BOARD_SIZE; r += 1) {
      for (let c = 0; c < BOARD_SIZE; c += 1) {
        const p = board[r]?.[c];
        if (p?.type === PIECE_TYPES.KING && p.color === color) {
          hasOwnKing = true;
        }
      }
    }
    return hasOwnKing ? 1000 : -1000;
  }
  return color === COLORS.WHITE ? raw : -raw;
}

function getMaxEnemyCounterThreat(board, botColor) {
  const opponent = getOpponentColor(botColor);
  const pseudoState = {
    board,
    turn: opponent,
    status: GAME_STATUS.PLAYING,
  };

  let maxThreat = 0;
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = board[row]?.[col];
      if (!piece || piece.color !== opponent) continue;
      const moves = getLegalMoves(pseudoState, { row, col });
      for (const move of moves) {
        if (!move.isCapture || move.isWallTarget) continue;
        const target = board[move.row]?.[move.col];
        if (!target) continue;
        const val = PIECE_VALUES[target.type] ?? 0;
        if (val > maxThreat) {
          maxThreat = val;
        }
      }
    }
  }

  return maxThreat;
}

function getCenterBonus(row, col) {
  const key = `${row}-${col}`;
  if (CENTER_SQUARES.has(key)) return 0.35;
  if (EXTENDED_CENTER.has(key)) return 0.14;
  return 0;
}

/**
 * Computes bot thinking delay in ms.
 * Accepts either a botProfile object (using its delayRange) or a legacy rng function.
 */
export function getBotDelayMs(botProfileOrRng = null, rng = Math.random) {
  let activeRng = rng;
  let minMs = BOT_DELAY_MIN_MS;
  let maxMs = BOT_DELAY_MAX_MS;

  if (typeof botProfileOrRng === 'function') {
    activeRng = botProfileOrRng;
  } else if (botProfileOrRng?.delayRange) {
    minMs = botProfileOrRng.delayRange.min ?? BOT_DELAY_MIN_MS;
    maxMs = botProfileOrRng.delayRange.max ?? BOT_DELAY_MAX_MS;
  }

  const span = Math.max(1, maxMs - minMs + 1);
  const raw = Math.floor(activeRng() * span) + minMs;
  return Math.max(minMs, Math.min(maxMs, raw));
}

function chooseNoviceAction(state, allMoves, usableAbilityIds, botColor, profile, rng) {
  // Novice occasionally presses a random card (15%)
  if (usableAbilityIds.length > 0 && rng() < (profile.abilityChance ?? 0.15)) {
    const abilityId = pickRandom(usableAbilityIds, rng);
    return buildAbilityAction(state, abilityId, botColor, rng);
  }

  // Only sometimes notices captures (~35%)
  const realCaptures = allMoves.filter(
    ({ move, targetPiece }) =>
      move.isCapture && !move.isWallTarget && Boolean(targetPiece)
  );
  if (realCaptures.length > 0 && rng() < 0.35) {
    const chosen = pickRandom(realCaptures, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  // Otherwise mostly random safe legal move
  const safeMoves = allMoves.filter(({ move }) => !move.isWallTarget);
  const pool = safeMoves.length > 0 ? safeMoves : allMoves;
  if (pool.length > 0) {
    const chosen = pickRandom(pool, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  if (usableAbilityIds.length > 0) {
    return buildAbilityAction(state, pickRandom(usableAbilityIds, rng), botColor, rng);
  }
  return null;
}

function chooseClassicAction(state, allMoves, usableAbilityIds, botColor, profile, rng) {
  const turnCount = state.turnCount?.[botColor] ?? 0;
  const fairState = sanitizeStateForBot(state, botColor);

  // Classic opening book: e7-e5 or d7-d5 on Black's first move if free
  if (botColor === COLORS.BLACK && turnCount === 0) {
    const classicOpenings = allMoves.filter(
      ({ from, to, piece }) =>
        piece.type === PIECE_TYPES.PAWN &&
        ((from.row === 1 && from.col === 4 && to.row === 3 && to.col === 4) ||
          (from.row === 1 && from.col === 3 && to.row === 3 && to.col === 3))
    );
    if (classicOpenings.length > 0 && rng() < 0.9) {
      const chosen = pickRandom(classicOpenings, rng);
      return { type: 'move', from: chosen.from, to: chosen.to };
    }
  }

  // Classic almost NEVER uses meme cards — only ~5% chance when significantly down in material
  const currentScore = evalForColor(fairState.board, fairState.energy, botColor);
  if (
    usableAbilityIds.length > 0 &&
    currentScore <= -3 &&
    rng() < (profile.abilityChance ?? 0.05)
  ) {
    const abilityId = pickRandom(usableAbilityIds, rng);
    return buildAbilityAction(state, abilityId, botColor, rng);
  }

  // Prefer solid non-wall captures
  const realCaptures = allMoves.filter(
    ({ move, targetPiece }) =>
      move.isCapture && !move.isWallTarget && Boolean(targetPiece)
  );
  if (realCaptures.length > 0) {
    let bestVal = -Infinity;
    for (const c of realCaptures) {
      const v = PIECE_VALUES[c.targetPiece.type] ?? 0;
      if (v > bestVal) bestVal = v;
    }
    const topCaptures = realCaptures.filter(
      (c) => (PIECE_VALUES[c.targetPiece.type] ?? 0) === bestVal
    );
    const chosen = pickRandom(topCaptures, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  // Otherwise favor center control & safe development
  const safeMoves = allMoves.filter(({ move }) => !move.isWallTarget);
  const pool = safeMoves.length > 0 ? safeMoves : allMoves;
  if (pool.length > 0) {
    let bestScore = -Infinity;
    let bestMoves = [];
    for (const candidate of pool) {
      const next = applyMove(fairState, candidate.from, candidate.to, { rng: () => 0.99 });
      const counterThreat = getMaxEnemyCounterThreat(next.board, botColor);
      const centerBonus = getCenterBonus(candidate.to.row, candidate.to.col);
      const devBonus =
        (candidate.piece.type === PIECE_TYPES.KNIGHT ||
          candidate.piece.type === PIECE_TYPES.BISHOP) &&
        candidate.from.row === (botColor === COLORS.BLACK ? 0 : 7)
          ? 0.22
          : 0;
      const score = centerBonus + devBonus - counterThreat * 0.6;
      if (score > bestScore + 0.01) {
        bestScore = score;
        bestMoves = [candidate];
      } else if (Math.abs(score - bestScore) <= 0.01) {
        bestMoves.push(candidate);
      }
    }
    const chosen = pickRandom(bestMoves, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  if (usableAbilityIds.length > 0) {
    return buildAbilityAction(state, pickRandom(usableAbilityIds, rng), botColor, rng);
  }
  return null;
}

function chooseTacticianAction(state, allMoves, usableAbilityIds, botColor, rng) {
  // Always evaluate on a sanitized board so Tactician cannot cheat-peek at enemy hidden king
  const fairState = sanitizeStateForBot(state, botColor);
  const opponent = getOpponentColor(botColor);
  const opponentDisguised = hasHiddenKing(state.board, opponent);

  const currentScore = evalForColor(fairState.board, fairState.energy, botColor);
  const safeMoves = allMoves.filter(({ move }) => !move.isWallTarget);
  const movePool = safeMoves.length > 0 ? safeMoves : allMoves;

  // 1-ply evaluation across all legal moves with hanging-piece protection
  let bestMoveScore = -Infinity;
  let bestMoves = [];

  for (const candidate of movePool) {
    const simulated = applyMove(fairState, candidate.from, candidate.to, {
      rng: () => 0.99,
    });
    const baseEval = evalForColor(simulated.board, simulated.energy, botColor);
    const counterThreat = getMaxEnemyCounterThreat(simulated.board, botColor);
    const centerBonus = getCenterBonus(candidate.to.row, candidate.to.col);

    // Strongly penalize hanging own king or expensive pieces
    const threatPenalty = counterThreat >= 100 ? 500 : counterThreat * 0.72;
    const totalScore = baseEval - threatPenalty + centerBonus;

    if (totalScore > bestMoveScore + 0.05) {
      bestMoveScore = totalScore;
      bestMoves = [candidate];
    } else if (Math.abs(totalScore - bestMoveScore) <= 0.05) {
      bestMoves.push(candidate);
    }
  }

  // Evaluate each usable card in Tactician's deck via honest 1-ply lookahead
  let bestAbilityScore = -Infinity;
  let bestAbilityChoice = null;

  for (const abilityId of usableAbilityIds) {
    const chosenTarget = pickBotAbilityTarget(state, abilityId, botColor, rng);
    const simulated = executeAbility(fairState, abilityId, chosenTarget, {
      player: botColor,
      rng: () => 0.5,
    });
    if (simulated === fairState) continue;

    const afterEval = evalForColor(simulated.board, simulated.energy, botColor);
    const counterThreat = getMaxEnemyCounterThreat(simulated.board, botColor);
    const threatPenalty = counterThreat >= 100 ? 500 : counterThreat * 0.72;

    let tacticalBonus = 0;
    if (abilityId === 'gagarin_cannon') {
      tacticalBonus = 2.2;
    } else if (abilityId === 'peter_first') {
      tacticalBonus = 2.15;
    } else if (abilityId === 'interrogation') {
      const targetPiece = chosenTarget
        ? getPieceAt(fairState.board, chosenTarget.row, chosenTarget.col)
        : null;
      const targetVal = targetPiece ? (PIECE_VALUES[targetPiece.type] ?? 1) : 1;
      tacticalBonus = opponentDisguised ? 2.35 : targetVal >= 3 ? 1.55 : 0.4;
    }

    const score = afterEval - threatPenalty + tacticalBonus;
    const netGain = afterEval - currentScore + tacticalBonus;

    // Never waste cards unless they provide a real advantage
    if (netGain >= 1.25 && score > bestAbilityScore) {
      bestAbilityScore = score;
      bestAbilityChoice = { abilityId, target: chosenTarget };
    }
  }

  if (
    bestAbilityChoice &&
    (bestMoves.length === 0 || bestAbilityScore >= bestMoveScore + 0.35)
  ) {
    return {
      type: 'ability',
      abilityId: bestAbilityChoice.abilityId,
      target: bestAbilityChoice.target,
    };
  }

  if (bestMoves.length > 0) {
    const chosen = pickRandom(bestMoves, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  if (usableAbilityIds.length > 0) {
    return buildAbilityAction(state, pickRandom(usableAbilityIds, rng), botColor, rng);
  }
  return null;
}

function chooseChaosAction(state, allMoves, usableAbilityIds, botColor, profile, rng) {
  // Chaos agent loves breaking rules: 85% chance as soon as a card is usable,
  // strongly prioritizing the most expensive / destructive cards in its deck.
  if (usableAbilityIds.length > 0 && rng() < (profile.abilityChance ?? 0.85)) {
    const sorted = [...usableAbilityIds].sort((a, b) => {
      const costA = getAbilityById(a)?.cost ?? 0;
      const costB = getAbilityById(b)?.cost ?? 0;
      return costB - costA;
    });
    const maxCost = getAbilityById(sorted[0])?.cost ?? 0;
    const topTier = sorted.filter((id) => (getAbilityById(id)?.cost ?? 0) === maxCost);
    const abilityId = pickRandom(topTier, rng);
    return buildAbilityAction(state, abilityId, botColor, rng);
  }

  // Otherwise take highest-value non-wall capture to farm energy fast
  const realCaptures = allMoves.filter(
    ({ move, targetPiece }) =>
      move.isCapture && !move.isWallTarget && Boolean(targetPiece)
  );
  if (realCaptures.length > 0) {
    let bestVal = -Infinity;
    for (const c of realCaptures) {
      const v = PIECE_VALUES[c.targetPiece.type] ?? 0;
      if (v > bestVal) bestVal = v;
    }
    const topCaptures = realCaptures.filter(
      (c) => (PIECE_VALUES[c.targetPiece.type] ?? 0) === bestVal
    );
    const chosen = pickRandom(topCaptures, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  const safeMoves = allMoves.filter(({ move }) => !move.isWallTarget);
  const pool = safeMoves.length > 0 ? safeMoves : allMoves;
  if (pool.length > 0) {
    const chosen = pickRandom(pool, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  if (usableAbilityIds.length > 0) {
    return buildAbilityAction(state, pickRandom(usableAbilityIds, rng), botColor, rng);
  }
  return null;
}

export function chooseBotAction(state, options = {}) {
  const {
    rng = Math.random,
    botColor = COLORS.BLACK,
    abilityChance = BOT_ABILITY_CHANCE,
    botDeck = null,
    botProfile = null,
    botId = null,
  } = options ?? {};

  if (!state || state.status !== GAME_STATUS.PLAYING || state.turn !== botColor) {
    return null;
  }

  const profile =
    botProfile ?? (botId ? getBotProfileById(botId) : null);

  const allMoves = collectLegalMoves(state, botColor);

  // (1) Priority 1: Direct king capture (100% for all bots; ~80% for Novice so it occasionally blunders hilariously)
  const kingCaptures = allMoves.filter(
    ({ move, targetPiece }) =>
      targetPiece &&
      targetPiece.type === PIECE_TYPES.KING &&
      !move.isWallTarget
  );
  if (kingCaptures.length > 0) {
    const shouldTakeKing =
      profile?.style === BOT_STYLES.NOVICE ? rng() < 0.8 : true;
    if (shouldTakeKing) {
      const chosen = pickRandom(kingCaptures, rng);
      return { type: 'move', from: chosen.from, to: chosen.to };
    }
  }

  // Candidate abilities come from explicit botDeck override, then state.decks[botColor] (e.g. Draft),
  // then bot's profile deck, then fallback deck/all abilities.
  const candidateAbilityIds = Array.isArray(botDeck)
    ? botDeck
    : Array.isArray(state.decks?.[botColor])
      ? state.decks[botColor]
      : Array.isArray(profile?.deck)
        ? profile.deck
        : Array.isArray(state.deck)
          ? state.deck
          : ABILITIES.map((ability) => ability.id);

  // Ensure canUseAbility & 1-ply simulations validate against the bot's actual active deck
  const botDeckState =
    state.decks?.[botColor] === candidateAbilityIds
      ? state
      : {
          ...state,
          decks: {
            ...(state.decks ?? {}),
            [botColor]: candidateAbilityIds,
          },
        };

  const usableAbilityIds = candidateAbilityIds.filter((abilityId) =>
    canUseAbility(botDeckState, abilityId, botColor)
  );

  // Dispatch to character-specific strategy when a bot profile is supplied
  if (profile?.style === BOT_STYLES.NOVICE) {
    return chooseNoviceAction(botDeckState, allMoves, usableAbilityIds, botColor, profile, rng);
  }
  if (profile?.style === BOT_STYLES.CLASSIC) {
    return chooseClassicAction(
      botDeckState,
      allMoves,
      usableAbilityIds,
      botColor,
      profile,
      rng
    );
  }
  if (profile?.style === BOT_STYLES.TACTICIAN) {
    return chooseTacticianAction(botDeckState, allMoves, usableAbilityIds, botColor, rng);
  }
  if (profile?.style === BOT_STYLES.CHAOS) {
    return chooseChaosAction(botDeckState, allMoves, usableAbilityIds, botColor, profile, rng);
  }

  // Legacy default behavior (when called without a profile)
  if (usableAbilityIds.length > 0 && rng() < abilityChance) {
    const abilityId = pickRandom(usableAbilityIds, rng);
    return buildAbilityAction(state, abilityId, botColor, rng);
  }

  const realCaptures = allMoves.filter(
    ({ move, targetPiece }) =>
      move.isCapture && !move.isWallTarget && Boolean(targetPiece)
  );
  if (realCaptures.length > 0) {
    let bestValue = -Infinity;
    for (const candidate of realCaptures) {
      const value = PIECE_VALUES[candidate.targetPiece.type] ?? 0;
      if (value > bestValue) {
        bestValue = value;
      }
    }
    const bestCaptures = realCaptures.filter(
      (candidate) => (PIECE_VALUES[candidate.targetPiece.type] ?? 0) === bestValue
    );
    const chosen = pickRandom(bestCaptures, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  if (allMoves.length > 0) {
    const nonWallMoves = allMoves.filter(({ move }) => !move.isWallTarget);
    const pool = nonWallMoves.length > 0 ? nonWallMoves : allMoves;
    const chosen = pickRandom(pool, rng);
    return { type: 'move', from: chosen.from, to: chosen.to };
  }

  if (usableAbilityIds.length > 0) {
    const abilityId = pickRandom(usableAbilityIds, rng);
    return buildAbilityAction(state, abilityId, botColor, rng);
  }

  return null;
}
