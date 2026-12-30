import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import {
  getEmptyCells,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  movePiece,
  spawnPiece,
} from '../boardHelpers.js';

const MAX_KNIGHTS_TO_SPAWN = 4;
// Center-out column priority: c, d, e, f, then b, g, a, h
const KNIGHT_COL_PRIORITY = Object.freeze([2, 3, 4, 5, 1, 6, 0, 7]);
// Central cluster columns c-f (d, e first, then c, f)
const HERD_COL_PRIORITY = Object.freeze([3, 4, 2, 5]);

function getKnightSpawnRow(player) {
  // Rank 3 for white (row 5), Rank 6 for black (row 2)
  return player === COLORS.WHITE ? 5 : 2;
}

function getHerdZoneRows(opponentColor) {
  // Black pawns herded into ranks 5-6 (rows 3, 2); White pawns into ranks 3-4 (rows 4, 5)
  return opponentColor === COLORS.BLACK ? [3, 2] : [4, 5];
}

function getHerdZoneSquares(opponentColor) {
  const rows = getHerdZoneRows(opponentColor);
  const squares = [];
  for (const row of rows) {
    for (const col of HERD_COL_PRIORITY) {
      squares.push({ row, col });
    }
  }
  return squares;
}

function getMovableEnemyPawns(board, opponentColor) {
  return getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === opponentColor &&
      piece.type === PIECE_TYPES.PAWN &&
      !hasEffect(piece, EFFECT_TYPES.WALL) &&
      !hasEffect(piece, EFFECT_TYPES.TRAPPED)
  );
}

function getKnightSpawnSquares(board, player) {
  const spawnRow = getKnightSpawnRow(player);
  const available = [];
  for (const col of KNIGHT_COL_PRIORITY) {
    if (board[spawnRow]?.[col] === null) {
      available.push({ row: spawnRow, col });
    }
    if (available.length >= MAX_KNIGHTS_TO_SPAWN) {
      break;
    }
  }
  return available;
}

export const knightRoundupAbility = Object.freeze({
  id: 'knight_roundup',
  name: 'Конная облава',
  category: ABILITY_CATEGORIES.OPENING,
  cost: 5,
  description:
    'Доступна в первые 4 хода. Выставляет до 4 коней на 3-ю линию и сгоняет вражеских пешек в плотную кучу к центру.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: 1,
  onlyFirstTurns: 4,
  fx: Object.freeze({
    animation: 'roundup_flash',
    shake: false,
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 2, y: 0 },
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 3, y: 0 },
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 2, y: 1 },
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 3, y: 1 },
      { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, x: 1, y: 3 },
      { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, x: 2, y: 3 },
      { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, x: 3, y: 3 },
      { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, x: 4, y: 3 },
    ],
    highlights: [
      { x: 2, y: 0, color: '#f59e0b' },
      { x: 3, y: 0, color: '#f59e0b' },
      { x: 2, y: 1, color: '#f59e0b' },
      { x: 3, y: 1, color: '#f59e0b' },
      { x: 1, y: 3, color: '#f59e0b' },
      { x: 2, y: 3, color: '#f59e0b' },
      { x: 3, y: 3, color: '#f59e0b' },
      { x: 4, y: 3, color: '#f59e0b' },
    ],
    arrows: [
      { from: [0, 1], to: [2, 1], color: '#f59e0b' },
      { from: [5, 1], to: [3, 1], color: '#f59e0b' },
    ],
    badges: [{ x: 3, y: 3, type: '!!' }],
    markers: [],
  }),

  canUse(state, player) {
    if (getKnightSpawnSquares(state.board, player).length > 0) {
      return true;
    }

    const opponent = getOpponentColor(player);
    const zoneSquares = getHerdZoneSquares(opponent);
    const zoneSet = new Set(zoneSquares.map((sq) => `${sq.row}-${sq.col}`));
    const emptyZone = zoneSquares.filter(
      ({ row, col }) => state.board[row]?.[col] === null
    );
    const outsidePawns = getMovableEnemyPawns(state.board, opponent).filter(
      (p) => !zoneSet.has(`${p.row}-${p.col}`)
    );

    return emptyZone.length > 0 && outsidePawns.length > 0;
  },

  execute(state, player, _target = null, context = {}) {
    const opponent = getOpponentColor(player);
    const colorPrefix = player === COLORS.WHITE ? 'w' : 'b';
    const seq = context.moveNumber ?? state.moveHistory.length + 1;

    let nextBoard = state.board;
    const affectedSquares = [];

    // 1. Spawn up to 4 own knights on rank 3 (white) or rank 6 (black), center-first
    const knightSquares = getKnightSpawnSquares(nextBoard, player);
    knightSquares.forEach((cell, idx) => {
      nextBoard = spawnPiece(nextBoard, cell.row, cell.col, {
        id: `${colorPrefix}-roundup-knight-${cell.row}-${cell.col}-${seq}-${idx}`,
        type: PIECE_TYPES.KNIGHT,
        color: player,
        effects: [],
      });
      affectedSquares.push({ row: cell.row, col: cell.col });
    });

    // 2. Herd opponent pawns (without wall/trapped) tightly into the central zone (cols c-f)
    const zoneSquares = getHerdZoneSquares(opponent);
    const zoneSet = new Set(zoneSquares.map((sq) => `${sq.row}-${sq.col}`));

    const emptyZoneSquares = zoneSquares.filter(
      ({ row, col }) => nextBoard[row]?.[col] === null
    );

    // Pick pawns outside the central cluster first (farthest from center first for dramatic herding)
    const outsidePawns = getMovableEnemyPawns(nextBoard, opponent)
      .filter((p) => !zoneSet.has(`${p.row}-${p.col}`))
      .sort((a, b) => Math.abs(b.col - 3.5) - Math.abs(a.col - 3.5));

    const moveCount = Math.min(outsidePawns.length, emptyZoneSquares.length);
    const movedPairs = [];
    for (let i = 0; i < moveCount; i += 1) {
      const pawn = outsidePawns[i];
      const targetCell = emptyZoneSquares[i];
      // movePiece automatically preserves all existing pawn.effects
      const moved = movePiece(
        nextBoard,
        { row: pawn.row, col: pawn.col },
        targetCell
      );
      nextBoard = moved.board;
      affectedSquares.push({ row: targetCell.row, col: targetCell.col });
      movedPairs.push({
        from: { row: pawn.row, col: pawn.col },
        to: { row: targetCell.row, col: targetCell.col },
      });
    }

    if (affectedSquares.length === 0) {
      return state;
    }

    const focusSquare = knightSquares[0] ?? affectedSquares[0];
    const parts = [];
    if (knightSquares.length > 0) parts.push(`+${knightSquares.length} кон.`);
    if (moveCount > 0) parts.push(`согнано ${moveCount} пеш.`);

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares,
        vfxData: {
          spawnedCells: knightSquares,
          affectedCells: affectedSquares,
          movedPairs,
        },
        summaryDetail: parts.join(', '),
      },
    };
  },
});
