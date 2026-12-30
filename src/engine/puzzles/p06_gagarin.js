import { COLORS, EFFECT_TYPES, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p06GagarinPuzzle = Object.freeze({
  id: 'p06_gagarin',
  number: 6,
  title: 'Через стену',
  difficulty: PUZZLE_DIFFICULTIES.MEDIUM,
  tag: 'Пушка Гагарина',
  goalText: 'Перелети стену и забери вражеского ферзя за 2 хода.',
  hint: '«Пушка Гагарина» перебрасывает твоего коня через стену прямо на свободную клетку рядом с вражеским королём — оттуда он достанет ферзя.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'gagarin_cannon',
  }),
  explanation:
    '«Пушка Гагарина» перебросила коня через глухую стену на единственную свободную клетку f7 рядом с королём, и следующим ходом конь забрал ферзя на d8.',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 6,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['gagarin_cannon']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, square: 'b1' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'e8' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'd8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'f8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'e7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'd7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'a7' },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'a5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'b5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'c5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'd5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'e5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'f5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'g5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'h5',
      effects: [{ type: EFFECT_TYPES.WALL, turnsLeft: 999 }],
    },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return (
          action.type === 'ability' && action.abilityId === 'gagarin_cannon'
        );
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Через глухую стену обычным ходом не прорваться — запускай «Пушку Гагарина»!';
        }
        return null;
      },
      reply: Object.freeze({
        from: 'a7',
        to: 'a6',
      }),
    },
    {
      accept(action) {
        return (
          action.type === 'move' &&
          Boolean(action.from) &&
          Boolean(action.to) &&
          toSquare(action.from.row, action.from.col) === 'f7' &&
          toSquare(action.to.row, action.to.col) === 'd8'
        );
      },
      trapFeedback() {
        return 'Конь уже приземлился на f7 — забери вражеского ферзя на d8!';
      },
    },
  ]),
  winCondition(state) {
    const enemyQueens = getPiecesInArea(
      state.board,
      null,
      (piece) =>
        piece.color === COLORS.BLACK && piece.type === PIECE_TYPES.QUEEN
    );
    return enemyQueens.length === 0;
  },
});
