import {
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  EVENT_TYPES,
  GAME_MODES,
  GAME_MODE_CONFIGS,
  GAME_STATUS,
  MAX_ENERGY,
  MIN_ENERGY,
  PAWN_ESCAPE_CHANCE,
  PIECE_TYPES,
} from './constants.js';
import {
  createInitialBoard,
  createInitialCells,
  getPieceAt,
  isInsideBoard,
  toSquare,
} from './board.js';
import {
  checkSnakeCollapse,
  destroyPiece,
  getOpponentColor,
  getPiecesInArea,
  hasEffect,
  isTrueKing,
  movePiece,
  removeEffect,
  tickBoardEffects,
  tickCellEffects,
} from './boardHelpers.js';

const KNIGHT_OFFSETS = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

const BISHOP_DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const ROOK_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const KING_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS];

export function clampEnergy(value) {
  return Math.max(MIN_ENERGY, Math.min(MAX_ENERGY, value));
}

function getModeConfig(mode) {
  return GAME_MODE_CONFIGS[mode] ?? GAME_MODE_CONFIGS[GAME_MODES.TACTICS];
}

export function isKingDuel(board) {
  if (!Array.isArray(board)) {
    return false;
  }
  const pieces = getPiecesInArea(board);
  return (
    pieces.length === 2 &&
    pieces.every(({ piece }) => isTrueKing(piece))
  );
}

export function createInitialGameState(options = {}) {
  const {
    mode = GAME_MODES.TACTICS,
    deck = null,
    botDeck = null,
    whiteDeck = null,
    blackDeck = null,
  } = options ?? {};
  const resolvedMode = GAME_MODE_CONFIGS[mode] ? mode : GAME_MODES.TACTICS;
  const modeConfig = GAME_MODE_CONFIGS[resolvedMode];
  const startEnergy = clampEnergy(modeConfig.startEnergy);
  const resolvedWhiteDeck = Array.isArray(whiteDeck)
    ? [...whiteDeck]
    : Array.isArray(deck)
      ? [...deck]
      : null;
  const resolvedBlackDeck = Array.isArray(blackDeck)
    ? [...blackDeck]
    : Array.isArray(botDeck)
      ? [...botDeck]
      : resolvedWhiteDeck;

  return {
    board: createInitialBoard(),
    cells: createInitialCells(),
    mode: resolvedMode,
    deck: resolvedWhiteDeck,
    whiteDeck: resolvedWhiteDeck,
    blackDeck: resolvedBlackDeck,
    decks: {
      [COLORS.WHITE]: resolvedWhiteDeck,
      [COLORS.BLACK]: resolvedBlackDeck,
    },
    isKingDuel: false,
    turn: COLORS.WHITE,
    turnCount: {
      [COLORS.WHITE]: 0,
      [COLORS.BLACK]: 0,
    },
    abilityUsage: {
      [COLORS.WHITE]: {},
      [COLORS.BLACK]: {},
    },
    status: GAME_STATUS.PLAYING,
    winner: null,
    energy: {
      [COLORS.WHITE]: startEnergy,
      [COLORS.BLACK]: startEnergy,
    },
    lastMove: null,
    lastEvent: null,
    moveEvaluation: null,
    captured: {
      [COLORS.WHITE]: [],
      [COLORS.BLACK]: [],
    },
    moveHistory: [],
  };
}

export function acceptMercyDraw(state, context = {}) {
  if (!state || state.status !== GAME_STATUS.PLAYING || !isKingDuel(state.board)) {
    return state;
  }

  const timestamp = context.timestamp ?? Date.now();

  const drawRecord = {
    kind: 'draw',
    moveNumber: state.moveHistory.length + 1,
    color: state.turn,
    summaryDetail: 'Ничья — пощада в дуэли королей',
  };

  const lastEvent = {
    type: EVENT_TYPES.MERCY_DRAW,
    abilityId: null,
    player: state.turn,
    from: null,
    to: null,
    fx: {
      animation: 'mercy_draw',
      shake: false,
      badge: null,
      sound: 'victory',
    },
    timestamp,
  };

  return {
    ...state,
    status: GAME_STATUS.DRAW,
    winner: null,
    isKingDuel: true,
    lastEvent,
    moveEvaluation: null,
    moveHistory: [...state.moveHistory, drawRecord],
  };
}

