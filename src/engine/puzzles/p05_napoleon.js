import { COLORS, PIECE_TYPES } from '../constants.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p05NapoleonPuzzle = Object.freeze({
  id: 'p05_napoleon',
  number: 5,
  title: 'Быстрый клин',
  difficulty: PUZZLE_DIFFICULTIES.EASY,
  tag: 'Дебют Наполеона',
  goalText: 'Перестрой пешки в атакующий клин на первом ходу.',
  hint: 'Дебютная карта мгновенно выстраивает твои пешки в плотный атакующий клин в центре доски.',
  hintTarget: Object.freeze({
    type: 'ability',
    abilityId: 'napoleon_debut',
  }),
  explanation:
    '«Дебют Наполеона» за один ход перестраивает пешки в атакующий клин, сразу захватывая ключевые поля в центре.',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 3,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['napoleon_debut']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'a2' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'b2' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'c2' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'd2' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'e2' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'f2' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'g2' },
    { type: PIECE_TYPES.PAWN, color: COLORS.WHITE, square: 'h2' },
    { type: PIECE_TYPES.KING, color: COLORS.BLACK, square: 'e8' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'a7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'b7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'c7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'd7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'e7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'f7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'g7' },
    { type: PIECE_TYPES.PAWN, color: COLORS.BLACK, square: 'h7' },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        return (
          action.type === 'ability' && action.abilityId === 'napoleon_debut'
        );
      },
      trapFeedback(action) {
        if (action.type === 'move') {
          return 'Обычным ходом можно двинуть лишь одну пешку — используй «Дебют Наполеона»!';
        }
        return null;
      },
    },
  ]),
  winCondition(state, lastAction) {
    return (
      (lastAction?.type === 'ability' &&
        lastAction?.abilityId === 'napoleon_debut') ||
      (state.abilityUsage?.white?.napoleon_debut ?? 0) > 0
    );
  },
});
