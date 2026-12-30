import { COLORS, EFFECT_TYPES, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p09SnakeCollapsePuzzle = Object.freeze({
  id: 'p09_snake_collapse',
  number: 9,
  title: 'Зажми голову',
  difficulty: PUZZLE_DIFFICULTIES.HARD,
  tag: 'Змейка',
  goalText: 'У тебя нет карт. Верни 3 переманенные фигуры за 1 ход.',
  hint: 'Голова змейки на d4 уже окружена с трёх сторон (c4, e4, d5). Перекрой последнюю свободную ортогональную клетку на d3 — змейка зажмёт саму себя и распадётся.',
  hintTarget: Object.freeze({
    type: 'square',
    square: 'd3',
  }),
  explanation:
    'Когда все 4 ортогональные клетки вокруг головы змейки заняты, змейка упирается сама в себя и схлопывается — все 3 переманенные фигуры мгновенно возвращаются к тебе!',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 0,
  blackEnergy: 0,
  whiteDeck: Object.freeze([]),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'd2' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'e8' },
    {
      id: 'snake_head_p09',
      type: PIECE_TYPES.QUEEN,
      color: COLORS.BLACK,
      square: 'd4',
      effects: [{ type: EFFECT_TYPES.SNAKE_HEAD, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.ROOK,
      color: COLORS.BLACK,
      square: 'c4',
      effects: [
        {
          type: EFFECT_TYPES.SNAKE_CONVERTED,
          turnsLeft: 999,
          ownerHeadId: 'snake_head_p09',
          originalColor: COLORS.WHITE,
        },
      ],
    },
    {
      type: PIECE_TYPES.BISHOP,
      color: COLORS.BLACK,
      square: 'e4',
      effects: [
        {
          type: EFFECT_TYPES.SNAKE_CONVERTED,
          turnsLeft: 999,
          ownerHeadId: 'snake_head_p09',
          originalColor: COLORS.WHITE,
        },
      ],
    },
    {
      type: PIECE_TYPES.KNIGHT,
      color: COLORS.BLACK,
      square: 'd5',
      effects: [
        {
          type: EFFECT_TYPES.SNAKE_CONVERTED,
          turnsLeft: 999,
          ownerHeadId: 'snake_head_p09',
          originalColor: COLORS.WHITE,
        },
      ],
    },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        if (action.type !== 'move' || !action.from || !action.to) {
          return false;
        }
        return (
          toSquare(action.from.row, action.from.col) === 'd2' &&
          toSquare(action.to.row, action.to.col) === 'd3'
        );
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Посмотри на голову змейки на d4: три ортогональные клетки вокруг неё уже заняты — перекрой четвёртую!';
        }
        return null;
      },
    },
  ]),
  winCondition(state) {
    const whitePieces = getPiecesInArea(
      state.board,
      null,
      (piece) => piece.color === COLORS.WHITE
    );
    return whitePieces.length >= 5;
  },
});
