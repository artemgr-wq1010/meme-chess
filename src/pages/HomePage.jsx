import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Download,
  Globe,
  Layers,
  Radio,
  Rocket,
  Shield,
  Users,
} from 'lucide-react';
import {
  ABILITIES,
  ABILITY_CATEGORIES,
  COLORS,
  FILES,
  OPPONENT_MODES,
  PIECE_TYPES,
  RANKS,
} from '../engine/index.js';
import {
  loadActiveOnlineGame,
  verifyActiveOnlineGame,
} from '../lib/onlineGame.js';
import { applyPendingOta } from '../lib/otaUpdater.js';
import { isOnlineConfigured } from '../lib/supabase.js';
import { useBoardTheme } from '../utils/boardThemes.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import { getTimeControlById } from '../utils/timeControls.js';
import { useOtaState } from '../utils/useOtaState.js';
import { usePlayerProfile } from '../utils/usePlayerProfile.js';
import { useSettings } from '../utils/useSettings.js';
import { Button, ChessPieceIcon } from '../components/index.js';

// Stylized mid-game meme position: Gagarin Knight just landed on f7 ("!!"),
// White's Great Wall rooks guard c4 & e4, and a Meteor crater scars b6.
const DEMO_PIECES = new Map([
  ['0-0', { type: PIECE_TYPES.ROOK, color: COLORS.BLACK }],
  ['0-3', { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK }],
  ['0-4', { type: PIECE_TYPES.KING, color: COLORS.BLACK }],
  ['0-5', { type: PIECE_TYPES.BISHOP, color: COLORS.BLACK }],
  ['0-7', { type: PIECE_TYPES.ROOK, color: COLORS.BLACK }],
  ['1-0', { type: PIECE_TYPES.PAWN, color: COLORS.BLACK }],
  ['1-2', { type: PIECE_TYPES.PAWN, color: COLORS.BLACK }],
  ['1-5', { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, highlight: 'brilliant' }],
  ['1-6', { type: PIECE_TYPES.PAWN, color: COLORS.BLACK }],
  ['1-7', { type: PIECE_TYPES.PAWN, color: COLORS.BLACK }],
  ['2-2', { type: PIECE_TYPES.KNIGHT, color: COLORS.BLACK }],
  ['3-3', { type: PIECE_TYPES.PAWN, color: COLORS.BLACK }],
  ['4-2', { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, isWall: true }],
  ['4-4', { type: PIECE_TYPES.ROOK, color: COLORS.WHITE, isWall: true }],
  ['5-5', { type: PIECE_TYPES.BISHOP, color: COLORS.WHITE }],
  ['6-0', { type: PIECE_TYPES.PAWN, color: COLORS.WHITE }],
  ['6-1', { type: PIECE_TYPES.PAWN, color: COLORS.WHITE }],
  ['6-5', { type: PIECE_TYPES.PAWN, color: COLORS.WHITE }],
  ['6-6', { type: PIECE_TYPES.PAWN, color: COLORS.WHITE }],
  ['6-7', { type: PIECE_TYPES.PAWN, color: COLORS.WHITE }],
  ['7-3', { type: PIECE_TYPES.QUEEN, color: COLORS.WHITE }],
  ['7-6', { type: PIECE_TYPES.KING, color: COLORS.WHITE }],
]);

const DEMO_SQUARES = Array.from({ length: 64 }, (_, index) => ({
  row: Math.floor(index / 8),
  col: index % 8,
}));

