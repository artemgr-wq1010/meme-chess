import {
  BOARD_SIZE,
  COLORS,
  EFFECT_TYPES,
  EVENT_TYPES,
  GAME_STATUS,
  PIECE_TYPES,
} from './constants.js';
import { cloneBoard, cloneCells, toSquare } from './board.js';
import { getOpponentColor, hasEffect, isTrueKing } from './boardHelpers.js';
import { getLegalMoves } from './rules.js';

export const REVIEW_BADGE_ORDER = Object.freeze([
  'brilliant',
  'great',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
]);

export const REVIEW_BADGES = Object.freeze({
  brilliant: Object.freeze({
    id: 'brilliant',
    symbol: '!!',
    label: 'Блестяще',
    color: '#26c2a3',
    textColor: '#071b17',
    accuracyWeight: 100,
  }),
  great: Object.freeze({
    id: 'great',
    symbol: '!',
    label: 'Отличный ход',
    color: '#5c9ce6',
    textColor: '#061524',
    accuracyWeight: 100,
  }),
  good: Object.freeze({
    id: 'good',
    symbol: 'OK',
    label: 'Хороший ход',
    color: '#81b64c',
    textColor: '#0c1805',
    accuracyWeight: 88,
  }),
  inaccuracy: Object.freeze({
    id: 'inaccuracy',
    symbol: '?!',
    label: 'Неточность',
    color: '#f7c631',
    textColor: '#1f1602',
    accuracyWeight: 68,
  }),
  mistake: Object.freeze({
    id: 'mistake',
    symbol: '?',
    label: 'Ошибка',
    color: '#e58f2a',
    textColor: '#1f1002',
    accuracyWeight: 42,
  }),
  blunder: Object.freeze({
    id: 'blunder',
    symbol: '??',
    label: 'Зевок',
    color: '#ca3431',
    textColor: '#ffffff',
    accuracyWeight: 12,
  }),
});

const PIECE_BASE_VALUES = Object.freeze({
  [PIECE_TYPES.PAWN]: 1,
  [PIECE_TYPES.KNIGHT]: 3,
  [PIECE_TYPES.BISHOP]: 3,
  [PIECE_TYPES.ROOK]: 5,
  [PIECE_TYPES.QUEEN]: 9,
  [PIECE_TYPES.KING]: 0,
});

const WALL_VALUE = 2.5;
const ENERGY_WEIGHT = 0.25;

const PIECE_SHORT_NOTATION = Object.freeze({
  [PIECE_TYPES.KING]: 'K',
  [PIECE_TYPES.QUEEN]: 'Q',
  [PIECE_TYPES.ROOK]: 'R',
  [PIECE_TYPES.BISHOP]: 'B',
  [PIECE_TYPES.KNIGHT]: 'N',
  [PIECE_TYPES.PAWN]: '',
});

const GOOD_COMMENTS = Object.freeze([
  'Спокойный, надёжный ход без лишнего риска.',
  'Уверенный рабочий ход — копим энергию и держим позицию.',
  'Грамотная перестройка фигур по плану.',
  'Чистый ход без потерь и с прибавкой энергии.',
]);

export function formatSnapshotNotation(entry) {
  if (!entry) {
    return 'Старт';
  }
  if (entry.kind === 'draw') {
    return '1/2–1/2';
  }
  if (entry.kind === 'resign') {
    return 'Сдача';
  }
  if (entry.kind === 'timeout') {
    return 'Время';
  }
  if (entry.kind === 'ability') {
    return entry.abilityName ?? entry.abilityId ?? 'Карта';
  }
  if (entry.pawnEscaped) {
    return `${entry.fromSquare} побег`;
  }
  const prefix = PIECE_SHORT_NOTATION[entry.pieceType] ?? '';
  if (entry.wallSelfDestruct) {
    return `${prefix}${entry.toSquare}×ст`;
  }
  const captureMark = entry.captured ? 'x' : '';
  const promotion =
    entry.promotedTo === PIECE_TYPES.KING
      ? '=K'
      : entry.promotedTo
        ? '=Q'
        : '';
  const kingSuffix = entry.isKingCapture ? '#' : '';
  if (!prefix && entry.captured && entry.fromSquare) {
    return `${entry.fromSquare[0]}x${entry.toSquare}${promotion}${kingSuffix}`;
  }
  return `${prefix}${captureMark}${entry.toSquare}${promotion}${kingSuffix}`;
}

