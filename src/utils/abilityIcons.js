import {
  Castle,
  Compass,
  Crosshair,
  Crown,
  EyeOff,
  Flag,
  Flame,
  Lock,
  RefreshCw,
  Rocket,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Waypoints,
  Wind,
  Zap,
} from 'lucide-react';
import { ABILITY_CATEGORIES } from '../engine/index.js';

const ABILITY_ICON_MAP = {
  great_wall: Shield,
  rook_bastion: ShieldCheck,
  gagarin_cannon: Rocket,
  meteor: Flame,
  napoleon_debut: Flag,
  peter_first: EyeOff,
  knight_roundup: Compass,
  giant_fan: Wind,
  genghis_horde: Zap,
  captivity: Lock,
  interrogation: Search,
  berlin_defense: Castle,
  queen_formation: Crown,
  coup: RefreshCw,
  snakeGambit: Waypoints,
};

const CATEGORY_ICON_MAP = {
  [ABILITY_CATEGORIES.OPENING]: Compass,
  [ABILITY_CATEGORIES.ATTACK]: Swords,
  [ABILITY_CATEGORIES.DEFENSE]: Shield,
  [ABILITY_CATEGORIES.TRAP]: Crosshair,
  [ABILITY_CATEGORIES.ULTIMATE]: Sparkles,
};

export function getAbilityIcon(ability) {
  if (!ability) {
    return Sparkles;
  }
  return (
    ABILITY_ICON_MAP[ability.id] ??
    CATEGORY_ICON_MAP[ability.category] ??
    Sparkles
  );
}
