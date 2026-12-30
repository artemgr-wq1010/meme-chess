import { COLORS, EFFECT_TYPES, PIECE_TYPES } from '../constants.js';
import { toSquare } from '../board.js';
import { getPiecesInArea, hasEffect, isTrueKing } from '../boardHelpers.js';
import { PUZZLE_DIFFICULTIES } from './helpers.js';

export const p03InterrogationPuzzle = Object.freeze({
  id: 'p03_interrogation',
  number: 3,
  title: 'Где настоящий царь?',
  difficulty: PUZZLE_DIFFICULTIES.MEDIUM,
  tag: 'Допрос',
  goalText: 'Раскрой скрытого короля и заверши партию за 2 хода.',
  hint: 'Пешка на d6 уже отмечена серой галочкой как проверенная. Примени «Допрос» к непроверенной пешке, а затем добей раскрытого короля.',
  hintTarget: Object.freeze({
    type: 'square',
    square: 'f6',
  }),
  explanation:
    '«Допрос» на f6 вытянул настоящего короля прямо к твоим фигурам, оглушил его и убрал двойника на e8 — оставалось лишь нанести финальный удар!',
  turn: COLORS.WHITE,
  turnNumber: 1,
  whiteEnergy: 3,
  blackEnergy: 0,
  whiteDeck: Object.freeze(['interrogation']),
  blackDeck: Object.freeze([]),
  pieces: Object.freeze([
    { type: PIECE_TYPES.KING, color: COLORS.WHITE, square: 'e1' },
    { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE, square: 'e2' },
    {
      type: PIECE_TYPES.KING,
      color: COLORS.BLACK,
      square: 'e8',
      effects: [{ type: EFFECT_TYPES.DECOY_KING, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.PAWN,
      color: COLORS.BLACK,
      square: 'd6',
      effects: [{ type: EFFECT_TYPES.CLEARED, turnsLeft: 999 }],
    },
    {
      type: PIECE_TYPES.PAWN,
      color: COLORS.BLACK,
      square: 'f6',
      effects: [{ type: EFFECT_TYPES.REAL_KING, turnsLeft: 999 }],
    },
  ]),
  steps: Object.freeze([
    {
      accept(action) {
        if (action.type !== 'ability' || action.abilityId !== 'interrogation') {
          return false;
        }
        return (
          Boolean(action.target) &&
          toSquare(action.target.row, action.target.col) === 'f6'
        );
      },
      trapFeedback(action) {
        if (
          action.type === 'move' &&
          action.to &&
          toSquare(action.to.row, action.to.col) === 'e8'
        ) {
          return 'Это двойник! Сначала допроси непроверенную пешку';
        }
        if (
          action.type === 'ability' &&
          action.abilityId === 'interrogation' &&
          action.target &&
          toSquare(action.target.row, action.target.col) === 'd6'
        ) {
          return 'На d6 уже стоит серая галочка — эта пешка проверена. Попробуй другую!';
        }
        return null;
      },
      reply: Object.freeze({
        from: 'd6',
        to: 'd5',
      }),
    },
    {
      accept(_action, stateAfter) {
        const blackKings = getPiecesInArea(
          stateAfter.board,
          null,
          (piece) =>
            piece.color === COLORS.BLACK &&
            (piece.type === PIECE_TYPES.KING ||
              hasEffect(piece, EFFECT_TYPES.REAL_KING))
        );
        return blackKings.length === 0;
      },
      trapFeedback() {
        return 'Король соперника уже раскрыт прямо рядом с твоим королём — съешь его!';
      },
    },
  ]),
  winCondition(state) {
    const blackTrueKings = getPiecesInArea(
      state.board,
      null,
      (piece) =>
        piece.color === COLORS.BLACK &&
        (isTrueKing(piece) || piece.type === PIECE_TYPES.KING)
    );
    return blackTrueKings.length === 0;
  },
});
