import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { isInsideBoard, toSquare } from '../board.js';
import {
  addEffect,
  addPieceEffect,
  changeColor,
  getEmptyCells,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  isProtectedKing,
  movePiece,
} from '../boardHelpers.js';

const MAX_SNAKE_STEPS = 12;
const MAX_CONVERTED = 3;
const PERMANENT_TURNS = 999;

const ORTHO_DIRS = Object.freeze([
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]);

const HEAD_VALUE = Object.freeze({
  [PIECE_TYPES.QUEEN]: 9,
  [PIECE_TYPES.ROOK]: 5,
  [PIECE_TYPES.BISHOP]: 3,
  [PIECE_TYPES.KNIGHT]: 3,
  [PIECE_TYPES.PAWN]: 1,
});

function centerDistSq(row, col) {
  const dr = row - 3.5;
  const dc = col - 3.5;
  return dr * dr + dc * dc;
}

function selectSnakeHead(board, player) {
  const candidates = getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === player &&
      piece.type !== PIECE_TYPES.KING &&
      !hasEffect(piece, EFFECT_TYPES.DECOY_KING) &&
      !hasEffect(piece, EFFECT_TYPES.REAL_KING) &&
      !hasEffect(piece, EFFECT_TYPES.WALL)
  );

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => {
    const valDiff = (HEAD_VALUE[b.piece.type] ?? 0) - (HEAD_VALUE[a.piece.type] ?? 0);
    if (valDiff !== 0) return valDiff;
    const distDiff = centerDistSq(a.row, a.col) - centerDistSq(b.row, b.col);
    if (distDiff !== 0) return distDiff;
    if (a.row !== b.row) return a.row - b.row;
    return a.col - b.col;
  });

  return candidates[0];
}

function isPassableForSnake(piece) {
  if (!piece) {
    return true;
  }
  if (
    piece.type === PIECE_TYPES.KING ||
    hasEffect(piece, EFFECT_TYPES.REAL_KING) ||
    hasEffect(piece, EFFECT_TYPES.WALL)
  ) {
    return false;
  }
  return true;
}

function isConvertibleEnemy(piece, player, convertedKeySet, key) {
  if (!piece || piece.color === player || convertedKeySet.has(key)) {
    return false;
  }
  return (
    !isProtectedKing(piece) &&
    !hasEffect(piece, EFFECT_TYPES.WALL)
  );
}

/**
 * Orthogonal BFS (no diagonals, never revisits cells in visitedSet)
 * up to maxDepth steps. Returns step array [[r, c], ...] excluding start.
 */
function findOrthogonalPath(board, start, maxDepth, visitedSet, isGoalFn) {
  if (maxDepth <= 0) {
    return null;
  }

  const startKey = `${start[0]},${start[1]}`;
  const queue = [{ row: start[0], col: start[1], depth: 0 }];
  const parent = new Map();
  const seen = new Set([startKey]);

  let headIdx = 0;
  while (headIdx < queue.length) {
    const curr = queue[headIdx];
    headIdx += 1;

    if (curr.depth >= maxDepth) {
      continue;
    }

    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = curr.row + dr;
      const nc = curr.col + dc;
      if (!isInsideBoard(nr, nc)) continue;

      const key = `${nr},${nc}`;
      if (seen.has(key) || visitedSet.has(key)) continue;

      const occupant = board[nr]?.[nc] ?? null;
      if (!isPassableForSnake(occupant)) continue;

      seen.add(key);
      parent.set(key, `${curr.row},${curr.col}`);

      if (isGoalFn(nr, nc, occupant)) {
        const steps = [];
        let cursor = key;
        while (cursor && cursor !== startKey) {
          const [rStr, cStr] = cursor.split(',');
          steps.push([Number(rStr), Number(cStr)]);
          cursor = parent.get(cursor);
        }
        steps.reverse();
        return steps;
      }

      queue.push({ row: nr, col: nc, depth: curr.depth + 1 });
    }
  }

  return null;
}

function countFreeOrthoAfterMove(board, targetRow, targetCol, headStart) {
  let free = 0;
  for (const [dr, dc] of ORTHO_DIRS) {
    const nr = targetRow + dr;
    const nc = targetCol + dc;
    if (!isInsideBoard(nr, nc)) continue;
    const isVacatedStart = nr === headStart.row && nc === headStart.col;
    if (isVacatedStart || board[nr]?.[nc] === null) {
      free += 1;
    }
  }
  return free;
}

