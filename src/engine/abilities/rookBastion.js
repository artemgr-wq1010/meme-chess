import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  BOARD_SIZE,
  COLORS,
  PIECE_TYPES,
} from '../constants.js';
import {
  getEmptyCells,
  getPiecesInArea,
  spawnPiece,
} from '../boardHelpers.js';

function getPlayerHalfArea(player) {
  return player === COLORS.WHITE
    ? { startRow: 4, endRow: 7, startCol: 0, endCol: BOARD_SIZE - 1 }
    : { startRow: 0, endRow: 3, startCol: 0, endCol: BOARD_SIZE - 1 };
}

function getCandidateBlocks(player, isLastStand) {
  // White half: rows 4..7 (ranks 4..1); Black half: rows 0..3 (ranks 8..5)
  // Prefer flank columns a-d (cols 0..3) and a dense 2x2 (or 3x2) block.
  const blockWidth = isLastStand ? 3 : 2;
  const blockHeight = 2;
  const rowStarts = player === COLORS.WHITE ? [5, 4, 6] : [1, 2, 0];
  const flankColStarts = isLastStand ? [0, 1] : [0, 1, 2];
  const fallbackColStarts = isLastStand ? [2, 3, 4, 5] : [3, 4, 5, 6];
  const colStarts = [...flankColStarts, ...fallbackColStarts];

  const blocks = [];
  for (const r0 of rowStarts) {
    for (const c0 of colStarts) {
      const cells = [];
      for (let dr = 0; dr < blockHeight; dr += 1) {
        for (let dc = 0; dc < blockWidth; dc += 1) {
          cells.push({ row: r0 + dr, col: c0 + dc });
        }
      }
      blocks.push({
        cells,
        inFlank: c0 + blockWidth - 1 <= 3,
        centerRow: r0 + (blockHeight - 1) / 2,
        centerCol: c0 + (blockWidth - 1) / 2,
      });
    }
  }
  return blocks;
}

function selectBastionSquares(board, player, targetCount) {
  const halfArea = getPlayerHalfArea(player);
  const allHalfEmpty = getEmptyCells(board, halfArea);
  if (allHalfEmpty.length === 0) {
    return [];
  }

  const isLastStand = targetCount === 6;
  const blocks = getCandidateBlocks(player, isLastStand);

  let bestBlock = null;
  let bestEmptyInBlock = [];

  for (const block of blocks) {
    const emptyInBlock = block.cells.filter(
      ({ row, col }) => board[row]?.[col] === null
    );
    if (emptyInBlock.length === targetCount && block.inFlank) {
      return emptyInBlock;
    }
    if (
      !bestBlock ||
      emptyInBlock.length > bestEmptyInBlock.length ||
      (emptyInBlock.length === bestEmptyInBlock.length &&
        block.inFlank &&
        !bestBlock.inFlank)
    ) {
      bestBlock = block;
      bestEmptyInBlock = emptyInBlock;
    }
  }

  const chosen = [...bestEmptyInBlock];
  const chosenSet = new Set(chosen.map((c) => `${c.row}-${c.col}`));

  if (chosen.length < targetCount) {
    const anchorRow = bestBlock ? bestBlock.centerRow : player === COLORS.WHITE ? 5.5 : 1.5;
    const anchorCol = bestBlock ? bestBlock.centerCol : 1.5;

    const remaining = allHalfEmpty
      .filter((cell) => !chosenSet.has(`${cell.row}-${cell.col}`))
      .sort((a, b) => {
        // Prioritize a-d flank first, then closest to the bastion anchor
        const aFlank = a.col <= 3 ? 0 : 1;
        const bFlank = b.col <= 3 ? 0 : 1;
        if (aFlank !== bFlank) return aFlank - bFlank;

        const distA =
          (a.row - anchorRow) ** 2 + (a.col - anchorCol) ** 2;
        const distB =
          (b.row - anchorRow) ** 2 + (b.col - anchorCol) ** 2;
        return distA - distB;
      });

    for (const cell of remaining) {
      if (chosen.length >= targetCount) break;
      chosen.push(cell);
    }
  }

  return chosen.slice(0, targetCount);
}

export const rookBastionAbility = Object.freeze({
  id: 'rook_bastion',
  name: 'Бастион ладей',
  category: ABILITY_CATEGORIES.DEFENSE,
  cost: 7,
  description:
    'Ставит плотный блок из 4 боевых ладей (2x2) на свободные клетки твоего фланга. Если у тебя осталось 2 или меньше фигур — ставит 6 ладей (3x2).',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: 1,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'bastion_flash',
    shake: 'medium',
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.KNIGHT, color: COLORS.BLACK, x: 4, y: 1 },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 1, y: 1 },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 2, y: 1 },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 1, y: 2 },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 2, y: 2 },
      { type: PIECE_TYPES.KING, color: COLORS.WHITE, x: 4, y: 3 },
    ],
    highlights: [
      { x: 1, y: 1, color: '#3b82f6' },
      { x: 2, y: 1, color: '#3b82f6' },
      { x: 1, y: 2, color: '#3b82f6' },
      { x: 2, y: 2, color: '#3b82f6' },
    ],
    arrows: [],
    badges: [{ x: 2, y: 1, type: '!!' }],
    markers: [],
  }),

  canUse(state, player) {
    return getEmptyCells(state.board, getPlayerHalfArea(player)).length > 0;
  },

  execute(state, player, _target = null, context = {}) {
    const ownPiecesCount = getPiecesInArea(
      state.board,
      null,
      (piece) => piece.color === player
    ).length;

    const targetCount = ownPiecesCount <= 2 ? 6 : 4;
    const squares = selectBastionSquares(state.board, player, targetCount);

    if (squares.length === 0) {
      return state;
    }

    const colorPrefix = player === COLORS.WHITE ? 'w' : 'b';
    const seq = context.moveNumber ?? state.moveHistory.length + 1;
    let nextBoard = state.board;

    squares.forEach((cell, idx) => {
      // Combat rooks: regular rooks with NO wall effect (can move, attack, and be captured)
      nextBoard = spawnPiece(nextBoard, cell.row, cell.col, {
        id: `${colorPrefix}-bastion-rook-${cell.row}-${cell.col}-${seq}-${idx}`,
        type: PIECE_TYPES.ROOK,
        color: player,
        effects: [],
      });
    });

    const focusSquare = squares[0];

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: null,
        to: focusSquare,
        affectedSquares: squares,
        vfxData: {
          spawnedCells: squares,
          affectedCells: squares,
          meta: { count: squares.length },
        },
        summaryDetail: `+${squares.length} лад.`,
      },
    };
  },
});
