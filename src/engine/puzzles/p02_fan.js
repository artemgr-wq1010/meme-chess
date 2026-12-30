import { COLORS, PIECE_TYPES } from '../constants.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p02FanPuzzle = Object.freeze({
  id: 'p02_fan',
  number: 2,
  title: 'Сдуй их с доски',
  difficulty: PUZZLE_DIFFICULTIES.EASY,
  tag: 'Гигантский вентилятор',
  goalText: 'Сбрось за край доски 2 фигуры соперника за 1 ход.',
  hint: 'Обе тяжёлые фигуры чёрных стоят у самого края — сильный порыв ветра сдует их за пределы поля.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'giant_fan',
  }),
  explanation:
    '«Гигантский вентилятор» отбрасывает фигуры соперника на 2 клетки к его краю. Ферзь на d7 и ладья на e8 вылетают за пределы 8-й линии и уничтожаются!',
  turn: COLORS.WHITE,
  turnNumber: 5,
  whiteEnergy: 6,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['giant_fan']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'a8' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'd7' },
    { type: PIECE_TYPES.ROOK, color: COLORS.BLACK, square: 'e8' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return action.type === 'ability' && action.abilityId === 'giant_fan';
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Королём до них не дотянуться — включи «Гигантский вентилятор»!';
        }
        return null;
      },
    },
  ]),
  winCondition(state) {
    const heavyEnemy = getPiecesInArea(
      state.board,
      null,
      (piece) =>
        piece.color === COLORS.BLACK &&
        (piece.type === PIECE_TYPES.QUEEN || piece.type === PIECE_TYPES.ROOK)
    );
    return heavyEnemy.length === 0;
  },
});
