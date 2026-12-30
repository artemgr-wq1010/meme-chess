import { COLORS, PIECE_TYPES } from '../constants.js';
import { getPiecesInArea } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p04WallTrapPuzzle = Object.freeze({
  id: 'p04_wall_trap',
  number: 4,
  title: 'Удар об стену',
  difficulty: PUZZLE_DIFFICULTIES.EASY,
  tag: 'Китайская стена',
  goalText: 'Построй преграду — соперник сам разобьётся об неё.',
  hint: 'Неуязвимые ладьи на 4-й линии уничтожают любую фигуру, которая их атакует.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'great_wall',
  }),
  explanation:
    '«Китайская стена» выставила неуязвимых ладей на всю 4-ю линию. Атаковав стену на e4, вражеский ферзь разбился и уничтожил сам себя.',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 4,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['great_wall']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'e8' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, square: 'e6' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return action.type === 'ability' && action.abilityId === 'great_wall';
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Королём ферзя не остановить — построй «Китайскую стену»!';
        }
        return null;
      },
      reply: Object.freeze({
        from: 'e6',
        to: 'e4',
      }),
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
