import {
  ABILITY_CATEGORIES,
  ABILITY_TARGETING,
  COLORS,
  EFFECT_TYPES,
  PIECE_TYPES,
} from '../constants.js';
import { toSquare } from '../board.js';
import {
  addEffect,
  addPieceEffect,
  destroyPiece,
  getEmptyCells,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  hasHiddenKing,
  movePiece,
  removeEffect,
} from '../boardHelpers.js';

const STUN_TURNS = 1;
const CLEARED_TURNS = 999;
const CENTER_COL_PRIORITY = Object.freeze([3, 4, 2, 5, 1, 6, 0, 7]);

function getValidInterrogationTargets(board, player) {
  const opponent = getOpponentColor(player);
  return getPiecesInArea(
    board,
    null,
    (piece) =>
      piece.color === opponent &&
      piece.type !== PIECE_TYPES.KING &&
      !hasEffect(piece, EFFECT_TYPES.WALL)
  );
}

function getVisibleOwnKing(board, player) {
  const kings = getPiecesInArea(
    board,
    null,
    (piece) => piece.color === player && piece.type === PIECE_TYPES.KING
  );
  return kings[0] ?? null;
}

function findPullDestination(board, player, fromSquare) {
  const ownKing = getVisibleOwnKing(board, player);

  // 1. Nearest empty square directly adjacent to player's visible king
  if (ownKing) {
    const adjacent = getEmptyCells(board, {
      startRow: ownKing.row - 1,
      endRow: ownKing.row + 1,
      startCol: ownKing.col - 1,
      endCol: ownKing.col + 1,
    });

    if (adjacent.length > 0) {
      adjacent.sort((a, b) => {
        const distA = (a.row - ownKing.row) ** 2 + (a.col - ownKing.col) ** 2;
        const distB = (b.row - ownKing.row) ** 2 + (b.col - ownKing.col) ** 2;
        if (distA !== distB) return distA - distB;
        const centerA = Math.abs(a.col - 3.5);
        const centerB = Math.abs(b.col - 3.5);
        if (centerA !== centerB) return centerA - centerB;
        return a.row - b.row;
      });
      return adjacent[0];
    }
  }

  // 2. Fallback: center of 3rd/4th rank (ranks 3-4 for White: rows 5,4; ranks 5-6 for Black: rows 2,3)
  const preferredRows = player === COLORS.WHITE ? [5, 4] : [2, 3];
  for (const row of preferredRows) {
    for (const col of CENTER_COL_PRIORITY) {
      if (board[row]?.[col] === null) {
        return { row, col };
      }
    }
  }

  // 3. Secondary fallback: closest empty cell on entire board to king (or center)
  const anchorRow = ownKing ? ownKing.row : player === COLORS.WHITE ? 5 : 2;
  const anchorCol = ownKing ? ownKing.col : 3.5;
  const allEmpty = getEmptyCells(board);
  if (allEmpty.length > 0) {
    allEmpty.sort((a, b) => {
      const distA = (a.row - anchorRow) ** 2 + (a.col - anchorCol) ** 2;
      const distB = (b.row - anchorRow) ** 2 + (b.col - anchorCol) ** 2;
      return distA - distB;
    });
    return allEmpty[0];
  }

  // Board completely full: stun/expose in place
  return fromSquare;
}

