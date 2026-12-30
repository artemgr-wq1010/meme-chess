import { useCallback } from 'react';
import { getSettings, updateSettings } from '../engine/settings.js';
import { useSettings } from './useSettings.js';

export const BOARD_THEMES = Object.freeze([
  Object.freeze({
    id: 'slate',
    name: 'Сланец',
    light: '#d8dee9',
    dark: '#4c566a',
    lastMoveLight: 'rgba(38, 194, 163, 0.42)',
    lastMoveDark: 'rgba(38, 194, 163, 0.48)',
    selected: 'rgba(38, 194, 163, 0.62)',
  }),
  Object.freeze({
    id: 'classic',
    name: 'Классика',
    light: '#eeeed2',
    dark: '#769656',
    lastMoveLight: 'rgba(246, 246, 105, 0.65)',
    lastMoveDark: 'rgba(186, 202, 43, 0.75)',
    selected: 'rgba(246, 246, 105, 0.8)',
  }),
  Object.freeze({
    id: 'walnut',
    name: 'Орех',
    light: '#f0d9b5',
    dark: '#b58863',
    lastMoveLight: 'rgba(245, 208, 96, 0.56)',
    lastMoveDark: 'rgba(218, 165, 58, 0.64)',
    selected: 'rgba(245, 208, 96, 0.78)',
  }),
]);

export const DEFAULT_BOARD_THEME_ID = 'slate';

export function getBoardThemeById(themeId) {
  return (
    BOARD_THEMES.find((theme) => theme.id === themeId) ?? BOARD_THEMES[0]
  );
}

export function getSavedBoardThemeId() {
  return getBoardThemeById(getSettings().boardTheme).id;
}

export function saveBoardThemeId(themeId) {
  const valid = getBoardThemeById(themeId).id;
  updateSettings({ boardTheme: valid });
  return valid;
}

export function useBoardTheme() {
  const { settings } = useSettings();
  const themeId = getBoardThemeById(settings.boardTheme).id;

  const setBoardTheme = useCallback((nextId) => {
    saveBoardThemeId(nextId);
  }, []);

  const cycleBoardTheme = useCallback(() => {
    const currentIndex = BOARD_THEMES.findIndex((theme) => theme.id === themeId);
    const nextTheme = BOARD_THEMES[(currentIndex + 1) % BOARD_THEMES.length];
    saveBoardThemeId(nextTheme.id);
  }, [themeId]);

  return {
    themeId,
    theme: getBoardThemeById(themeId),
    setBoardTheme,
    cycleBoardTheme,
  };
}
