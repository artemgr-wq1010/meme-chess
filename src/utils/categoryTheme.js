import { ABILITY_CATEGORIES } from '../engine/index.js';

// Warm category accents: 3px top bar + very subtle 6-8% top tint (zero neon glow)
export const CATEGORY_THEMES = Object.freeze({
  [ABILITY_CATEGORIES.OPENING]: Object.freeze({
    id: ABILITY_CATEGORIES.OPENING,
    label: 'Дебют',
    accent: '#e09f24',
    tint: 'linear-gradient(180deg, rgba(224, 159, 36, 0.08) 0%, rgba(56, 53, 49, 0) 55%)',
  }),
  [ABILITY_CATEGORIES.ATTACK]: Object.freeze({
    id: ABILITY_CATEGORIES.ATTACK,
    label: 'Атака',
    accent: '#d9534f',
    tint: 'linear-gradient(180deg, rgba(217, 83, 79, 0.08) 0%, rgba(56, 53, 49, 0) 55%)',
  }),
  [ABILITY_CATEGORIES.DEFENSE]: Object.freeze({
    id: ABILITY_CATEGORIES.DEFENSE,
    label: 'Защита',
    accent: '#4a90d9',
    tint: 'linear-gradient(180deg, rgba(74, 144, 217, 0.08) 0%, rgba(56, 53, 49, 0) 55%)',
  }),
  [ABILITY_CATEGORIES.TRAP]: Object.freeze({
    id: ABILITY_CATEGORIES.TRAP,
    label: 'Ловушка',
    accent: '#9b6fd4',
    tint: 'linear-gradient(180deg, rgba(155, 111, 212, 0.08) 0%, rgba(56, 53, 49, 0) 55%)',
  }),
  [ABILITY_CATEGORIES.ULTIMATE]: Object.freeze({
    id: ABILITY_CATEGORIES.ULTIMATE,
    label: 'Ульта',
    accent: '#d4b46a',
    tint: 'linear-gradient(180deg, rgba(212, 180, 106, 0.08) 0%, rgba(56, 53, 49, 0) 55%)',
  }),
});

export function getCategoryTheme(category) {
  return (
    CATEGORY_THEMES[category] ?? CATEGORY_THEMES[ABILITY_CATEGORIES.ULTIMATE]
  );
}
