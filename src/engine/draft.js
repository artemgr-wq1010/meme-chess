import { COLORS, OPPONENT_MODES } from './constants.js';
import { getOpponentColor } from './boardHelpers.js';
import { ABILITIES } from './abilities/index.js';

export const DRAFT_ROUNDS = 4;

/**
 * Shuffles available abilities and creates 4 unique pairs (8 distinct cards, no repeats).
 */
export function generateDraftPairs(abilities = ABILITIES, rng = Math.random) {
  const pool = [...abilities];

  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const pairs = [];
  const needed = DRAFT_ROUNDS * 2;
  const selected = pool.slice(0, Math.min(needed, pool.length));

  for (let i = 0; i + 1 < selected.length && pairs.length < DRAFT_ROUNDS; i += 2) {
    pairs.push([selected[i], selected[i + 1]]);
  }

  return pairs;
}

/**
 * Determines which side picks in a given draft round (0-indexed: 0..3).
 * - Against Bot: White (player) chooses all 4 rounds.
 * - Pass & Play: alternating White -> Black -> White -> Black.
 */
export function getDraftPickerColor(roundIndex, opponentMode) {
  if (opponentMode === OPPONENT_MODES.PASS_AND_PLAY) {
    return roundIndex % 2 === 0 ? COLORS.WHITE : COLORS.BLACK;
  }
  return COLORS.WHITE;
}

/**
 * Applies a single draft choice: chosen card goes to pickerColor,
 * the unchosen card goes to the opponent.
 */
export function resolveDraftPick(pair, chosenIndex, pickerColor) {
  if (!Array.isArray(pair) || pair.length !== 2) {
    return null;
  }
  const safeIndex = chosenIndex === 1 ? 1 : 0;
  const otherIndex = safeIndex === 0 ? 1 : 0;
  const opponentColor = getOpponentColor(pickerColor);

  return {
    pickerColor,
    opponentColor,
    pickedCard: pair[safeIndex],
    givenCard: pair[otherIndex],
  };
}
