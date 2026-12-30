import { useCallback } from 'react';
import { getSettings, updateSettings } from '../engine/settings.js';
import { useSettings } from './useSettings.js';

export const BOARD_THEMES = Object.freeze([
  Object.freeze({
    id: 'slate',
    name: 'Сланец',
    light: '#d8dee9',
    dark: '#4c566a',
    lastMoveLight: 'rgba(245, 208, 70, 0.35)',
    lastMoveDark: 'rgba(245, 208, 70, 0.4)',
    selected: 'rgba(245, 208, 70, 0.52)',
  }),
  Object.freeze({
    id: 'classic',
    name: 'Классика',
    light: '#eeeed2',
    dark: '#769656',
    lastMoveLight: 'rgba(245, 208, 70, 0.35)',
    lastMoveDark: 'rgba(245, 208, 70, 0.42)',
    selected: 'rgba(245, 208, 70, 0.54)',
  }),
  Object.freeze({
    id: 'walnut',
    name: 'Орех',
    light: '#f0d9b5',
    dark: '#b58863',
    lastMoveLight: 'rgba(245, 208, 70, 0.35)',
    lastMoveDark: 'rgba(245, 208, 70, 0.42)',
    selected: 'rgba(245, 208, 70, 0.54)',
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