/**
 * Creates a deep, serializable snapshot of the game state for review playback.
 * Optionally stores frozen chess clock values (whiteTimeMs, blackTimeMs).
 */
export function createGameSnapshot(state, clocks = null) {
  const latestRecord =
    state.moveHistory && state.moveHistory.length > 0
      ? state.moveHistory[state.moveHistory.length - 1]
      : null;

  return {
    ply: state.moveHistory?.length ?? 0,
    board: cloneBoard(state.board),
    cells: state.cells ? cloneCells(state.cells) : [],
    energy: {
      [COLORS.WHITE]: state.energy?.[COLORS.WHITE] ?? 0,
      [COLORS.BLACK]: state.energy?.[COLORS.BLACK] ?? 0,
    },
    whiteTimeMs:
      typeof clocks?.whiteTimeMs === 'number' ? clocks.whiteTimeMs : null,
    blackTimeMs:
      typeof clocks?.blackTimeMs === 'number' ? clocks.blackTimeMs : null,
    turn: state.turn,
    status: state.status,
    winner: state.winner ?? null,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    lastEvent: state.lastEvent ? { ...state.lastEvent } : null,
    captured: {
      [COLORS.WHITE]: (state.captured?.[COLORS.WHITE] ?? []).map((p) => ({ ...p })),
      [COLORS.BLACK]: (state.captured?.[COLORS.BLACK] ?? []).map((p) => ({ ...p })),
    },
    moveRecord: latestRecord ? { ...latestRecord } : null,
    notation: formatSnapshotNotation(latestRecord),
  };
}

function getPieceEvalValue(piece) {
  if (!piece) return 0;
  let value = hasEffect(piece, EFFECT_TYPES.WALL)
    ? WALL_VALUE
    : (PIECE_BASE_VALUES[piece.type] ?? 0);

  if (hasEffect(piece, EFFECT_TYPES.TRAPPED)) {
    value *= 0.5;
  }
  return value;
}

function inspectKings(board) {
  let hasWhiteKing = false;
  let hasBlackKing = false;

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = board[row]?.[col];
      if (isTrueKing(piece)) {
        if (piece.color === COLORS.WHITE) hasWhiteKing = true;
        if (piece.color === COLORS.BLACK) hasBlackKing = true;
      }
    }
  }

  return { hasWhiteKing, hasBlackKing };
}

/**
 * Evaluates board material + status effects + energy from White's perspective.
 * Returns a number (e.g. +4.5, -2.0) or 'M' if a king has been captured.
 */
export function evaluatePosition(board, whiteEnergy = 0, blackEnergy = 0) {
  const { hasWhiteKing, hasBlackKing } = inspectKings(board);
  if (!hasWhiteKing || !hasBlackKing) {
    return 'M';
  }

  let score = 0;
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = board[row]?.[col];
      if (!piece) continue;
      const val = getPieceEvalValue(piece);
      score += piece.color === COLORS.WHITE ? val : -val;
    }
  }

  score += (whiteEnergy - blackEnergy) * ENERGY_WEIGHT;
  return Math.round(score * 100) / 100;
}

function getNumericEval(board, whiteEnergy, blackEnergy, winnerHint = null) {
  const raw = evaluatePosition(board, whiteEnergy, blackEnergy);
  if (raw === 'M') {
    const { hasWhiteKing, hasBlackKing } = inspectKings(board);
    if (hasWhiteKing && !hasBlackKing) return 20;
    if (hasBlackKing && !hasWhiteKing) return -20;
    if (winnerHint === COLORS.WHITE) return 20;
    if (winnerHint === COLORS.BLACK) return -20;
    return 0;
  }
  return raw;
}

function findKingCaptureMove(board, color) {
  const pseudoState = {
    board,
    turn: color,
    status: GAME_STATUS.PLAYING,
  };

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = board[row]?.[col];
      if (!piece || piece.color !== color) continue;
      const moves = getLegalMoves(pseudoState, { row, col });
      for (const move of moves) {
        const target = board[move.row]?.[move.col];
        if (
          target?.type === PIECE_TYPES.KING &&
          !hasEffect(target, EFFECT_TYPES.DECOY_KING) &&
          !move.isWallTarget
        ) {
          return {
            from: { row, col },
            to: { row: move.row, col: move.col },
          };
        }
      }
    }
  }

  return null;
}

