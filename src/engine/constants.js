export const BOARD_SIZE = 8;

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];

export const COLORS = Object.freeze({
  WHITE: 'white',
  BLACK: 'black',
});

export const PIECE_TYPES = Object.freeze({
  KING: 'king',
  QUEEN: 'queen',
  ROOK: 'rook',
  BISHOP: 'bishop',
  KNIGHT: 'knight',
  PAWN: 'pawn',
});

export const GAME_STATUS = Object.freeze({
  PLAYING: 'playing',
  FINISHED: 'finished',
  DRAW: 'draw',
});

export const GAME_MODES = Object.freeze({
  TACTICS: 'tactics',
  CHAOS: 'chaos',
});

export const GAME_MODE_CONFIGS = Object.freeze({
  [GAME_MODES.TACTICS]: Object.freeze({
    id: GAME_MODES.TACTICS,
    name: 'Тактика',
    description: 'Старт с 3 ЭН, +1 за ход, +2 за взятие',
    startEnergy: 3,
    moveGain: 1,
    captureGain: 2,
  }),
  [GAME_MODES.CHAOS]: Object.freeze({
    id: GAME_MODES.CHAOS,
    name: 'Абсолютный хаос',
    description: 'Старт с 6 ЭН, +3 за каждый ход',
    startEnergy: 6,
    moveGain: 3,
    captureGain: 3,
  }),
});

export const OPPONENT_MODES = Object.freeze({
  PASS_AND_PLAY: 'pass_and_play',
  BOT: 'bot',
});

export const DECK_MODES = Object.freeze({
  CUSTOM: 'custom',
  DRAFT: 'draft',
});

export const OPPONENT_MODE_CONFIGS = Object.freeze({
  [OPPONENT_MODES.PASS_AND_PLAY]: Object.freeze({
    id: OPPONENT_MODES.PASS_AND_PLAY,
    name: 'Два игрока на одном экране',
    description: 'Pass & Play — ходите по очереди на одном устройстве',
  }),
  [OPPONENT_MODES.BOT]: Object.freeze({
    id: OPPONENT_MODES.BOT,
    name: 'Против бота',
    description: 'Вы играете за белых, бот управляет чёрными',
  }),
});

export const BOT_ABILITY_CHANCE = 0.4;
export const BOT_DELAY_MIN_MS = 600;
export const BOT_DELAY_MAX_MS = 900;

export const EFFECT_TYPES = Object.freeze({
  WALL: 'wall',
  TRAPPED: 'trapped',
  CRATER: 'crater',
  DECOY_KING: 'decoyKing',
  REAL_KING: 'realKing',
  CLEARED: 'cleared',
  SNAKE_HEAD: 'snakeHead',
  SNAKE_CONVERTED: 'snakeConverted',
});

export const ABILITY_CATEGORIES = Object.freeze({
  OPENING: 'opening',
  ATTACK: 'attack',
  DEFENSE: 'defense',
  TRAP: 'trap',
  ULTIMATE: 'ultimate',
});

export const ABILITY_CATEGORY_LABELS = Object.freeze({
  [ABILITY_CATEGORIES.OPENING]: 'Дебют',
  [ABILITY_CATEGORIES.ATTACK]: 'Атака',
  [ABILITY_CATEGORIES.DEFENSE]: 'Защита',
  [ABILITY_CATEGORIES.TRAP]: 'Ловушка',
  [ABILITY_CATEGORIES.ULTIMATE]: 'Ультимейт',
});

export const ABILITY_TARGETING = Object.freeze({
  INSTANT: 'instant',
  CELL: 'cell',
  PIECE: 'piece',
});

export const ABILITY_TARGETING_LABELS = Object.freeze({
  [ABILITY_TARGETING.INSTANT]: 'Мгновенная',
  [ABILITY_TARGETING.CELL]: 'Клетка',
  [ABILITY_TARGETING.PIECE]: 'Фигура',
});

export const MIN_ENERGY = 0;
export const MAX_ENERGY = 10;
export const INITIAL_ENERGY = 3;
export const ENERGY_GAIN_MOVE = 1;
export const ENERGY_GAIN_CAPTURE = 2;

export const CRATER_DURATION_TURNS = 2;
export const PAWN_ESCAPE_CHANCE = 0.15;

export const EVENT_TYPES = Object.freeze({
  MOVE: 'move',
  CAPTURE: 'capture',
  WALL_SELF_DESTRUCT: 'wall_self_destruct',
  DECOY_REVEALED: 'decoyRevealed',
  SNAKE_TRAPPED: 'snakeTrapped',
  ABILITY: 'ability',
  PAWN_ESCAPE: 'pawn_escape',
  MERCY_DRAW: 'mercy_draw',
  TIMEOUT: 'timeout',
});