export const interrogationAbility = Object.freeze({
  id: 'interrogation',
  name: 'Допрос',
  category: ABILITY_CATEGORIES.TRAP,
  cost: 3,
  description:
    'Притягивает выбранную фигуру врага к твоему королю и оглушает на 1 ход. Если это был скрытый король — мгновенно раскрывает его.',
  targeting: ABILITY_TARGETING.PIECE,
  maxUsesPerMatch: 3,
  onlyFirstTurns: null,
  fx: Object.freeze({
    animation: 'interrogation_pull',
    shake: false,
    badge: '!!',
    sound: 'ability',
  }),
  preview: Object.freeze({
    cols: 6,
    rows: 4,
    pieces: [
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 3, y: 0 },
      { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, x: 3, y: 2, effect: 'trapped' },
      { type: PIECE_TYPES.KING, color: COLORS.WHITE, x: 2, y: 3 },
    ],
    highlights: [
      { x: 3, y: 2, color: '#a855f7' },
      { x: 2, y: 3, color: '#a855f7' },
    ],
    arrows: [{ from: [3, 0], to: [3, 2], color: '#a855f7' }],
    badges: [{ x: 3, y: 2, type: '!!' }],
    markers: [],
  }),

  getValidTargets(state, player) {
    return getValidInterrogationTargets(state.board, player);
  },

  canUse(state, player) {
    return getValidInterrogationTargets(state.board, player).length > 0;
  },

  execute(state, player, target = null) {
    if (
      !target ||
      typeof target.row !== 'number' ||
      typeof target.col !== 'number'
    ) {
      return state;
    }

    const validTargets = getValidInterrogationTargets(state.board, player);
    const matched = validTargets.find(
      (item) => item.row === target.row && item.col === target.col
    );
    if (!matched) {
      return state;
    }

    const opponent = getOpponentColor(player);
    const ownKing = getVisibleOwnKing(state.board, player);
    const kingCell = ownKing ? { row: ownKing.row, col: ownKing.col } : null;
    const from = { row: matched.row, col: matched.col };
    const dest = findPullDestination(state.board, player, from);
    const wasRealKing = hasEffect(matched.piece, EFFECT_TYPES.REAL_KING);
    const opponentHasSecretKing = hasHiddenKing(state.board, opponent);

    let nextBoard = state.board;

    if (wasRealKing) {
      // Immediately unmask as a real King, remove realKing/cleared, apply trapped (1 turn)
      const cleaned = removeEffect(
        removeEffect(matched.piece.effects, EFFECT_TYPES.REAL_KING),
        EFFECT_TYPES.CLEARED
      );
      const nextEffects = addEffect(cleaned, {
        type: EFFECT_TYPES.TRAPPED,
        turnsLeft: STUN_TURNS,
      });

      if (dest.row !== from.row || dest.col !== from.col) {
        nextBoard = movePiece(nextBoard, from, dest, {
          type: PIECE_TYPES.KING,
          effects: nextEffects,
        }).board;
      } else {
        nextBoard = addPieceEffect(nextBoard, from.row, from.col, {
          type: EFFECT_TYPES.TRAPPED,
          turnsLeft: STUN_TURNS,
        });
        nextBoard[from.row][from.col] = {
          ...nextBoard[from.row][from.col],
          type: PIECE_TYPES.KING,
          effects: nextEffects,
        };
      }

      // Remove opponent's decoyKing if it is still on the board
      const enemyDecoys = getPiecesInArea(
        nextBoard,
        null,
        (piece) =>
          piece.color === opponent &&
          hasEffect(piece, EFFECT_TYPES.DECOY_KING)
      );
      for (const decoy of enemyDecoys) {
        nextBoard = destroyPiece(nextBoard, decoy.row, decoy.col).board;
      }

      return {
        ...state,
        board: nextBoard,
        meta: {
          from,
          to: dest,
          affectedSquares: [dest],
          realKingRevealed: true,
          vfxData: {
            from,
            to: dest,
            destroyedCells: enemyDecoys.map((d) => ({ row: d.row, col: d.col })),
            affectedCells: [dest],
            movedPairs: [{ from, to: dest }],
            kingCell,
            meta: { revealedRealKing: true },
          },
          summaryDetail: `${toSquare(from.row, from.col)}->${toSquare(dest.row, dest.col)} (король!)`,
          logNote: 'Допрос удался — настоящий король раскрыт!',
          fxOverride: {
            animation: 'interrogation_reveal',
            shake: 'medium',
            badge: '!!',
            sound: 'brilliant',
          },
        },
      };
    }

    // Regular enemy piece: pull to destination + stun for 1 turn
    let nextEffects = addEffect(matched.piece.effects, {
      type: EFFECT_TYPES.TRAPPED,
      turnsLeft: STUN_TURNS,
    });

    // Mark normal enemy pawn as cleared if opponent currently has an active hidden king
    const markAsCleared =
      opponentHasSecretKing && matched.piece.type === PIECE_TYPES.PAWN;
    if (markAsCleared) {
      nextEffects = addEffect(nextEffects, {
        type: EFFECT_TYPES.CLEARED,
        turnsLeft: CLEARED_TURNS,
      });
    }

    if (dest.row !== from.row || dest.col !== from.col) {
      nextBoard = movePiece(nextBoard, from, dest, {
        effects: nextEffects,
      }).board;
    } else {
      nextBoard = addPieceEffect(nextBoard, from.row, from.col, {
        type: EFFECT_TYPES.TRAPPED,
        turnsLeft: STUN_TURNS,
      });
      if (markAsCleared) {
        nextBoard = addPieceEffect(nextBoard, from.row, from.col, {
          type: EFFECT_TYPES.CLEARED,
          turnsLeft: CLEARED_TURNS,
        });
      }
    }

    return {
      ...state,
      board: nextBoard,
      meta: {
        from,
        to: dest,
        affectedSquares: [dest],
        realKingRevealed: false,
        vfxData: {
          from,
          to: dest,
          affectedCells: [dest],
          movedPairs: [{ from, to: dest }],
          kingCell,
          meta: { revealedRealKing: false, cleared: markAsCleared },
        },
        summaryDetail: `${toSquare(from.row, from.col)}->${toSquare(dest.row, dest.col)}${
          markAsCleared ? ' (чиста)' : ''
        }`,
        logNote: markAsCleared
          ? `Пешка ${toSquare(dest.row, dest.col)} допрошена — это не король.`
          : null,
      },
    };
  },
});
