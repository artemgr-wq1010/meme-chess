import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Layers,
  Rocket,
  Shield,
  Sparkles,
  Users,
  Zap,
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
import { useBoardTheme } from '../utils/boardThemes.js';
import { useSettings } from '../utils/useSettings.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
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
      {/* Subtle ambient halo kept safely clipped inside container bounds on narrow mobile */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-3xl bg-[#26c2a3]/10 blur-2xl sm:-inset-6 sm:blur-3xl"
      />

      {/* Main stylized board */}
      <div className="relative aspect-square w-full overflow-hidden rounded-xl shadow-[0_28px_72px_rgba(0,0,0,0.72)] ring-1 ring-[#353542] select-none">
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
                {/* Launch origin / brilliant landing tint */}
                {(isFromSquare || isLandingSquare) && (
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: isLandingSquare
                        ? 'rgba(38, 194, 163, 0.56)'
                        : 'rgba(38, 194, 163, 0.34)',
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
                      piece.isWall ? 'bg-[#121215]/40' : '',
                    ].join(' ')}
                  >
                    {piece.isWall && (
                      <>
                        <span className="pointer-events-none absolute inset-[4%] rounded-sm border-2 border-white/95" />
                        <span className="pointer-events-none absolute bottom-0.5 left-0.5 z-[5] flex h-4 w-4 items-center justify-center rounded-sm border border-white/80 bg-[#121215]/95 text-[#3b82f6]">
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

                {/* Brilliant "!!" badge on f7 knight */}
                {isLandingSquare && (
                  <span
                    aria-hidden="true"
                    className="font-display pointer-events-none absolute top-0.5 right-0.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#121215] bg-[#26c2a3] text-[10px] font-extrabold leading-none text-[#071b17] shadow-lg sm:h-6 sm:w-6 sm:text-[11px]"
                  >
                    !!
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating translucent mini-card 1: Пушка Гагарина (Attack / Red) */}
      <div
        aria-hidden="true"
        style={{
          backgroundImage: attackTheme.gradientReady,
          borderColor: attackTheme.accentSoft,
          boxShadow: `0 16px 36px -8px rgba(0,0,0,0.7), 0 0 18px -6px ${attackTheme.glow}`,
        }}
        className="pointer-events-none absolute -top-3 right-0 z-20 hidden w-[205px] overflow-hidden rounded-xl border bg-[#1e1e26]/90 p-3 pt-3.5 backdrop-blur-md sm:block"
      >
        <span
          style={{ backgroundColor: attackTheme.accent }}
          className="absolute inset-x-0 top-0 h-[3px]"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              style={{
                backgroundColor: attackTheme.iconBg,
                color: attackTheme.accent,
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg"
            >
              <Rocket className="h-3.5 w-3.5" />
            </span>
            <div>
              <span
                style={{ color: attackTheme.accent }}
                className="block font-mono text-[9px] font-bold tracking-wider uppercase"
              >
                {attackTheme.label}
              </span>
              <span className="font-display block text-xs font-extrabold text-white">
                Пушка Гагарина
              </span>
            </div>
          </div>
          <span
            style={{
              backgroundColor: attackTheme.badgeBg,
              color: attackTheme.badgeText,
            }}
            className="font-display inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-extrabold"
          >
            <Zap className="h-2.5 w-2.5" />6
          </span>
        </div>
      </div>

      {/* Floating translucent mini-card 2: Китайская стена (Defense / Blue) */}
      <div
        aria-hidden="true"
        style={{
          backgroundImage: defenseTheme.gradientReady,
          borderColor: defenseTheme.accentSoft,
          boxShadow: `0 16px 36px -8px rgba(0,0,0,0.7), 0 0 18px -6px ${defenseTheme.glow}`,
        }}
        className="pointer-events-none absolute -bottom-3 left-0 z-20 hidden w-[205px] overflow-hidden rounded-xl border bg-[#1e1e26]/90 p-3 pt-3.5 backdrop-blur-md sm:block"
      >
        <span
          style={{ backgroundColor: defenseTheme.accent }}
          className="absolute inset-x-0 top-0 h-[3px]"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              style={{
                backgroundColor: defenseTheme.iconBg,
                color: defenseTheme.accent,
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg"
            >
              <Shield className="h-3.5 w-3.5" />
            </span>
            <div>
              <span
                style={{ color: defenseTheme.accent }}
                className="block font-mono text-[9px] font-bold tracking-wider uppercase"
              >
                {defenseTheme.label}
              </span>
              <span className="font-display block text-xs font-extrabold text-white">
                Китайская стена
              </span>
            </div>
          </div>
          <span
            style={{
              backgroundColor: defenseTheme.badgeBg,
              color: defenseTheme.badgeText,
            }}
            className="font-display inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-extrabold"
          >
            <Zap className="h-2.5 w-2.5" />4
          </span>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { theme: boardTheme } = useBoardTheme();
  const { settings } = useSettings();

  return (
    <div className="flex flex-1 flex-col justify-center py-2 sm:py-4">
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)] lg:gap-12 xl:gap-16">
        {/* Left: Large live stylized demo board */}
        <HeroDemoBoard
          boardTheme={boardTheme}
          showCoordinates={settings.showCoordinates}
        />

        {/* Right: Esports headline + tactile CTAs */}
        <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-6 lg:mx-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#26c2a3]/35 bg-[#26c2a3]/10 px-3.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#26c2a3] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            8×8 · Тактическая арена
          </span>

          <div className="space-y-3.5">
            <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl xl:text-[58px]">
              Мемные
              <br />
              <span className="text-[#26c2a3]">шахматы</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[#a8afbd] sm:text-lg">
              Классическая доска, где энергия открывает «Пушку Гагарина», «Китайскую стену» и «Метеорит». Выиграй позицию — или сломай её одним ходом.
            </p>
          </div>

          {/* 2 large tactile 3D buttons (full width on mobile) */}
          <div className="flex w-full flex-col gap-3 sm:max-w-md">
            <Button
              to="/play"
              state={{ opponentMode: OPPONENT_MODES.BOT, openSetup: false }}
              variant="primary"
              size="lg"
              className="h-14 w-full justify-between px-6 text-base"
            >
              <span className="flex items-center gap-3">
                <Bot className="h-5 w-5" strokeWidth={2.2} />
                <span>Играть против бота</span>
              </span>
              <ArrowRight className="h-5 w-5" />
            </Button>

            <Button
              to="/play"
              state={{
                opponentMode: OPPONENT_MODES.PASS_AND_PLAY,
                openSetup: true,
              }}
              variant="secondary"
              size="lg"
              className="h-14 w-full justify-between px-6 text-base"
            >
              <span className="flex items-center gap-3">
                <Users className="h-5 w-5 text-[#26c2a3]" strokeWidth={2.2} />
                <span>Два игрока / Колода</span>
              </span>
              <ArrowRight className="h-5 w-5 text-[#9ca3af]" />
            </Button>
          </div>

          {/* Secondary link to Card Database */}
          <Link
            to="/cards"
            className="group font-display inline-flex items-center gap-2 text-sm font-bold text-[#9ca3af] transition-colors hover:text-[#26c2a3]"
          >
            <Layers className="h-4 w-4 text-[#26c2a3]" />
            <span>Открыть базу карт ({ABILITIES.length})</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>

          {/* Compact esports metrics strip */}
          <div className="grid w-full max-w-md grid-cols-3 gap-3 border-t border-[#2c2c35] pt-5">
            <div>
              <span className="font-display block text-2xl font-extrabold text-white">
                {ABILITIES.length}
              </span>
              <span className="text-xs text-[#8b92a1]">карт в арсенале</span>
            </div>
            <div>
              <span className="font-display block text-2xl font-extrabold text-white">
                5
              </span>
              <span className="text-xs text-[#8b92a1]">классов тактики</span>
            </div>
            <div>
              <span className="font-display block text-2xl font-extrabold text-[#26c2a3]">
                2
              </span>
              <span className="text-xs text-[#8b92a1]">режима энергии</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