function canCaptureTarget(piece, target) {
  return Boolean(target && target.color !== piece.color);
}

function getSlidingMoves(board, piece, row, col, directions) {
  const moves = [];

  for (const [dr, dc] of directions) {
    let r = row + dr;
    let c = col + dc;

    while (isInsideBoard(r, c)) {
      const target = board[r][c];

      if (!target) {
        moves.push({ row: r, col: c, isCapture: false, isPromotion: false });
      } else {
        if (canCaptureTarget(piece, target)) {
          moves.push({
            row: r,
            col: c,
            isCapture: true,
            isWallTarget: hasEffect(target, EFFECT_TYPES.WALL),
            isPromotion: false,
          });
        }
        break;
      }

      r += dr;
      c += dc;
    }
  }

  return moves;
}

function getPawnMoves(board, piece, row, col) {
  const moves = [];
  const direction = piece.color === COLORS.WHITE ? -1 : 1;
  const startRow = piece.color === COLORS.WHITE ? BOARD_SIZE - 2 : 1;
  const promotionRow = piece.color === COLORS.WHITE ? 0 : BOARD_SIZE - 1;

  const oneStepRow = row + direction;
  if (isInsideBoard(oneStepRow, col) && !board[oneStepRow][col]) {
    moves.push({
      row: oneStepRow,
      col,
      isCapture: false,
      isPromotion: oneStepRow === promotionRow,
    });

    const twoStepRow = row + direction * 2;
    if (row === startRow && isInsideBoard(twoStepRow, col) && !board[twoStepRow][col]) {
      moves.push({
        row: twoStepRow,
        col,
        isCapture: false,
        isPromotion: false,
      });
    }
  }

  for (const dc of [-1, 1]) {
    const captureCol = col + dc;
    if (!isInsideBoard(oneStepRow, captureCol)) {
      continue;
    }
    const target = board[oneStepRow][captureCol];
    if (canCaptureTarget(piece, target)) {
      moves.push({
        row: oneStepRow,
        col: captureCol,
        isCapture: true,
        isWallTarget: hasEffect(target, EFFECT_TYPES.WALL),
        isPromotion: oneStepRow === promotionRow,
      });
    }
  }

  return moves;
}

function getStepMoves(board, piece, row, col, offsets) {
  const moves = [];

  for (const [dr, dc] of offsets) {
    const r = row + dr;
    const c = col + dc;
    if (!isInsideBoard(r, c)) {
      continue;
    }

    const target = board[r][c];
    if (!target) {
      moves.push({ row: r, col: c, isCapture: false, isPromotion: false });
    } else if (canCaptureTarget(piece, target)) {
      moves.push({
        row: r,
        col: c,
        isCapture: true,
        isWallTarget: hasEffect(target, EFFECT_TYPES.WALL),
        isPromotion: false,
      });
    }
  }

  return moves;
}

export function getLegalMoves(state, from) {
  if (!state || state.status !== GAME_STATUS.PLAYING || !from) {
    return [];
  }

  const piece = getPieceAt(state.board, from.row, from.col);
  if (
    !piece ||
    piece.color !== state.turn ||
    hasEffect(piece, EFFECT_TYPES.WALL) ||
    hasEffect(piece, EFFECT_TYPES.TRAPPED)
  ) {
    return [];
  }

  switch (piece.type) {
    case PIECE_TYPES.PAWN:
      return getPawnMoves(state.board, piece, from.row, from.col);
    case PIECE_TYPES.KNIGHT:
      return getStepMoves(state.board, piece, from.row, from.col, KNIGHT_OFFSETS);
    case PIECE_TYPES.BISHOP:
      return getSlidingMoves(state.board, piece, from.row, from.col, BISHOP_DIRS);
    case PIECE_TYPES.ROOK:
      return getSlidingMoves(state.board, piece, from.row, from.col, ROOK_DIRS);
    case PIECE_TYPES.QUEEN:
      return getSlidingMoves(state.board, piece, from.row, from.col, KING_DIRS);
    case PIECE_TYPES.KING:
      return getStepMoves(state.board, piece, from.row, from.col, KING_DIRS);
    default:
      return [];
  }
}