function HeroDemoBoard({ boardTheme, showCoordinates = true }) {
  const attackTheme = getCategoryTheme(ABILITY_CATEGORIES.ATTACK);
  const defenseTheme = getCategoryTheme(ABILITY_CATEGORIES.DEFENSE);

  return (
    <div className="relative mx-auto w-full max-w-[540px] px-0 sm:px-4 lg:mx-0 lg:max-w-[min(calc(100dvh-150px),580px)]">
      {/* Main stylized board */}
      <div className="relative aspect-square w-full overflow-hidden rounded-lg shadow-2xl shadow-black/55 ring-1 ring-[var(--border-main)] select-none">
        <div
          aria-label="Демонстрационная партия Мемных шахмат"
          className="grid h-full w-full grid-cols-8 grid-rows-8"
        >
          {DEMO_SQUARES.map(({ row, col }) => {
            const key = `${row}-${col}`;
            const isLight = (row + col) % 2 === 0;
            const piece = DEMO_PIECES.get(key) ?? null;
            const isFromSquare = row === 7 && col === 1; // b1 launch origin
            const isLandingSquare = row === 1 && col === 5; // f7 Gagarin landing
            const isCrater = row === 2 && col === 1; // b6 crater

            const baseColor = isLight ? boardTheme.light : boardTheme.dark;
            const coordColor = isLight ? boardTheme.dark : boardTheme.light;

            return (
              <div
                key={key}
                style={{ backgroundColor: baseColor }}
                className="relative flex items-center justify-center"
              >
                {/* Muted warm last-move highlight */}
                {(isFromSquare || isLandingSquare) && (
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: isLight
                        ? boardTheme.lastMoveLight
                        : boardTheme.lastMoveDark,
                    }}
                    className="pointer-events-none absolute inset-0 z-[1]"
                  />
                )}

                {/* Crater visual scar */}
                {isCrater && (
                  <svg
                    viewBox="0 0 64 64"
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-[2] h-full w-full opacity-80"
                  >
                    <circle cx="32" cy="32" r="21" fill="#09090b" fillOpacity="0.58" />
                    <circle
                      cx="32"
                      cy="32"
                      r="19"
                      stroke="#1f2937"
                      strokeWidth="2"
                      strokeDasharray="5 3"
                    />
                    <circle cx="32" cy="32" r="10" stroke="#374151" strokeWidth="1.4" />
                  </svg>
                )}

                {/* Coordinates inside edge squares */}
                {showCoordinates && col === 0 && (
                  <span
                    aria-hidden="true"
                    style={{ color: coordColor }}
                    className="pointer-events-none absolute top-[3px] left-[4px] z-[3] text-[10px] font-bold leading-none"
                  >
                    {RANKS[row]}
                  </span>
                )}
                {showCoordinates && row === 7 && (
                  <span
                    aria-hidden="true"
                    style={{ color: coordColor }}
                    className="pointer-events-none absolute right-[4px] bottom-[3px] z-[3] text-[10px] font-bold leading-none"
                  >
                    {FILES[col]}
                  </span>
                )}

                {/* Piece */}
                {piece && (
                  <div
                    className={[
                      'relative z-[4] flex h-full w-full items-center justify-center p-[2.5%]',
                      piece.isWall ? 'bg-[#09090b]/40' : '',
                    ].join(' ')}
                  >
                    {piece.isWall && (
                      <>
                        <span className="pointer-events-none absolute inset-[4%] rounded-sm border-2 border-white/95" />
                        <span className="pointer-events-none absolute bottom-0.5 left-0.5 z-[5] flex h-4 w-4 items-center justify-center rounded-sm border border-white/80 bg-[#09090b]/95 text-[#f4f4f5]">
                          <Shield className="h-2.5 w-2.5 fill-current" />
                        </span>
                      </>
                    )}
                    <ChessPieceIcon
                      type={piece.type}
                      color={piece.color}
                      className="relative z-[3] h-full w-full"
                    />
                  </div>
                )}

                {/* Classic evaluation "!!" badge on f7 knight */}
                {isLandingSquare && (
                  <span
                    aria-hidden="true"
                    className="font-display pointer-events-none absolute top-0.5 right-0.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#09090b] bg-[#26c2a3] text-[10px] font-extrabold leading-none text-[#071b17] shadow-md sm:h-6 sm:w-6 sm:text-[11px]"
                  >
                    !!
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Warm mini-card 1: Пушка Гагарина */}
      <div
        aria-hidden="true"
        style={{ backgroundImage: attackTheme.tint }}
        className="pointer-events-none absolute -top-3 right-0 z-20 hidden w-[200px] overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)]/95 p-3 shadow-xl shadow-black/45 backdrop-blur-xs sm:block"
      >
        <span
          style={{ backgroundColor: attackTheme.accent }}
          className="absolute inset-x-0 top-0 h-[3px]"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 shrink-0 text-[var(--text-main)]" strokeWidth={2} />
            <div>
              <span className="flex items-center gap-1 font-mono text-[9px] text-[var(--text-secondary)]">
                <span
                  style={{ backgroundColor: attackTheme.accent }}
                  className="h-1.5 w-1.5 rounded-full"
                />
                {attackTheme.label}
              </span>
              <span className="font-display block text-xs font-bold text-[var(--text-main)]">
                Пушка Гагарина
              </span>
            </div>
          </div>
          <span className="font-display rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
            6
          </span>
        </div>
      </div>

      {/* Warm mini-card 2: Китайская стена */}
      <div
        aria-hidden="true"
        style={{ backgroundImage: defenseTheme.tint }}
        className="pointer-events-none absolute -bottom-3 left-0 z-20 hidden w-[200px] overflow-hidden rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)]/95 p-3 shadow-xl shadow-black/45 backdrop-blur-xs sm:block"
      >
        <span
          style={{ backgroundColor: defenseTheme.accent }}
          className="absolute inset-x-0 top-0 h-[3px]"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 shrink-0 text-[var(--text-main)]" strokeWidth={2} />
            <div>
              <span className="flex items-center gap-1 font-mono text-[9px] text-[var(--text-secondary)]">
                <span
                  style={{ backgroundColor: defenseTheme.accent }}
                  className="h-1.5 w-1.5 rounded-full"
                />
                {defenseTheme.label}
              </span>
              <span className="font-display block text-xs font-bold text-[var(--text-main)]">
                Китайская стена
              </span>
            </div>
          </div>
          <span className="font-display rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
            4
          </span>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { theme: boardTheme } = useBoardTheme();
  const { settings } = useSettings();
  const { profile } = usePlayerProfile();
  const ota = useOtaState();
  const [activeOnlineGame, setActiveOnlineGame] = useState(() =>
    isOnlineConfigured ? loadActiveOnlineGame() : null
  );

  useEffect(() => {
    if (!isOnlineConfigured) return undefined;
    let mounted = true;
    verifyActiveOnlineGame(profile.id).then((verified) => {
      if (mounted) {
        setActiveOnlineGame(verified);
      }
    });
    return () => {
      mounted = false;
    };
  }, [profile.id]);

  return (
    <div className="flex flex-1 flex-col justify-center py-2 sm:py-4">
      {ota.isNative && ota.status === 'ready_to_restart' && (
        <div
          role="status"
          className="mb-4 flex flex-col justify-between gap-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-2.5 sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Download className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <p className="truncate text-xs font-semibold text-[var(--text-main)] sm:text-sm">
              Обновление {ota.availableVersion} готово
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => applyPendingOta(ota.pendingBundleId)}
            className="shrink-0"
          >
            Перезапустить
          </Button>
        </div>
      )}

      {activeOnlineGame && (
        <div
          role="region"
          aria-label="Активная онлайн-партия"
          className="mb-6 flex flex-col justify-between gap-3 rounded-lg border border-[var(--accent)] bg-[var(--bg-card)] px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]">
              <Radio className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[var(--text-main)]">
                У вас есть активная партия
              </p>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {activeOnlineGame.opponentName
                  ? `Против ${activeOnlineGame.opponentName}`
                  : 'Онлайн-матч'}
                {activeOnlineGame.timeControl
                  ? ` · ${getTimeControlById(activeOnlineGame.timeControl).label}`
                  : ''}
              </p>
            </div>
          </div>

          <Button
            to={`/play?game=${encodeURIComponent(activeOnlineGame.gameId)}`}
            variant="primary"
            size="sm"
            className="shrink-0"
          >
            Вернуться
          </Button>
        </div>
      )}

      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)] lg:gap-12 xl:gap-16">
        {/* Left: Large live stylized demo board */}
        <HeroDemoBoard
          boardTheme={boardTheme}
          showCoordinates={settings.showCoordinates}
        />

        {/* Right: Clean headline + warm tactile CTAs */}
        <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-6 lg:mx-0">
          <div className="space-y-3.5">
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-[var(--text-main)] sm:text-5xl xl:text-[56px]">
              Мемные
              <br />
              <span className="text-[var(--accent)]">шахматы</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Классическая доска, где энергия открывает «Пушку Гагарина», «Китайскую стену» и «Метеорит». Выиграй позицию — или сломай её одним ходом.
            </p>
          </div>

          {/* Tactile action buttons */}
          <div className="flex w-full flex-col gap-3 sm:max-w-md">
            <Button
              to="/online"
              variant="primary"
              size="lg"
              className="h-13 w-full text-base"
            >
              <Globe className="h-5 w-5" strokeWidth={2.1} />
              <span>Играть онлайн</span>
            </Button>

            <Button
              to="/play"
              state={{ opponentMode: OPPONENT_MODES.BOT, openSetup: false }}
              variant="secondary"
              size="lg"
              className="h-13 w-full text-base"
            >
              <Bot className="h-5 w-5 text-[var(--accent)]" strokeWidth={2.1} />
              <span>Играть против бота</span>
            </Button>

            <Button
              to="/play"
              state={{
                opponentMode: OPPONENT_MODES.PASS_AND_PLAY,
                openSetup: true,
              }}
              variant="secondary"
              size="lg"
              className="h-13 w-full text-base"
            >
              <Users className="h-5 w-5 text-[var(--accent)]" strokeWidth={2} />
              <span>Два игрока и настройка колоды</span>
            </Button>
          </div>

          {/* Secondary link to Card Database */}
          <Link
            to="/cards"
            className="font-display inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
          >
            <Layers className="h-4 w-4 text-[var(--accent)]" />
            <span>Открыть базу карт ({ABILITIES.length})</span>
          </Link>

          {/* Compact metrics strip */}
          <div className="grid w-full max-w-md grid-cols-3 gap-3 border-t border-[var(--border-main)] pt-5">
            <div>
              <span className="font-display block text-2xl font-extrabold text-[var(--text-main)]">
                {ABILITIES.length}
              </span>
              <span className="text-xs text-[var(--text-muted)]">карт в арсенале</span>
            </div>
            <div>
              <span className="font-display block text-2xl font-extrabold text-[var(--text-main)]">
                5
              </span>
              <span className="text-xs text-[var(--text-muted)]">классов тактики</span>
            </div>
            <div>
              <span className="font-display block text-2xl font-extrabold text-[var(--accent)]">
                2
              </span>
              <span className="text-xs text-[var(--text-muted)]">режима энергии</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
