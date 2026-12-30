import { COLORS, PIECE_TYPES } from '../constants.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p01BerlinPuzzle = Object.freeze({
  id: 'p01_berlin',
  number: 1,
  title: 'Против орды ферзей',
  difficulty: PUZZLE_DIFFICULTIES.EASY,
  tag: 'Берлинская защита',
  goalText: 'Уничтожь всех вражеских ферзей за 1 ход.',
  hint: 'Посмотри на свою карту защиты — она мгновенно сметает всех ферзей соперника с доски.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'berlin_defense',
  }),
  explanation:
    '«Берлинская защита» уничтожает сразу всех ферзей соперника независимо от их позиции и выставляет ряд твоих слонов.',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 6,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['berlin_defense']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'e8' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'a5' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'c6' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'f6' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'h5' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return (
          action.type === 'ability' && action.abilityId === 'berlin_defense'
        );
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Обычным ходом короля орду ферзей не остановить — используй карту!';
        }
        return null;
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