function getMaxCaptureThreatValue(board, attackerColor) {
  const pseudoState = {
    board,
    turn: attackerColor,
    status: GAME_STATUS.PLAYING,
  };

  let maxVal = 0;
  let threatensKing = false;

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const piece = board[row]?.[col];
      if (!piece || piece.color !== attackerColor) continue;
      const moves = getLegalMoves(pseudoState, { row, col });
      for (const move of moves) {
        if (!move.isCapture || move.isWallTarget) continue;
        const target = board[move.row]?.[move.col];
        if (!target) continue;
        if (
          target.type === PIECE_TYPES.KING &&
          !hasEffect(target, EFFECT_TYPES.DECOY_KING)
        ) {
          threatensKing = true;
        } else {
          const val = PIECE_BASE_VALUES[target.type] ?? 0;
          if (val > maxVal) {
            maxVal = val;
          }
        }
      }
    }
  }

  return { maxVal, threatensKing };
}

function getAbilityComment(abilityId, badge, enemyCapturedDelta) {
  if (badge === 'inaccuracy') {
    if (abilityId === 'meteor') {
      return 'Метеорит ударил по пустым клеткам — зрелищно, но без урона фигурам.';
    }
    if (abilityId === 'giant_fan') {
      return 'Вентилятор почти не сместил вражеские фигуры — энергия потрачена впустую.';
    }
    return 'Способность дала слабый эффект — энергию можно было приберечь.';
  }

  switch (abilityId) {
    case 'meteor':
      return enemyCapturedDelta >= 2
        ? 'Метеорит стёр пол-доски. Гениально.'
        : 'Метеорит оставил кратеры и проредил ряды соперника.';
    case 'gagarin_cannon':
      return 'Пушка Гагарина забросила коня прямо к королю соперника — блестящий выпад!';
    case 'great_wall':
      return 'Китайская стена перекрыла фронт и надёжно заблокировала прорыв.';
    case 'rook_bastion':
      return 'Бастион боевых ладей превратил фланг в настоящую крепость!';
    case 'knight_roundup':
      return 'Конная облава вывела кавалерию и сгрудила пешки соперника в центре!';
    case 'captivity':
      return 'Самая опасная фигура соперника отправлена за решётку на 2 хода.';
    case 'napoleon_debut':
      return 'Пешки мгновенно сомкнулись в боевой клин Наполеона.';
    case 'peter_first':
      return 'Дебют Петра I: король оставил двойника на троне и тайно скрылся среди пешек!';
    case 'interrogation':
      return 'Допрос притянул фигуру соперника к королю и оглушил на 1 ход.';
    case 'giant_fan':
      return enemyCapturedDelta >= 2
        ? 'Гигантский вентилятор сдул сразу несколько фигур за край доски!'
        : 'Порыв вентилятора отбросил армию соперника назад.';
    case 'genghis_horde':
      return 'Орда Чингисхана превратила пешки в стремительную кавалерию!';
    case 'berlin_defense':
      return 'Берлинская защита уничтожила вражеских ферзей и выстроила слонов.';
    case 'queen_formation':
      return 'Ферзевая расстановка превратила первую линию в несокрушимую батарею!';
    case 'coup':
      return 'Переворот переманил фигуры соперника прямо на вашу сторону!';
    case 'snakeGambit':
      return badge === 'inaccuracy'
        ? 'Змейка никого не достала и лишь сместилась к центру — энергию стоило приберечь.'
        : 'Змейка сделала стремительный рывок и переманила фигуры соперника!';
    default:
      return 'Своевременная активация карты переломила ход партии.';
  }
}

function resolveFocusSquare(snapshot) {
  const move = snapshot.moveRecord ?? snapshot.lastMove;
  const event = snapshot.lastEvent;
  if (move?.to) return move.to;
  if (event?.to) return event.to;
  if (move?.from) return move.from;
  if (event?.from) return event.from;
  return null;
}