export const snakeGambitAbility = Object.freeze({
  id: 'snakeGambit',
  name: 'Змейка',
  category: ABILITY_CATEGORIES.ULTIMATE,
  cost: 8,
  description:
    'Твоя главная фигура делает рывок змейкой, съедая и переманивая до 3 вражеских фигур. Если голова погибнет или окажется зажата со всех сторон — фигуры вернутся врагу.',
  targeting: ABILITY_TARGETING.INSTANT,
  maxUsesPerMatch: 1,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'snake_gambit',
    shake: 'medium',
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, x: 1, y: 1, effect: 'snakeConverted' },
      { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, x: 3, y: 1, effect: 'snakeConverted' },
      { type: PIECE_TYPES.BISHOP, color: COLORS.WHITE, x: 3, y: 2, effect: 'snakeConverted' },
      { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, x: 4, y: 2, effect: 'snakeHead' },
      { type: PIECE_TYPES.KING, color: COLORS.BLACK, x: 5, y: 0 },
    ],
    highlights: [
      { x: 1, y: 1, color: '#22c55e' },
      { x: 3, y: 1, color: '#22c55e' },
      { x: 3, y: 2, color: '#22c55e' },
      { x: 4, y: 2, color: '#22c55e' },
    ],
    path: [
      [1, 3],
      [1, 2],
      [1, 1],
      [2, 1],
      [3, 1],
      [3, 2],
      [4, 2],
    ],
    arrows: [],
    badges: [{ x: 4, y: 2, type: '!!' }],
    markers: [],
  }),

  canUse(state, player) {
    return Boolean(selectSnakeHead(state.board, player));
  },

  execute(state, player) {
    const head = selectSnakeHead(state.board, player);
    if (!head) {
      return state;
    }

    const opponent = getOpponentColor(player);
    const headStart = { row: head.row, col: head.col };
    const visited = new Set([`${head.row},${head.col}`]);
    const path = [[head.row, head.col]];
    const converted = [];
    const convertedKeySet = new Set();

    // 1. Greedy orthogonal chase: up to 12 steps, converting up to 3 nearest enemy pieces
    while (
      converted.length < MAX_CONVERTED &&
      path.length - 1 < MAX_SNAKE_STEPS
    ) {
      const current = path[path.length - 1];
      const remainingSteps = MAX_SNAKE_STEPS - (path.length - 1);

      const segment = findOrthogonalPath(
        state.board,
        current,
        remainingSteps,
        visited,
        (r, c, piece) =>
          isConvertibleEnemy(piece, player, convertedKeySet, `${r},${c}`)
      );

      if (!segment || segment.length === 0) {
        break;
      }

      for (const [r, c] of segment) {
        const key = `${r},${c}`;
        visited.add(key);
        path.push([r, c]);

        const occupant = state.board[r]?.[c] ?? null;
        if (
          isConvertibleEnemy(occupant, player, convertedKeySet, key) &&
          converted.length < MAX_CONVERTED
        ) {
          converted.push({ row: r, col: c, piece: occupant });
          convertedKeySet.add(key);
          if (converted.length >= MAX_CONVERTED) {
            break;
          }
        }
      }
    }

    // 2. Choose landing square for the snake head
    let dest = null;

    if (converted.length > 0) {
      const lastTarget = converted[converted.length - 1];

      // 2a. Prefer unvisited empty orthogonal neighbor directly next to last converted piece
      const orthoEmpty = ORTHO_DIRS.map(([dr, dc]) => ({
        row: lastTarget.row + dr,
        col: lastTarget.col + dc,
      })).filter(
        ({ row, col }) =>
          isInsideBoard(row, col) &&
          !visited.has(`${row},${col}`) &&
          state.board[row]?.[col] === null
      );

      if (orthoEmpty.length > 0) {
        orthoEmpty.sort((a, b) => {
          const freeA = countFreeOrthoAfterMove(state.board, a.row, a.col, headStart);
          const freeB = countFreeOrthoAfterMove(state.board, b.row, b.col, headStart);
          if ((freeA > 0) !== (freeB > 0)) return freeB > 0 ? 1 : -1;
          return centerDistSq(a.row, a.col) - centerDistSq(b.row, b.col);
        });
        dest = orthoEmpty[0];
        visited.add(`${dest.row},${dest.col}`);
        path.push([dest.row, dest.col]);
      }

      // 2b. Otherwise take shortest orthogonal hop (up to 4 steps) to an unvisited empty cell
      if (!dest) {
        const tail = path[path.length - 1];
        const hop = findOrthogonalPath(
          state.board,
          tail,
          4,
          visited,
          (r, c, piece) => piece === null
        );
        if (hop && hop.length > 0) {
          for (const [r, c] of hop) {
            visited.add(`${r},${c}`);
            path.push([r, c]);
          }
          const lastStep = hop[hop.length - 1];
          dest = { row: lastStep[0], col: lastStep[1] };
        }
      }

      // 2c. Fallback: nearest empty square on board to last converted piece
      if (!dest) {
        const emptyCells = getEmptyCells(state.board);
        if (emptyCells.length > 0) {
          emptyCells.sort((a, b) => {
            const distA =
              (a.row - lastTarget.row) ** 2 + (a.col - lastTarget.col) ** 2;
            const distB =
              (b.row - lastTarget.row) ** 2 + (b.col - lastTarget.col) ** 2;
            return distA - distB;
          });
          dest = emptyCells[0];
        } else {
          dest = headStart;
        }
      }
    } else {
      // 0 enemy figures reached: slither toward the center so analyzer can flag a weak cast
      const emptyCells = getEmptyCells(state.board).sort(
        (a, b) => centerDistSq(a.row, a.col) - centerDistSq(b.row, b.col)
      );

      for (const candidate of emptyCells.slice(0, 12)) {
        const toCenter = findOrthogonalPath(
          state.board,
          [head.row, head.col],
          MAX_SNAKE_STEPS,
          visited,
          (r, c) => r === candidate.row && c === candidate.col
        );
        if (toCenter && toCenter.length > 0) {
          for (const [r, c] of toCenter) {
            visited.add(`${r},${c}`);
            path.push([r, c]);
          }
          dest = candidate;
          break;
        }
      }

      if (!dest) {
        dest = headStart;
      }
    }

    // 3. Apply conversions and move the snake head
    let nextBoard = state.board;

    for (const item of converted) {
      nextBoard = changeColor(nextBoard, item.row, item.col, player);
      nextBoard = addPieceEffect(nextBoard, item.row, item.col, {
        type: EFFECT_TYPES.SNAKE_CONVERTED,
        turnsLeft: PERMANENT_TURNS,
        ownerHeadId: head.piece.id,
        originalColor: opponent,
      });
    }

    const headPieceAfter = nextBoard[headStart.row][headStart.col];
    const headEffects = addEffect(headPieceAfter.effects, {
      type: EFFECT_TYPES.SNAKE_HEAD,
      turnsLeft: PERMANENT_TURNS,
    });

    if (dest.row !== headStart.row || dest.col !== headStart.col) {
      nextBoard = movePiece(nextBoard, headStart, dest, {
        effects: headEffects,
      }).board;
    } else {
      nextBoard = addPieceEffect(nextBoard, headStart.row, headStart.col, {
        type: EFFECT_TYPES.SNAKE_HEAD,
        turnsLeft: PERMANENT_TURNS,
      });
    }

    const affectedSquares = [
      dest,
      ...converted.map(({ row, col }) => ({ row, col })),
    ];

    const isWeak = converted.length === 0;

    return {
      ...state,
      board: nextBoard,
      meta: {
        from: headStart,
        to: dest,
        path,
        convertedCount: converted.length,
        snakeWeak: isWeak,
        affectedSquares,
        vfxData: {
          from: headStart,
          to: dest,
          affectedCells: converted.map(({ row, col }) => ({ row, col })),
          movedPairs: [{ from: headStart, to: dest }],
          path,
          meta: {
            convertedCount: converted.length,
            snakeWeak: isWeak,
          },
        },
        summaryDetail: isWeak
          ? `к центру ${toSquare(dest.row, dest.col)} (0 целей)`
          : `${toSquare(dest.row, dest.col)} (+${converted.length} перем.)`,
        logNote: isWeak
          ? 'Змейка никого не достала и сместилась к центру.'
          : `Змейка переманила ${converted.length} враж. фиг.! Убейте или зажмите голову, чтобы вернуть их.`,
        fxOverride: isWeak
          ? {
              animation: 'snake_gambit',
              shake: false,
              badge: '?!',
              sound: 'ability',
            }
          : undefined,
      },
    };
  },
});
