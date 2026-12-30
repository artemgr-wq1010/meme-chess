import { Bot, Brain, Flame, Landmark, Sprout } from 'lucide-react';
import { BOT_PROFILES, DEFAULT_BOT_ID, getBotProfileById } from '../engine/index.js';

const STORAGE_KEY = 'meme_chess_selected_bot';

const BOT_ICON_MAP = {
  Sprout,
  Landmark,
  Brain,
  Flame,
  Bot,
};

export function getBotIcon(iconName) {
  return BOT_ICON_MAP[iconName] ?? Bot;
}

export function getSavedBotId() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_BOT_ID;
    }
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && BOT_PROFILES.some((bot) => bot.id === stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return DEFAULT_BOT_ID;
}

export function saveBotId(botId) {
  const validId = getBotProfileById(botId).id;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, validId);
    }
  } catch {
    // Ignore storage access restrictions
  }
  return validId;
}
