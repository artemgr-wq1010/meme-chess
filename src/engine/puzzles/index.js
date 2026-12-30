import { p01BerlinPuzzle } from './p01_berlin.js';
import { p02FanPuzzle } from './p02_fan.js';
import { p03InterrogationPuzzle } from './p03_interrogation.js';
import { p04WallTrapPuzzle } from './p04_wall_trap.js';
import { p05NapoleonPuzzle } from './p05_napoleon.js';
import { p06GagarinPuzzle } from './p06_gagarin.js';
import { p07PrisonPuzzle } from './p07_prison.js';
import { p08HordePuzzle } from './p08_horde.js';
import { p09SnakeCollapsePuzzle } from './p09_snake_collapse.js';
import { p10DecoyTrapPuzzle } from './p10_decoy_trap.js';
import { p11CoupPuzzle } from './p11_coup.js';
import { p12QueenLinePuzzle } from './p12_queen_line.js';

export * from './helpers.js';

/**
 * Single source of truth for all tactical meme puzzles, sorted by number.
 * Add new puzzle files in src/engine/puzzles/ and append them here.
 */
export const PUZZLES = Object.freeze(
  [
    p01BerlinPuzzle,
    p02FanPuzzle,
    p03InterrogationPuzzle,
    p04WallTrapPuzzle,
    p05NapoleonPuzzle,
    p06GagarinPuzzle,
    p07PrisonPuzzle,
    p08HordePuzzle,
    p09SnakeCollapsePuzzle,
    p10DecoyTrapPuzzle,
    p11CoupPuzzle,
    p12QueenLinePuzzle,
  ].sort((a, b) => a.number - b.number)
);

const PUZZLE_MAP = new Map(PUZZLES.map((puzzle) => [puzzle.id, puzzle]));

export function getPuzzleById(puzzleId) {
  return PUZZLE_MAP.get(puzzleId) ?? null;
}