function evaluateClassicMove(piece, fromSquare, toSquareName, to) {
  const isClassicBlunder =
    piece.type === PIECE_TYPES.PAWN &&
    ((fromSquare === 'e2' && toSquareName === 'e4') ||
      (fromSquare === 'd2' && toSquareName === 'd4'));

  if (!isClassicBlunder) {
    return null;
  }

  return {
    symbol: '??',
    tone: 'blunder',
    row: to.row,
    col: to.col,
  };
}

export function applyMove(state, from, to, context = {}) {
  if (!state || state.status !== GAME_STATUS.PLAYING || !from || !to) {
    return state;
  }

  const legalMoves = getLegalMoves(state, from);
  const matchingMove = legalMoves.find((m) => m.row === to.row && m.col === to.col);
  if (!matchingMove) {
    return state;
  }

  const timestamp = context.timestamp ?? Date.now();
  const modeConfig = getModeConfig(state.mode);
  const fromSquare = toSquare(from.row, from.col);
  const toSquareName = toSquare(to.row, to.col);

  const tickedBoard = tickBoardEffects(state.board);
  const tickedCells = tickCellEffects(state.cells);
  const movingPiece = getPieceAt(tickedBoard, from.row, from.col);
  const targetPiece = getPieceAt(tickedBoard, to.row, to.col);

  const nextCaptured = {
    [COLORS.WHITE]: [...state.captured[COLORS.WHITE]],
    [COLORS.BLACK]: [...state.captured[COLORS.BLACK]],
  };

  const nextTurnCount = {
    ...state.turnCount,
    [movingPiece.color]: (state.turnCount?.[movingPiece.color] ?? 0) + 1,
  };

  // Attacking a wall destroys the attacker while leaving the wall untouched
  if (targetPiece && hasEffect(targetPiece, EFFECT_TYPES.WALL)) {
    const { board: nextBoard, destroyed } = destroyPiece(
      tickedBoard,
      from.row,
      from.col
    );
    if (destroyed) {
      nextCaptured[targetPiece.color].push(destroyed);
    }

    const attackerWasDecoy = hasEffect(movingPiece, EFFECT_TYPES.DECOY_KING);
    const attackerWasTrueKing = isTrueKing(movingPiece);
    const nextStatus = attackerWasTrueKing ? GAME_STATUS.FINISHED : GAME_STATUS.PLAYING;
    const nextWinner = attackerWasTrueKing ? targetPiece.color : null;
    const nextTurn = attackerWasTrueKing ? state.turn : getOpponentColor(state.turn);

    const nextEnergy = {
      ...state.energy,
      [movingPiece.color]: clampEnergy(
        state.energy[movingPiece.color] + modeConfig.moveGain
      ),
    };

    const wallEval = attackerWasDecoy
      ? {
          symbol: '??',
          tone: 'blunder',
          row: to.row,
          col: to.col,
        }
      : null;

    const moveRecord = {
      kind: 'move',
      moveNumber: state.moveHistory.length + 1,
      color: movingPiece.color,
      pieceType: movingPiece.type,
      from: { row: from.row, col: from.col },
      to: { row: to.row, col: to.col },
      fromSquare,
      toSquare: toSquareName,
      captured: null,
      wallSelfDestruct: true,
      decoyRevealed: attackerWasDecoy,
      realKingCaptured: attackerWasTrueKing && hasEffect(movingPiece, EFFECT_TYPES.REAL_KING),
      pawnEscaped: false,
      promotedTo: null,
      isKingCapture: attackerWasTrueKing,
      logNote: attackerWasDecoy
        ? 'Это был двойник! Настоящий король среди пешек'
        : attackerWasTrueKing && hasEffect(movingPiece, EFFECT_TYPES.REAL_KING)
          ? 'Скрытый король раскрыт и повержен!'
          : null,
      evaluation: wallEval,
    };

    const lastEvent = {
      type: attackerWasDecoy
        ? EVENT_TYPES.DECOY_REVEALED
        : EVENT_TYPES.WALL_SELF_DESTRUCT,
      abilityId: null,
      player: movingPiece.color,
      from: { row: from.row, col: from.col },
      to: { row: to.row, col: to.col },
      vfxData: {
        from: { row: from.row, col: from.col },
        to: { row: to.row, col: to.col },
        spawnedCells: [],
        destroyedCells: [{ row: from.row, col: from.col }],
        affectedCells: [
          { row: to.row, col: to.col },
          { row: from.row, col: from.col },
        ],
        movedPairs: [],
        path: null,
        kingCell: null,
        meta: {
          wallCell: { row: to.row, col: to.col },
          attackerCell: { row: from.row, col: from.col },
          isKingCapture: attackerWasTrueKing,
          decoyRevealed: attackerWasDecoy,
        },
      },
      fx: {
        animation: attackerWasDecoy ? 'decoy_revealed' : 'wall_reflect',
        shake: attackerWasTrueKing ? 'heavy' : 'medium',
        badge: attackerWasDecoy ? '??' : null,
        sound: 'wall_reflect',
      },
      timestamp,
    };

    return checkSnakeCollapse({
      ...state,
      board: nextBoard,
      cells: tickedCells,
      isKingDuel: isKingDuel(nextBoard),
      turn: nextTurn,
      turnCount: nextTurnCount,
      status: nextStatus,
      winner: nextWinner,
      energy: nextEnergy,
      lastMove: moveRecord,
      lastEvent,
      moveEvaluation: wallEval,
      captured: nextCaptured,
      moveHistory: [...state.moveHistory, moveRecord],
    });
  }

  // Passive easter egg: 15% chance for the player's last remaining non-king pawn to escape
  // Never triggers for a pawn secretly holding the realKing!
  if (
    movingPiece.type === PIECE_TYPES.PAWN &&
    !hasEffect(movingPiece, EFFECT_TYPES.REAL_KING) &&
    !isTrueKing(targetPiece) &&
    targetPiece?.type !== PIECE_TYPES.KING
  ) {
    const playerNonKingPieces = getPiecesInArea(
      tickedBoard,
      null,
      (piece) => piece.color === movingPiece.color && piece.type !== PIECE_TYPES.KING
    );

    if (playerNonKingPieces.length === 1) {
      const rng = context.rng ?? Math.random;
      if (rng() < PAWN_ESCAPE_CHANCE) {
        const { board: nextBoard } = destroyPiece(tickedBoard, from.row, from.col);
        const nextTurn = getOpponentColor(state.turn);
        const nextEnergy = {
          ...state.energy,
          [movingPiece.color]: clampEnergy(
            state.energy[movingPiece.color] + modeConfig.moveGain
          ),
        };
        const moveEvaluation = {
          symbol: '!!',
          tone: 'brilliant',
          row: to.row,
          col: to.col,
        };
        const moveRecord = {
          kind: 'move',
          moveNumber: state.moveHistory.length + 1,
          color: movingPiece.color,
          pieceType: movingPiece.type,
          from: { row: from.row, col: from.col },
          to: { row: to.row, col: to.col },
          fromSquare,
          toSquare: toSquareName,
          captured: null,
          wallSelfDestruct: false,
          pawnEscaped: true,
          promotedTo: null,
          isKingCapture: false,
          evaluation: moveEvaluation,
        };
        const lastEvent = {
          type: EVENT_TYPES.PAWN_ESCAPE,
          abilityId: null,
          player: movingPiece.color,
          from: { row: from.row, col: from.col },
          to: { row: to.row, col: to.col },
          fx: {
            animation: 'pawn_escape',
            shake: false,
            badge: '!!',
            sound: 'ability',
          },
          timestamp,
        };

        return checkSnakeCollapse({
          ...state,
          board: nextBoard,
          cells: tickedCells,
          isKingDuel: isKingDuel(nextBoard),
          turn: nextTurn,
          turnCount: nextTurnCount,
          status: GAME_STATUS.PLAYING,
          winner: null,
          energy: nextEnergy,
          lastMove: moveRecord,
          lastEvent,
          moveEvaluation,
          captured: nextCaptured,
          moveHistory: [...state.moveHistory, moveRecord],
        });
      }
    }
  }

  const VALID_PROMOTION_TYPES = new Set([
    PIECE_TYPES.QUEEN,
    PIECE_TYPES.ROOK,
    PIECE_TYPES.BISHOP,
    PIECE_TYPES.KNIGHT,
  ]);

  const isRealKingPromotion =
    matchingMove.isPromotion && hasEffect(movingPiece, EFFECT_TYPES.REAL_KING);
  const requestedPromotion = VALID_PROMOTION_TYPES.has(context.promotionType)
    ? context.promotionType
    : PIECE_TYPES.QUEEN;
  const promotedTo = isRealKingPromotion
    ? PIECE_TYPES.KING
    : matchingMove.isPromotion
      ? requestedPromotion
      : null;

  const moveOverrides = isRealKingPromotion
    ? {
        type: PIECE_TYPES.KING,
        effects: removeEffect(
          removeEffect(movingPiece.effects, EFFECT_TYPES.REAL_KING),
          EFFECT_TYPES.CLEARED
        ),
      }
    : promotedTo
      ? { type: promotedTo }
      : null;

  let { board: nextBoard, captured } = movePiece(
    tickedBoard,
    from,
    to,
    moveOverrides
  );

  // If the disguised realKing pawn reached the promotion rank, remove the old decoyKing if still alive
  if (isRealKingPromotion) {
    const oldDecoys = getPiecesInArea(
      nextBoard,
      null,
      (piece) =>
        piece.color === movingPiece.color &&
        hasEffect(piece, EFFECT_TYPES.DECOY_KING)
    );
    for (const decoy of oldDecoys) {
      nextBoard = destroyPiece(nextBoard, decoy.row, decoy.col).board;
    }
  }

  const capturedDecoy = hasEffect(captured, EFFECT_TYPES.DECOY_KING);
  const capturedRealKing = hasEffect(captured, EFFECT_TYPES.REAL_KING);
  const isKingCapture = isTrueKing(captured);

  const nextStatus = isKingCapture ? GAME_STATUS.FINISHED : GAME_STATUS.PLAYING;
  const nextWinner = isKingCapture ? movingPiece.color : null;
  const nextTurn = isKingCapture ? state.turn : getOpponentColor(state.turn);

  if (captured) {
    nextCaptured[movingPiece.color].push(captured);
  }

  const energyGain = captured ? modeConfig.captureGain : modeConfig.moveGain;
  const nextEnergy = {
    ...state.energy,
    [movingPiece.color]: clampEnergy(state.energy[movingPiece.color] + energyGain),
  };

  let moveEvaluation = evaluateClassicMove(
    movingPiece,
    fromSquare,
    toSquareName,
    to
  );

  if (capturedDecoy) {
    moveEvaluation = {
      symbol: '??',
      tone: 'blunder',
      row: to.row,
      col: to.col,
    };
  } else if (capturedRealKing || isRealKingPromotion) {
    moveEvaluation = {
      symbol: '!!',
      tone: 'brilliant',
      row: to.row,
      col: to.col,
    };
  }

  let logNote = null;
  if (capturedRealKing) {
    logNote = 'Скрытый король раскрыт и повержен!';
  } else if (capturedDecoy) {
    logNote = 'Это был двойник! Настоящий король среди пешек';
  } else if (isRealKingPromotion) {
    logNote = 'Скрытый король дошёл до края и раскрылся!';
  }

  const moveRecord = {
    kind: 'move',
    moveNumber: state.moveHistory.length + 1,
    color: movingPiece.color,
    pieceType: movingPiece.type,
    from: { row: from.row, col: from.col },
    to: { row: to.row, col: to.col },
    fromSquare,
    toSquare: toSquareName,
    captured,
    wallSelfDestruct: false,
    pawnEscaped: false,
    decoyRevealed: capturedDecoy,
    realKingCaptured: capturedRealKing,
    realKingRevealed: isRealKingPromotion,
    logNote,
    promotedTo,
    isKingCapture,
    evaluation: moveEvaluation,
  };

  const lastEvent = capturedDecoy
    ? {
        type: EVENT_TYPES.DECOY_REVEALED,
        abilityId: null,
        player: movingPiece.color,
        from: { row: from.row, col: from.col },
        to: { row: to.row, col: to.col },
        vfxData: {
          from: { row: from.row, col: from.col },
          to: { row: to.row, col: to.col },
          spawnedCells: [],
          destroyedCells: [{ row: to.row, col: to.col }],
          affectedCells: [{ row: to.row, col: to.col }],
          movedPairs: [
            {
              from: { row: from.row, col: from.col },
              to: { row: to.row, col: to.col },
            },
          ],
          path: null,
          kingCell: null,
          meta: { decoyRevealed: true },
        },
        fx: {
          animation: 'decoy_revealed',
          shake: 'medium',
          badge: '??',
          sound: 'illegal',
        },
        timestamp,
      }
    : {
        type: captured ? EVENT_TYPES.CAPTURE : EVENT_TYPES.MOVE,
        abilityId: null,
        player: movingPiece.color,
        from: { row: from.row, col: from.col },
        to: { row: to.row, col: to.col },
        vfxData: {
          from: { row: from.row, col: from.col },
          to: { row: to.row, col: to.col },
          spawnedCells: [],
          destroyedCells: captured ? [{ row: to.row, col: to.col }] : [],
          affectedCells: [{ row: to.row, col: to.col }],
          movedPairs: [
            {
              from: { row: from.row, col: from.col },
              to: { row: to.row, col: to.col },
            },
          ],
          path: null,
          kingCell: null,
          meta: {
            isKingCapture,
            realKingCaptured: capturedRealKing,
            realKingRevealed: isRealKingPromotion,
            capturedType: captured?.type ?? null,
            capturedColor: captured?.color ?? null,
          },
        },
        fx: isKingCapture
          ? {
              animation: 'king_capture',
              shake: 'heavy',
              badge: capturedRealKing ? '!!' : null,
              sound: 'victory',
            }
          : isRealKingPromotion
            ? {
                animation: 'king_reveal',
                shake: 'light',
                badge: '!!',
                sound: 'brilliant',
              }
            : captured
              ? {
                  animation: 'capture',
                  shake: 'light',
                  badge: null,
                  sound: 'capture',
                }
              : null,
        timestamp,
      };

  return checkSnakeCollapse({
    ...state,
    board: nextBoard,
    cells: tickedCells,
    isKingDuel: isKingDuel(nextBoard),
    turn: nextTurn,
    turnCount: nextTurnCount,
    status: nextStatus,
    winner: nextWinner,
    energy: nextEnergy,
    lastMove: moveRecord,
    lastEvent,
    moveEvaluation,
    captured: nextCaptured,
    moveHistory: [...state.moveHistory, moveRecord],
  });
}
