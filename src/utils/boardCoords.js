export const BOARD_DIMENSION = 8;

/**
 * Translates logical board coordinates (row 0..7, col 0..7)
 * into visual grid coordinates (vRow 0..7, vCol 0..7) respecting board flip.
 */
export function logicalToVisual(row, col, isFlipped = false) {
  return isFlipped
    ? { vRow: BOARD_DIMENSION - 1 - row, vCol: BOARD_DIMENSION - 1 - col }
    : { vRow: row, vCol: col };
}

/**
 * Translates visual grid coordinates (vRow 0..7, vCol 0..7)
 * back into logical board coordinates (row 0..7, col 0..7).
 */
export function visualToLogical(vRow, vCol, isFlipped = false) {
  return isFlipped
    ? { row: BOARD_DIMENSION - 1 - vRow, col: BOARD_DIMENSION - 1 - vCol }
    : { row: vRow, col: vCol };
}

/**
 * Converts a pointer's clientX/clientY into logical { row, col } using the board's bounding rect.
 * Returns null when the pointer is outside the board.
 */
export function clientPointToSquare(clientX, clientY, rect, isFlipped = false) {
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  const relX = clientX - rect.left;
  const relY = clientY - rect.top;
  if (relX < 0 || relY < 0 || relX >= rect.width || relY >= rect.height) {
    return null;
  }

  const vCol = Math.min(
    BOARD_DIMENSION - 1,
    Math.max(0, Math.floor((relX / rect.width) * BOARD_DIMENSION))
  );
  const vRow = Math.min(
    BOARD_DIMENSION - 1,
    Math.max(0, Math.floor((relY / rect.height) * BOARD_DIMENSION))
  );

  return visualToLogical(vRow, vCol, isFlipped);
}
