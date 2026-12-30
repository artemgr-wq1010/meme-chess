import { BOARD_SIZE, COLORS, FILES, PIECE_TYPES } from './constants.js';

const BACK_RANK = [
  PIECE_TYPES.ROOK,
  PIECE_TYPES.KNIGHT,
  PIECE_TYPES.BISHOP,
  PIECE_TYPES.QUEEN,
  PIECE_TYPES.KING,
  PIECE_TYPES.BISHOP,
  PIECE_TYPES.KNIGHT,
  PIECE_TYPES.ROOK,
];

export function cloneEffects(effects = []) {
  return effects.map((effect) => ({
    ...effect,
    type: effect.type,
    turnsLeft: effect.turnsLeft ?? null,
  }));
}

export function createPiece({ id, type, color, effects = [] }) {
  return {
    id,
    type,
    color,
    effects: cloneEffects(effects),
  };
}

export function createCell(effects = []) {
  return {
    effects: cloneEffects(effects),
  };
}

export function isInsideBoard(row, col) {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

export function toSquare(row, col) {
  if (!isInsideBoard(row, col)) {
    return null;
  }
  return `${FILES[col]}${BOARD_SIZE - row}`;
}

export function fromSquare(square) {
  if (typeof square !== 'string' || square.length !== 2) {
    return null;
  }
  const col = FILES.indexOf(square[0].toLowerCase());
  const rank = Number(square[1]);
  const row = BOARD_SIZE - rank;

  if (col === -1 || Number.isNaN(rank) || !isInsideBoard(row, col)) {
    return null;
  }
  return { row, col };
}

export function createInitialBoard() {
  const board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null)
  );

  for (let col = 0; col < BOARD_SIZE; col += 1) {
    const backType = BACK_RANK[col];

    board[0][col] = createPiece({
      id: `b-${backType}-${col}`,
      type: backType,
      color: COLORS.BLACK,
    });

    board[1][col] = createPiece({
      id: `b-pawn-${col}`,
      type: PIECE_TYPES.PAWN,
      color: COLORS.BLACK,
    });

    board[6][col] = createPiece({
      id: `w-pawn-${col}`,
      type: PIECE_TYPES.PAWN,
      color: COLORS.WHITE,
    });

    board[7][col] = createPiece({
      id: `w-${backType}-${col}`,
      type: backType,
      color: COLORS.WHITE,
    });
  }

  return board;
}

export function createInitialCells() {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => createCell())
  );
}

export function cloneBoard(board) {
  return board.map((row) =>
    row.map((piece) =>
      piece ? { ...piece, effects: cloneEffects(piece.effects) } : null
    )
  );
}

export function cloneCells(cells) {
  return cells.map((row) =>
    row.map((cell) => createCell(cell?.effects ?? []))
  );
}

export function getPieceAt(board, row, col) {
  if (!isInsideBoard(row, col)) {
    return null;
  }
  return board[row][col];
}

export function getCellAt(cells, row, col) {
  if (!isInsideBoard(row, col)) {
    return null;
  }
  return cells[row][col];
}
