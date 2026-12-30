import {
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  EVENT_TYPES,
  PIECE_TYPES,
} from './constants.js';
import {
  cloneBoard,
  cloneCells,
  cloneEffects,
  createPiece,
  isInsideBoard,
} from './board.js';

export function getOpponentColor(color) {
  return color === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE;
}

export function isTrueKing(piece) {
  if (!piece) {
    return false;
  }
  if (hasEffect(piece, EFFECT_TYPES.REAL_KING)) {
    return true;
  }
  return (
    piece.type === PIECE_TYPES.KING &&
    !hasEffect(piece, EFFECT_TYPES.DECOY_KING)
  );
}

export function isProtectedKing(piece) {
  if (!piece) {
    return false;
  }
  return (
    piece.type === PIECE_TYPES.KING ||
    hasEffect(piece, EFFECT_TYPES.REAL_KING)
  );
}

export function hasHiddenKing(board, color) {
  if (!Array.isArray(board)) {
    return false;
  }
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = board[row]?.[col];
      if (
        piece &&
        piece.color === color &&
        hasEffect(piece, EFFECT_TYPES.REAL_KING)
      ) {
        return true;
      }
    }
  }
  return false;
}

export function hasEffect(entity, effectType) {
  if (!entity || !Array.isArray(entity.effects)) {
    return false;
  }
  return entity.effects.some((effect) => effect.type === effectType);
}

export function getEffect(entity, effectType) {
  if (!entity || !Array.isArray(entity.effects)) {
    return null;
  }
  return entity.effects.find((effect) => effect.type === effectType) ?? null;
}

export function addEffect(effects = [], newEffect) {
  const filtered = cloneEffects(effects).filter(
    (effect) => effect.type !== newEffect.type
  );
  filtered.push({
    ...newEffect,
    type: newEffect.type,
    turnsLeft: newEffect.turnsLeft ?? null,
  });
  return filtered;
}

export function removeEffect(effects = [], effectType) {
  return cloneEffects(effects).filter((effect) => effect.type !== effectType);
}

export function tickEffects(effects = []) {
  const next = [];
  for (const effect of effects) {
    if (effect.turnsLeft === null || effect.turnsLeft === undefined) {
      next.push({ ...effect, type: effect.type, turnsLeft: null });
      continue;
    }
    const remaining = effect.turnsLeft - 1;
    if (remaining > 0) {
      next.push({ ...effect, type: effect.type, turnsLeft: remaining });
    }
  }
  return next;
}

export function tickBoardEffects(board) {
  return board.map((row) =>
    row.map((piece) =>
      piece
        ? {
            ...piece,
            effects: tickEffects(piece.effects),
          }
        : null
    )
  );
}

export function tickCellEffects(cells) {
  return cells.map((row) =>
    row.map((cell) => ({
      effects: tickEffects(cell?.effects ?? []),
    }))
  );
}

export function addCellEffect(cells, row, col, effect) {
  if (!isInsideBoard(row, col)) {
    return cells;
  }
  const nextCells = cloneCells(cells);
  nextCells[row][col] = {
    effects: addEffect(nextCells[row][col].effects, effect),
  };
  return nextCells;
}

export function addPieceEffect(board, row, col, effect) {
  if (!isInsideBoard(row, col) || !board[row][col]) {
    return board;
  }
  const nextBoard = cloneBoard(board);
  const piece = nextBoard[row][col];
  nextBoard[row][col] = {
    ...piece,
    effects: addEffect(piece.effects, effect),
  };
  return nextBoard;
}

export function spawnPiece(board, row, col, pieceConfig) {
  if (!isInsideBoard(row, col)) {
    return board;
  }
  const nextBoard = cloneBoard(board);
  nextBoard[row][col] = createPiece(pieceConfig);
  return nextBoard;
}

export function destroyPiece(board, row, col) {
  if (!isInsideBoard(row, col)) {
    return { board, destroyed: null };
  }
  const existing = board[row][col];
  if (!existing) {
    return { board, destroyed: null };
  }
  const nextBoard = cloneBoard(board);
  const destroyed = { ...existing, effects: cloneEffects(existing.effects) };
  nextBoard[row][col] = null;
  return { board: nextBoard, destroyed };
}

