import { logicalToVisual } from '../../utils/boardCoords.js';

export function isValidCell(cell) {
  return (
    Boolean(cell) &&
    typeof cell.row === 'number' &&
    typeof cell.col === 'number' &&
    cell.row >= 0 &&
    cell.row < 8 &&
    cell.col >= 0 &&
    cell.col < 8
  );
}

/**
 * Converts logical { row, col } into 800x800 SVG center coordinates respecting isFlipped.
 */
export function cellToSvgCenter(cell, isFlipped) {
  const { vRow, vCol } = logicalToVisual(cell.row, cell.col, isFlipped);
  return {
    x: (vCol + 0.5) * 100,
    y: (vRow + 0.5) * 100,
  };
}

/**
 * Converts logical { row, col } into 800x800 SVG top-left rect respecting isFlipped.
 */
export function cellToSvgRect(cell, isFlipped) {
  const { vRow, vCol } = logicalToVisual(cell.row, cell.col, isFlipped);
  return {
    x: vCol * 100,
    y: vRow * 100,
    size: 100,
  };
}