function createEmptyBadgeCounts() {
  return {
    brilliant: 0,
    great: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

/**
 * Analyzes an array of game snapshots (index 0 = initial board, 1..N = turns).
 */
export function analyzeGame(snapshots = []) {
  if (!Array.isArray(snapshots) || snapshots.length === 0) {
    return {
      initialEval: 0,
      initialEvalNumeric: 0,
      moves: [],
      timeline: [],
      accuracy: { [COLORS.WHITE]: null, [COLORS.BLACK]: null },
      badgeCounts: {
        [COLORS.WHITE]: createEmptyBadgeCounts(),
        [COLORS.BLACK]: createEmptyBadgeCounts(),
      },
    };
  }

  const start = snapshots[0];
  const initialEval = evaluatePosition(
    start.board,
    start.energy?.[COLORS.WHITE] ?? 0,
    start.energy?.[COLORS.BLACK] ?? 0
  );
  const initialEvalNumeric = getNumericEval(
    start.board,
    start.energy?.[COLORS.WHITE] ?? 0,
    start.energy?.[COLORS.BLACK] ?? 0,
    start.winner
  );

  const badgeCounts = {
    [COLORS.WHITE]: createEmptyBadgeCounts(),
    [COLORS.BLACK]: createEmptyBadgeCounts(),
  };

  const accuracyBuckets = {
    [COLORS.WHITE]: [],
    [COLORS.BLACK]: [],
  };

  const moves = [];
  const timeline = [
    {
      ply: 0,
      evalAfter: initialEval,
      evalNumeric: initialEvalNumeric,
      badge: null,
      player: null,
    },
  ];

  for (let i = 1; i < snapshots.length; i += 1) {
    const prev = snapshots[i - 1];
    const curr = snapshots[i];
    const record = curr.moveRecord ?? curr.lastMove ?? null;
    const event = curr.lastEvent ?? null;
    const mover = record?.color ?? event?.player ?? prev.turn;
    const opponent = getOpponentColor(mover);
    const sign = mover === COLORS.WHITE ? 1 : -1;

    const evalBeforeNum = getNumericEval(
      prev.board,
      prev.energy?.[COLORS.WHITE] ?? 0,
      prev.energy?.[COLORS.BLACK] ?? 0,
      prev.winner
    );
    const evalAfterRaw = evaluatePosition(
      curr.board,
      curr.energy?.[COLORS.WHITE] ?? 0,
      curr.energy?.[COLORS.BLACK] ?? 0
    );
    const evalAfterNum = getNumericEval(
      curr.board,
      curr.energy?.[COLORS.WHITE] ?? 0,
      curr.energy?.[COLORS.BLACK] ?? 0,
      curr.winner
    );

    const deltaForMover = (evalAfterNum - evalBeforeNum) * sign;

    // Terminal administrative events (draw / resign)
    if (record?.kind === 'draw' || event?.type === EVENT_TYPES.MERCY_DRAW) {
      moves.push({
        ply: i,
        player: mover,
        notation: curr.notation,
        evalAfter: evalAfterRaw,
        evalNumeric: evalAfterNum,
        badge: 'good',
        badgeMeta: REVIEW_BADGES.good,
        comment: 'Короли проявили благородство и завершили дуэль миром.',
        focusSquare: null,
        missedKingCapture: null,
        isTerminalAdmin: true,
      });
      timeline.push({
        ply: i,
        evalAfter: evalAfterRaw,
        evalNumeric: evalAfterNum,
        badge: 'good',
        player: mover,
      });
      continue;
    }

    if (
      record?.kind === 'resign' ||
      event?.type === 'resign' ||
      record?.kind === 'timeout' ||
      event?.type === EVENT_TYPES.TIMEOUT
    ) {
      const isTimeout =
        record?.kind === 'timeout' || event?.type === EVENT_TYPES.TIMEOUT;
      const winnerSign = curr.winner === COLORS.WHITE ? 20 : -20;
      moves.push({
        ply: i,
        player: mover,
        notation: curr.notation,
        evalAfter: evalAfterRaw,
        evalNumeric: winnerSign,
        badge: null,
        badgeMeta: null,
        comment: isTimeout
          ? mover === COLORS.WHITE
            ? 'У белых вышло время на часах — победа соперника.'
            : 'У чёрных вышло время на часах — победа соперника.'
          : mover === COLORS.WHITE
            ? 'Белые признали поражение и сложили оружие.'
            : 'Чёрные признали поражение и сложили оружие.',
        focusSquare: null,
        missedKingCapture: null,
        isTerminalAdmin: true,
      });
      timeline.push({
        ply: i,
        evalAfter: evalAfterRaw,
        evalNumeric: winnerSign,
        badge: null,
        player: mover,
      });
      continue;
    }

    const prevCapturedByMover = prev.captured?.[mover]?.length ?? 0;
    const currCapturedByMover = curr.captured?.[mover]?.length ?? 0;
    const enemyCapturedDelta = Math.max(
      0,
      currCapturedByMover - prevCapturedByMover
    );

    const missedKingOpportunity = findKingCaptureMove(prev.board, mover);
    const didCaptureEnemyKing =
      evalAfterRaw === 'M' && curr.winner === mover;

    const threatBefore = getMaxCaptureThreatValue(prev.board, opponent);
    const threatAfter = getMaxCaptureThreatValue(curr.board, opponent);
    const newHangingLoss = Math.max(0, threatAfter.maxVal - threatBefore.maxVal);

    const isClassicBlunderOpening =
      record?.kind === 'move' &&
      record?.pieceType === PIECE_TYPES.PAWN &&
      ((record.fromSquare === 'e2' && record.toSquare === 'e4') ||
        (record.fromSquare === 'd2' && record.toSquare === 'd4'));

    const isWallSuicide =
      Boolean(record?.wallSelfDestruct) ||
      event?.type === EVENT_TYPES.WALL_SELF_DESTRUCT;

    const isDecoyRevealed =
      Boolean(record?.decoyRevealed) ||
      event?.type === EVENT_TYPES.DECOY_REVEALED;

    const isSnakeTrapped =
      Boolean(record?.snakeTrapped) ||
      event?.type === EVENT_TYPES.SNAKE_TRAPPED;

    const isRealKingCaptured = Boolean(record?.realKingCaptured);
    const isRealKingRevealed = Boolean(record?.realKingRevealed);

    const isPawnEscape =
      Boolean(record?.pawnEscaped) ||
      event?.type === EVENT_TYPES.PAWN_ESCAPE;

    const isAbility =
      record?.kind === 'ability' || event?.type === EVENT_TYPES.ABILITY;

    let badge = 'good';
    let comment = GOOD_COMMENTS[i % GOOD_COMMENTS.length];
    let missedKingCapture = null;

    if (isClassicBlunderOpening) {
      badge = 'blunder';
      comment =
        record.toSquare === 'e4'
          ? 'Классический зевок e4 — слишком серьёзно для этой игры.'
          : 'Скучный классический d4 — здесь ждут хаос, а не учебник дебютов.';
    } else if (isDecoyRevealed) {
      badge = 'blunder';
      comment =
        'Это был двойник! Ход потрачен на подставного короля, пока настоящий спокойно прячется среди пешек.';
    } else if (isSnakeTrapped) {
      badge = 'blunder';
      comment =
        'Змейка упёрлась сама в себя! Голова зажата со всех сторон — все переманенные фигуры вернулись врагу.';
    } else if (isWallSuicide) {
      badge = 'blunder';
      comment = 'Атака в Китайскую стену ожидаемо закончилась плохо.';
    } else if (missedKingOpportunity && !didCaptureEnemyKing) {
      badge = 'blunder';
      missedKingCapture = missedKingOpportunity;
      const fromSq = toSquare(
        missedKingOpportunity.from.row,
        missedKingOpportunity.from.col
      );
      const toSq = toSquare(
        missedKingOpportunity.to.row,
        missedKingOpportunity.to.col
      );
      comment = `Упущен мгновенный удар по королю (${fromSq}–${toSq})! Партию можно было закончить сразу.`;
    } else if (isPawnEscape) {
      badge = 'brilliant';
      comment =
        'Последняя пешка устала от этой партии и сбежала за край доски. Гениально.';
    } else if (didCaptureEnemyKing) {
      badge = isAbility || isRealKingCaptured ? 'brilliant' : 'great';
      comment = isRealKingCaptured
        ? 'Скрытый король раскрыт и повержен! Идеальное попадание.'
        : isAbility
          ? 'Решающая способность ставит победную точку в партии!'
          : 'Точный финальный удар по вражескому королю — чистая победа!';
    } else if (threatAfter.threatensKing) {
      badge = 'blunder';
      comment = 'Опасный зевок: ваш король остался под прямым ударом соперника!';
    } else if (isAbility) {
      const abilityId = record?.abilityId ?? event?.abilityId;
      if (abilityId === 'interrogation' && isRealKingRevealed) {
        badge = 'brilliant';
        comment = 'Допрос удался — настоящий король мгновенно раскрыт и оглушён!';
      } else if (abilityId === 'snakeGambit') {
        const converted = record?.convertedCount ?? event?.convertedCount ?? 0;
        if (record?.snakeWeak || event?.snakeWeak || converted === 0) {
          badge = 'inaccuracy';
          comment =
            'Змейка никого не достала и лишь сместилась к центру — слабый ультимейт.';
        } else if (converted >= 2 || deltaForMover >= 4.0) {
          badge = 'brilliant';
          comment = `Змейка совершила блестящий рывок и переманила ${converted} фигуры соперника!`;
        } else {
          badge = 'great';
          comment =
            'Змейка переманила вражескую фигуру — теперь важно беречь голову от окружения.';
        }
      } else if (abilityId === 'peter_first') {
        badge = 'brilliant';
        comment = getAbilityComment(abilityId, badge, enemyCapturedDelta);
      } else if (
        abilityId === 'gagarin_cannon' ||
        enemyCapturedDelta >= 2 ||
        deltaForMover >= 4.0
      ) {
        badge = 'brilliant';
        comment = getAbilityComment(abilityId, badge, enemyCapturedDelta);
      } else if (
        deltaForMover <= -0.75 ||
        ((abilityId === 'meteor' || abilityId === 'giant_fan') &&
          enemyCapturedDelta === 0 &&
          deltaForMover <= 0)
      ) {
        badge = 'inaccuracy';
        comment = getAbilityComment(abilityId, badge, enemyCapturedDelta);
      } else {
        badge = 'great';
        comment = getAbilityComment(abilityId, badge, enemyCapturedDelta);
      }
    } else {
      // Standard chess move / capture
      const capturedPiece = record?.captured ?? null;
      const capturedVal = capturedPiece
        ? (PIECE_BASE_VALUES[capturedPiece.type] ?? 0)
        : 0;

      if (isRealKingRevealed && record?.promotedTo === PIECE_TYPES.KING) {
        badge = 'brilliant';
        comment =
          'Скрытый король дошёл до последней линии, сбросил маскировку и вернулся на трон!';
      } else if (record?.promotedTo === PIECE_TYPES.QUEEN) {
        badge = 'brilliant';
        comment = 'Пешка прорвалась до последней линии и стала новым ферзём!';
      } else if (newHangingLoss >= 5 && capturedVal < newHangingLoss) {
        badge = 'mistake';
        comment =
          'Серьёзная подставка — ценная фигура осталась под ударом соперника.';
      } else if (capturedVal >= 3 && newHangingLoss <= capturedVal) {
        badge = 'great';
        comment =
          capturedVal >= 9
            ? 'Мощное взятие ферзя резко разворачивает оценку партии!'
            : 'Выгодное взятие важной фигуры и хороший заряд энергии.';
      } else if (newHangingLoss >= 3 && capturedVal === 0) {
        badge = 'inaccuracy';
        comment = 'Неточность: после этого хода фигура оказалась под угрозой.';
      } else if (capturedVal > 0) {
        badge = 'good';
        comment = 'Аккуратное взятие пешки и +2 к шкале энергии.';
      } else {
        badge = 'good';
        comment = GOOD_COMMENTS[i % GOOD_COMMENTS.length];
      }
    }

    const badgeMeta = REVIEW_BADGES[badge];
    badgeCounts[mover][badge] += 1;
    accuracyBuckets[mover].push(badgeMeta.accuracyWeight);

    moves.push({
      ply: i,
      player: mover,
      notation: curr.notation,
      evalAfter: evalAfterRaw,
      evalNumeric: evalAfterNum,
      badge,
      badgeMeta,
      comment,
      focusSquare: resolveFocusSquare(curr),
      missedKingCapture,
      isTerminalAdmin: false,
    });

    timeline.push({
      ply: i,
      evalAfter: evalAfterRaw,
      evalNumeric: evalAfterNum,
      badge,
      player: mover,
    });
  }

  function computeAccuracy(weights) {
    if (weights.length === 0) return null;
    const sum = weights.reduce((acc, v) => acc + v, 0);
    return Math.max(0, Math.min(100, Math.round(sum / weights.length)));
  }

  return {
    initialEval,
    initialEvalNumeric,
    moves,
    timeline,
    accuracy: {
      [COLORS.WHITE]: computeAccuracy(accuracyBuckets[COLORS.WHITE]),
      [COLORS.BLACK]: computeAccuracy(accuracyBuckets[COLORS.BLACK]),
    },
    badgeCounts,
  };
}