export function movePiece(board, from, to, overrides = null) {
  if (!from || !to || !isInsideBoard(from.row, from.col) || !isInsideBoard(to.row, to.col)) {
    return { board, moved: null, captured: null };
  }
  const source = board[from.row][from.col];
  if (!source) {
    return { board, moved: null, captured: null };
  }

  const nextBoard = cloneBoard(board);
  const captured = nextBoard[to.row][to.col]
    ? {
        ...nextBoard[to.row][to.col],
        effects: cloneEffects(nextBoard[to.row][to.col].effects),
      }
    : null;

  const moved = {
    ...source,
    effects: cloneEffects(source.effects),
    ...(overrides ?? {}),
  };
  if (overrides?.effects) {
    moved.effects = cloneEffects(overrides.effects);
  }

  nextBoard[from.row][from.col] = null;
  nextBoard[to.row][to.col] = moved;

  return { board: nextBoard, moved, captured };
}

export function changeColor(board, row, col, newColor = null) {
  if (!isInsideBoard(row, col) || !board[row][col]) {
    return board;
  }
  const nextBoard = cloneBoard(board);
  const piece = nextBoard[row][col];
  nextBoard[row][col] = {
    ...piece,
    color: newColor ?? getOpponentColor(piece.color),
  };
  return nextBoard;
}

function normalizeArea(area) {
  if (!area) {
    return {
      startRow: 0,
      endRow: BOARD_SIZE - 1,
      startCol: 0,
      endCol: BOARD_SIZE - 1,
    };
  }
  return {
    startRow: Math.max(0, area.startRow ?? 0),
    endRow: Math.min(BOARD_SIZE - 1, area.endRow ?? BOARD_SIZE - 1),
    startCol: Math.max(0, area.startCol ?? 0),
    endCol: Math.min(BOARD_SIZE - 1, area.endCol ?? BOARD_SIZE - 1),
  };
}

export function getEmptyCells(board, area = null) {
  const { startRow, endRow, startCol, endCol } = normalizeArea(area);
  const empty = [];

  for (let row = startRow; row <= endRow; row += 1) {
    for (let col = startCol; col <= endCol; col += 1) {
      if (board[row][col] === null) {
        empty.push({ row, col });
      }
    }
  }

  return empty;
}

export function getPiecesInArea(board, area = null, predicate = null) {
  const { startRow, endRow, startCol, endCol } = normalizeArea(area);
  const found = [];

  for (let row = startRow; row <= endRow; row += 1) {
    for (let col = startCol; col <= endCol; col += 1) {
      const piece = board[row][col];
      if (piece && (!predicate || predicate(piece, row, col))) {
        found.push({ row, col, piece });
      }
    }
  }

  return found;
}

const SNAKE_ORTHO_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function revertConvertedPiecesForHead(board, ownerHeadId) {
  let changed = false;
  let revertedCount = 0;
  const revertedCells = [];
  let nextBoard = board;

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = nextBoard[row]?.[col];
      if (!piece) continue;
      const convEffect = getEffect(piece, EFFECT_TYPES.SNAKE_CONVERTED);
      if (!convEffect || convEffect.ownerHeadId !== ownerHeadId) {
        continue;
      }
      if (!changed) {
        nextBoard = cloneBoard(nextBoard);
        changed = true;
      }
      nextBoard[row][col] = {
        ...nextBoard[row][col],
        color: convEffect.originalColor ?? getOpponentColor(piece.color),
        effects: removeEffect(piece.effects, EFFECT_TYPES.SNAKE_CONVERTED),
      };
      revertedCount += 1;
      revertedCells.push({ row, col });
    }
  }

  return { board: nextBoard, revertedCount, revertedCells };
}

/**
 * Checks all active Snake Gambit heads & converted pieces after any move or ability:
 * 1) If a snake head was destroyed (or no longer holds snakeHead), revert all its converted pieces.
 * 2) If all orthogonal neighbors (within 8x8) around an active snakeHead are occupied by any pieces,
 *    remove snakeHead, revert all its converted pieces, and emit a `snakeTrapped` event with "??".
 */
