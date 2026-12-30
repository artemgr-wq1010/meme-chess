import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import {
  addPieceEffect,
  getPiecesInArea,
  hasEffect,
} from '../boardHelpers.js';

const PERMANENT_TURNS = 999;
const MIN_PAWNS_REQUIRED = 2;

function getPlayerVisibleKing(board, player) {
  const kings = getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === player &&
      piece.type === PIECE_TYPES.KING &&
      !hasEffect(piece, EFFECT_TYPES.DECOY_KING)
  );
  return kings[0] ?? null;
}

function hasActiveDisguise(board, player) {
  return (
    getPiecesInArea(
      board,
      null,
      (piece) =>
        piece.color === player &&
        (hasEffect(piece, EFFECT_TYPES.DECOY_KING) ||
          hasEffect(piece, EFFECT_TYPES.REAL_KING))
    ).length > 0
  );
}

function getEligiblePawns(board, player) {
  return getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === player &&
      piece.type === PIECE_TYPES.PAWN &&
      !hasEffect(piece, EFFECT_TYPES.WALL)
  );
}

export const peterFirstAbility = Object.freeze({
  id: 'peter_first',
  name: 'Дебют Петра I',
  category: ABILITY_CATEGORIES.OPENING,
  cost: 4,
  description:
    'Доступна в первые 3 хода. Твой король становится двойником, а настоящий король тайно прячется в одной из твоих пешек.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: 1,
  onlyFirstTurns: 3,
  fx: Object.freeze({
    animation: 'peter_disguise',
    shake: false,
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.KING, color: COLORS.WHITE, x: 2, y: 0, effect: 'decoy' },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 1, y: 2 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 2, y: 2 },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 3, y: 2, effect: 'secretKing' },
      { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, x: 4, y: 2 },
    ],
    highlights: [
      { x: 2, y: 0, color: '#f59e0b' },
      { x: 3, y: 2, color: '#f59e0b' },
    ],
    arrows: [],
    badges: [{ x: 2, y: 0, type: '??' }],
    markers: [{ x: 3, y: 2, type: 'secretKing' }],
  }),

  canUse(state, player) {
    if (hasActiveDisguise(state.board, player)) {
      return false;
    }
    const visibleKing = getPlayerVisibleKing(state.board, player);
    if (!visibleKing) {
      return false;
    }
    const pawns = getEligiblePawns(state.board, player);
    return pawns.length >= MIN_PAWNS_REQUIRED;
  },

  execute(state, player, _target = null, context = {}) {
    if (hasActiveDisguise(state.board, player)) {
      return state;
    }

    const visibleKing = getPlayerVisibleKing(state.board, player);
    const pawns = getEligiblePawns(state.board, player);
    if (!visibleKing || pawns.length < MIN_PAWNS_REQUIRED) {
      return state;
    }

    const rng = context.rng ?? Math.random;
    const chosenIndex = Math.min(
      pawns.length - 1,
      Math.max(0, Math.floor(rng() * pawns.length))
    );
    const chosenPawn = pawns[chosenIndex];

    let nextBoard = addPieceEffect(state.board, visibleKing.row, visibleKing.col, {
      type: EFFECT_TYPES.DECOY_KING,
      turnsLeft: PERMANENT_TURNS,
    });

    nextBoard = addPieceEffect(nextBoard, chosenPawn.row, chosenPawn.col, {
      type: EFFECT_TYPES.REAL_KING,
      turnsLeft: PERMANENT_TURNS,
    });

    // Flash ALL own pawns simultaneously so opponent cannot see which pawn was chosen
    const affectedSquares = pawns.map((pawn) => ({
      row: pawn.row,
      col: pawn.col,
    }));

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        // Pin badge to decoy king square so the secret pawn is never leaked
        to: { row: visibleKing.row, col: visibleKing.col },
        affectedSquares,
        vfxData: {
          to: { row: visibleKing.row, col: visibleKing.col },
          // Identical synchronized rings on ALL own pawns + decoy king (zero leak of realKing!)
          affectedCells: [
            ...affectedSquares,
            { row: visibleKing.row, col: visibleKing.col },
          ],
          kingCell: { row: visibleKing.row, col: visibleKing.col },
          meta: { pawnCount: pawns.length },
        },
        summaryDetail: 'Король скрылся среди пешек',
        logNote: 'Король оставил двойника и тайно скрылся среди пешек!',
      },
    };
  },
});
