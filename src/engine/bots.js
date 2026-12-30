export const BOT_STYLES = Object.freeze({
  NOVICE: 'novice',
  CLASSIC: 'classic',
  TACTICIAN: 'tactician',
  CHAOS: 'chaos',
});

export const DEFAULT_BOT_ID = 'classic';

/**
 * Extensible registry of bot personalities.
 * Add new bot profiles here to expose them automatically in setup and battle UI.
 */
export const BOT_PROFILES = Object.freeze([
  Object.freeze({
    id: 'novice',
    name: 'Новичок',
    rating: 400,
    role: 'Случайный гость',
    description: 'Ходит по наитию, редко замечает угрозы и иногда случайно жмёт карту.',
    icon: 'Sprout',
    accent: '#4ade80',
    deck: Object.freeze(['napoleon_debut', 'great_wall', 'giant_fan', 'captivity']),
    abilityChance: 0.15,
    delayRange: Object.freeze({ min: 500, max: 750 }),
    style: BOT_STYLES.NOVICE,
    phrases: Object.freeze({
      start: Object.freeze([
        'Надеюсь, я правильно помню, как ходит конь.',
        'Предупреждаю: правила карт я читал по диагонали.',
        'Поехали! Разберёмся по ходу партии.',
      ]),
      useAbility: Object.freeze([
        'Ой, я случайно нажал на эту кнопку.',
        'Кажется, эта карта что-то сделала!',
        'Выглядит красиво, пусть останется так.',
      ]),
      capture: Object.freeze([
        'Ого, я реально забрал крупную фигуру!',
        'Она точно была без защиты? Спасибо!',
        'Случайно вышло, но мне нравится.',
      ]),
      playerAbility: Object.freeze([
        'А так вообще можно было?!',
        'Подождите, в обычных шахматах такого нет!',
        'Эффектно, но немного пугает.',
      ]),
      win: Object.freeze([
        'Я победил?! Это срочно надо сохранить.',
        'Сам не понял как, но получилось!',
      ]),
      lose: Object.freeze([
        'Ожидаемо, но партия вышла отличная!',
        'В следующий раз хотя бы посчитаю ходы.',
      ]),
    }),
  }),

  Object.freeze({
    id: 'classic',
    name: 'Классик',
    rating: 1100,
    role: 'Строгая школа',
    description: 'Ценит контроль центра и чистые размены. Карты применяет лишь в крайнем случае.',
    icon: 'Landmark',
    accent: '#f59e0b',
    deck: Object.freeze(['peter_first', 'interrogation', 'napoleon_debut', 'great_wall']),
    abilityChance: 0.05,
    delayRange: Object.freeze({ min: 750, max: 1100 }),
    style: BOT_STYLES.CLASSIC,
    phrases: Object.freeze({
      start: Object.freeze([
        'Надеюсь на приличную классическую партию.',
        'Контроль центра и темп. Пожалуйста, без цирка.',
        'Дебютная теория — вот истинная сила.',
      ]),
      useAbility: Object.freeze([
        'Вы сами вынудили меня прибегнуть к этим фокусам.',
        'Исключительно для спасения позиции.',
        'Старая школа просит прощения за этот приём.',
      ]),
      capture: Object.freeze([
        'Чистый позиционный размен.',
        'Материал есть материал.',
        'Закономерное наказание за неточность в центре.',
      ]),
      playerAbility: Object.freeze([
        'В моё время за такое снимали с турнира.',
        'Какое вопиющее неуважение к теории!',
        'Мемные карты не заменят классическую школу.',
      ]),
      win: Object.freeze([
        'Классика снова торжествует над хаосом.',
        'Теория победила. Благодарю за партию.',
      ]),
      lose: Object.freeze([
        'Против таких фокусов учебники бессильны.',
        'Признаю поражение, но позиция у вас спорная.',
      ]),
    }),
  }),

  Object.freeze({
    id: 'tactician',
    name: 'Тактик',
    rating: 1500,
    role: 'Расчёт и темп',
    description: 'Оценивает позицию на ход вперёд, бережёт фигуры и бьёт картами точно в цель.',
    icon: 'Brain',
    accent: '#26c2a3',
    deck: Object.freeze(['peter_first', 'interrogation', 'great_wall', 'gagarin_cannon']),
    abilityChance: 0.45,
    delayRange: Object.freeze({ min: 750, max: 1100 }),
    style: BOT_STYLES.TACTICIAN,
    phrases: Object.freeze({
      start: Object.freeze([
        'Посмотрим, сколько ходов выдержит ваша позиция.',
        'Расчёт активирован. Ваш ход.',
        'Каждая неточность будет использована.',
      ]),
      useAbility: Object.freeze([
        'Оптимальное окно для активации карты.',
        'Перевес по оценке подтверждает этот удар.',
        'Точный тактический ресурс точно по графику.',
      ]),
      capture: Object.freeze([
        'Фигура осталась без защиты. Забираю.',
        'Материальный баланс смещается в мою пользу.',
        'Чистая тактика, ничего лишнего.',
      ]),
      playerAbility: Object.freeze([
        'Неплохой трюк. Пересчитываю варианты.',
        'Интересный ресурс, но ответ уже найден.',
        'Эффектно, однако позиция держится.',
      ]),
      win: Object.freeze([
        'Чистый расчёт. Партия завершена.',
        'Перевес реализован без лишних вопросов.',
      ]),
      lose: Object.freeze([
        'Достойно. Вы нашли ход, который я недооценил.',
        'Сильная партия — готов к реваншу.',
      ]),
    }),
  }),

  Object.freeze({
    id: 'chaos',
    name: 'Агент Хаоса',
    rating: 1300,
    role: 'Разрушитель',
    description: 'Обожает ломать правила: копит на самые разрушительные ульты и бьёт без промедления.',
    icon: 'Flame',
    accent: '#ef4444',
    deck: Object.freeze(['gagarin_cannon', 'meteor', 'snakeGambit', 'queen_formation']),
    abilityChance: 0.85,
    delayRange: Object.freeze({ min: 500, max: 750 }),
    style: BOT_STYLES.CHAOS,
    phrases: Object.freeze({
      start: Object.freeze([
        'Правила придуманы, чтобы их взрывать!',
        'Готовьте каску — скоро полетят метеориты.',
        'Скучные шахматы отменяются. Начинаем шоу!',
      ]),
      useAbility: Object.freeze([
        'Вот это я называю нормальным ходом!',
        'Поехали! Ловите сюрприз!',
        'Энергия создана, чтобы сжигать её дотла!',
      ]),
      capture: Object.freeze([
        'Минус фигура, плюс топливо на хаос!',
        'Спасибо за заряд энергии!',
        'Ещё немного — и доска запылает.',
      ]),
      playerAbility: Object.freeze([
        'О, уважаю! Вот это наш стиль!',
        'Хаос на хаос — теперь пошла настоящая игра!',
        'Шикарно! Но мой ответ будет громче.',
      ]),
      win: Object.freeze([
        'Абсолютный триумф анархии!',
        'Порядок повержен. Да здравствует хаос!',
      ]),
      lose: Object.freeze([
        'Зато какой фейерверк мы устроили!',
        'Меня остановили, но доска этого не забудет!',
      ]),
    }),
  }),
]);

export function getBotProfileById(botId) {
  return (
    BOT_PROFILES.find((bot) => bot.id === botId) ??
    BOT_PROFILES.find((bot) => bot.id === DEFAULT_BOT_ID) ??
    BOT_PROFILES[0]
  );
}

export function pickBotPhrase(botProfile, eventKey, rng = Math.random) {
  const list = botProfile?.phrases?.[eventKey];
  if (!Array.isArray(list) || list.length === 0) {
    return null;
  }
  const idx = Math.min(list.length - 1, Math.max(0, Math.floor(rng() * list.length)));
  return list[idx];
}