export function checkSnakeCollapse(state) {
  if (!state || !Array.isArray(state.board)) {
    return state;
  }

  let nextBoard = state.board;
  let boardModified = false;
  let deadHeadRevertedCount = 0;
  const deadHeadRevertedCells = [];
  let trappedHeadInfo = null;

  // Map currently surviving snakeHead pieces by id
  const activeHeads = getPiecesInArea(nextBoard, null, (piece) =>
    hasEffect(piece, EFFECT_TYPES.SNAKE_HEAD)
  );
  const activeHeadById = new Map(activeHeads.map((h) => [h.piece.id, h]));

  // 1) Revert any converted pieces whose owner head is dead or converted to enemy color
  const convertedPieces = getPiecesInArea(nextBoard, null, (piece) =>
    hasEffect(piece, EFFECT_TYPES.SNAKE_CONVERTED)
  );
  const deadHeadIds = new Set();
  for (const { piece } of convertedPieces) {
    const conv = getEffect(piece, EFFECT_TYPES.SNAKE_CONVERTED);
    const ownerHeadId = conv?.ownerHeadId;
    if (!ownerHeadId) {
      continue;
    }
    const head = activeHeadById.get(ownerHeadId);
    if (!head || head.piece.color !== piece.color) {
      deadHeadIds.add(ownerHeadId);
    }
  }

  for (const deadId of deadHeadIds) {
    const result = revertConvertedPiecesForHead(nextBoard, deadId);
    if (result.revertedCount > 0) {
      nextBoard = result.board;
      boardModified = true;
      deadHeadRevertedCount += result.revertedCount;
      deadHeadRevertedCells.push(...result.revertedCells);
    }
  }

  // 2) Check each active snakeHead for orthogonal self-trapping (all in-bounds 4-neighbors occupied)
  for (const head of activeHeads) {
    const inBoundsNeighbors = SNAKE_ORTHO_DIRS.map(([dr, dc]) => ({
      row: head.row + dr,
      col: head.col + dc,
    })).filter(({ row, col }) => isInsideBoard(row, col));

    const isBoxedIn =
      inBoundsNeighbors.length > 0 &&
      inBoundsNeighbors.every(({ row, col }) => nextBoard[row]?.[col] !== null);

    if (!isBoxedIn) {
      continue;
    }

    // Remove snakeHead effect from the boxed-in head
    if (!boardModified) {
      nextBoard = cloneBoard(nextBoard);
      boardModified = true;
    }
    const currentHeadPiece = nextBoard[head.row][head.col];
    if (currentHeadPiece) {
      nextBoard[head.row][head.col] = {
        ...currentHeadPiece,
        effects: removeEffect(currentHeadPiece.effects, EFFECT_TYPES.SNAKE_HEAD),
      };
    }

    const reverted = revertConvertedPiecesForHead(nextBoard, head.piece.id);
    if (reverted.revertedCount > 0) {
      nextBoard = reverted.board;
    }

    trappedHeadInfo = {
      row: head.row,
      col: head.col,
      headId: head.piece.id,
      revertedCount: reverted.revertedCount,
      revertedCells: reverted.revertedCells,
    };
  }

  if (!boardModified && !trappedHeadInfo) {
    return state;
  }

  let nextLastEvent = state.lastEvent;
  let nextMoveEvaluation = state.moveEvaluation;
  let nextLastMove = state.lastMove;
  let nextMoveHistory = state.moveHistory;

  if (trappedHeadInfo) {
    const trappedEval = {
      symbol: '??',
      tone: 'blunder',
      row: trappedHeadInfo.row,
      col: trappedHeadInfo.col,
    };
    const trappedNote = 'Змейка упёрлась сама в себя! Фигуры вернулись';

    nextMoveEvaluation = trappedEval;
    const prevVfx = state.lastEvent?.vfxData ?? {};
    nextLastEvent = {
      ...(state.lastEvent ?? {}),
      type: EVENT_TYPES.SNAKE_TRAPPED,
      to: { row: trappedHeadInfo.row, col: trappedHeadInfo.col },
      trappedHead: { row: trappedHeadInfo.row, col: trappedHeadInfo.col },
      snakeTrapped: true,
      vfxData: {
        from: prevVfx.from ?? state.lastEvent?.from ?? null,
        to: { row: trappedHeadInfo.row, col: trappedHeadInfo.col },
        spawnedCells: prevVfx.spawnedCells ?? [],
        destroyedCells: prevVfx.destroyedCells ?? [],
        affectedCells: [
          { row: trappedHeadInfo.row, col: trappedHeadInfo.col },
          ...(trappedHeadInfo.revertedCells ?? []),
        ],
        movedPairs: prevVfx.movedPairs ?? [],
        path: prevVfx.path ?? state.lastEvent?.path ?? null,
        kingCell: prevVfx.kingCell ?? null,
        meta: {
          ...(prevVfx.meta ?? {}),
          snakeTrapped: true,
          snakeRevertedCells: trappedHeadInfo.revertedCells ?? [],
        },
      },
      fx: {
        ...(state.lastEvent?.fx ?? {}),
        animation: 'snake_trapped',
        shake: 'medium',
        badge: '??',
        sound: 'illegal',
      },
      timestamp: state.lastEvent?.timestamp ?? Date.now(),
    };

    if (nextLastMove) {
      nextLastMove = {
        ...nextLastMove,
        snakeTrapped: true,
        evaluation: trappedEval,
        logNote: nextLastMove.logNote
          ? `${nextLastMove.logNote} · ${trappedNote}`
          : trappedNote,
      };
    }

    if (Array.isArray(state.moveHistory) && state.moveHistory.length > 0) {
      nextMoveHistory = [...state.moveHistory];
      const lastIdx = nextMoveHistory.length - 1;
      const latest = nextMoveHistory[lastIdx];
      nextMoveHistory[lastIdx] = {
        ...latest,
        snakeTrapped: true,
        evaluation: trappedEval,
        logNote: latest.logNote
          ? `${latest.logNote} · ${trappedNote}`
          : trappedNote,
      };
    }
  } else if (deadHeadRevertedCount > 0) {
    const deadNote = 'Голова змейки погибла — переманенные фигуры вернулись!';
    if (nextLastEvent) {
      const prevVfx = nextLastEvent.vfxData ?? {};
      nextLastEvent = {
        ...nextLastEvent,
        vfxData: {
          from: prevVfx.from ?? nextLastEvent.from ?? null,
          to: prevVfx.to ?? nextLastEvent.to ?? null,
          spawnedCells: prevVfx.spawnedCells ?? [],
          destroyedCells: prevVfx.destroyedCells ?? [],
          affectedCells: [
            ...(prevVfx.affectedCells ?? []),
            ...deadHeadRevertedCells,
          ],
          movedPairs: prevVfx.movedPairs ?? [],
          path: prevVfx.path ?? nextLastEvent.path ?? null,
          kingCell: prevVfx.kingCell ?? null,
          meta: {
            ...(prevVfx.meta ?? {}),
            snakeRevertedCells: deadHeadRevertedCells,
          },
        },
      };
    }
    if (nextLastMove && !nextLastMove.logNote) {
      nextLastMove = {
        ...nextLastMove,
        snakeReverted: true,
        logNote: deadNote,
      };
    }
    if (Array.isArray(state.moveHistory) && state.moveHistory.length > 0) {
      nextMoveHistory = [...state.moveHistory];
      const lastIdx = nextMoveHistory.length - 1;
      const latest = nextMoveHistory[lastIdx];
      nextMoveHistory[lastIdx] = {
        ...latest,
        snakeReverted: true,
        logNote: latest.logNote
          ? `${latest.logNote} · ${deadNote}`
          : deadNote,
      };
    }
  }

  return {
    ...state,
    board: nextBoard,
    lastEvent: nextLastEvent,
    moveEvaluation: nextMoveEvaluation,
    lastMove: nextLastMove,
    moveHistory: nextMoveHistory,
  };
}
