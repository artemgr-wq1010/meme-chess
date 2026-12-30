import { ABILITY_CATEGORIES } from '../engine/index.js';

export const CATEGORY_THEMES = Object.freeze({
  [ABILITY_CATEGORIES.OPENING]: Object.freeze({
    id: ABILITY_CATEGORIES.OPENING,
    label: 'Дебют',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.48)',
    glow: 'rgba(245, 158, 11, 0.34)',
    gradientReady:
      'linear-gradient(180deg, rgba(245, 158, 11, 0.15) 0%, rgba(30, 30, 36, 0) 68%)',
    gradientMuted:
      'linear-gradient(180deg, rgba(245, 158, 11, 0.07) 0%, rgba(23, 23, 29, 0) 58%)',
    iconBg: 'rgba(245, 158, 11, 0.16)',
    badgeBg: '#f59e0b',
    badgeText: '#1a1102',
  }),
  [ABILITY_CATEGORIES.ATTACK]: Object.freeze({
    id: ABILITY_CATEGORIES.ATTACK,
    label: 'Атака',
    accent: '#ef4444',
    accentSoft: 'rgba(239, 68, 68, 0.48)',
    glow: 'rgba(239, 68, 68, 0.34)',
    gradientReady:
      'linear-gradient(180deg, rgba(239, 68, 68, 0.15) 0%, rgba(30, 30, 36, 0) 68%)',
    gradientMuted:
      'linear-gradient(180deg, rgba(239, 68, 68, 0.07) 0%, rgba(23, 23, 29, 0) 58%)',
    iconBg: 'rgba(239, 68, 68, 0.16)',
    badgeBg: '#ef4444',
    badgeText: '#ffffff',
  }),
  [ABILITY_CATEGORIES.DEFENSE]: Object.freeze({
    id: ABILITY_CATEGORIES.DEFENSE,
    label: 'Защита',
    accent: '#3b82f6',
    accentSoft: 'rgba(59, 130, 246, 0.48)',
    glow: 'rgba(59, 130, 246, 0.34)',
    gradientReady:
      'linear-gradient(180deg, rgba(59, 130, 246, 0.15) 0%, rgba(30, 30, 36, 0) 68%)',
    gradientMuted:
      'linear-gradient(180deg, rgba(59, 130, 246, 0.07) 0%, rgba(23, 23, 29, 0) 58%)',
    iconBg: 'rgba(59, 130, 246, 0.16)',
    badgeBg: '#3b82f6',
    badgeText: '#ffffff',
  }),
  [ABILITY_CATEGORIES.TRAP]: Object.freeze({
    id: ABILITY_CATEGORIES.TRAP,
    label: 'Ловушка',
    accent: '#a855f7',
    accentSoft: 'rgba(168, 85, 247, 0.48)',
    glow: 'rgba(168, 85, 247, 0.34)',
    gradientReady:
      'linear-gradient(180deg, rgba(168, 85, 247, 0.15) 0%, rgba(30, 30, 36, 0) 68%)',
    gradientMuted:
      'linear-gradient(180deg, rgba(168, 85, 247, 0.07) 0%, rgba(23, 23, 29, 0) 58%)',
    iconBg: 'rgba(168, 85, 247, 0.16)',
    badgeBg: '#a855f7',
    badgeText: '#ffffff',
  }),
  [ABILITY_CATEGORIES.ULTIMATE]: Object.freeze({
    id: ABILITY_CATEGORIES.ULTIMATE,
    label: 'Ульта',
    accent: '#26c2a3',
    accentSoft: 'rgba(38, 194, 163, 0.48)',
    glow: 'rgba(38, 194, 163, 0.36)',
    gradientReady:
      'linear-gradient(180deg, rgba(38, 194, 163, 0.16) 0%, rgba(30, 30, 36, 0) 68%)',
    gradientMuted:
      'linear-gradient(180deg, rgba(38, 194, 163, 0.07) 0%, rgba(23, 23, 29, 0) 58%)',
    iconBg: 'rgba(38, 194, 163, 0.16)',
    badgeBg: '#26c2a3',
    badgeText: '#071b17',
  }),
});

export function getCategoryTheme(category) {
  return (
    CATEGORY_THEMES[category] ?? CATEGORY_THEMES[ABILITY_CATEGORIES.ULTIMATE]
  );
}
