import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Database,
  Download,
  Gamepad2,
  Palette,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../config/version.js';
import { applyPendingOta, checkForOtaUpdate } from '../lib/otaUpdater.js';
import { useOtaState } from '../utils/useOtaState.js';
import {
  COLORS,
  PIECE_SETS,
  PIECE_TYPES,
  PUZZLES,
  UI_ACCENTS,
  UI_THEMES,
  playAbilitySound,
  playMoveSound,
} from '../engine/index.js';
import { BOARD_THEMES, useBoardTheme } from '../utils/boardThemes.js';
import {
  loadPuzzleProgress,
  resetPuzzleProgress,
  subscribePuzzleProgress,
} from '../utils/puzzleProgress.js';
import { useSettings } from '../utils/useSettings.js';
import { Button, ChessPieceIcon, ProfileEditor } from '../components/index.js';

const SWATCH_2X2 = [
  { id: '0-0', isLight: true },
  { id: '0-1', isLight: false },
  { id: '1-0', isLight: false },
  { id: '1-1', isLight: true },
];

const PIECE_PREVIEW_TRIO = [
  { type: PIECE_TYPES.KNIGHT, color: COLORS.WHITE, isLight: true },
  { type: PIECE_TYPES.QUEEN, color: COLORS.BLACK, isLight: false },
  { type: PIECE_TYPES.KING, color: COLORS.WHITE, isLight: true },
];

function SettingsSection({ icon: Icon, title, children }) {
  return (
    <section className="flex flex-col gap-5 py-7 first:pt-2 last:pb-4">
      <div className="flex items-center gap-2.5">
        <Icon className="h-4.5 w-4.5 shrink-0 text-[var(--text-secondary)]" strokeWidth={2} />
        <h2 className="font-display text-base font-bold tracking-tight text-[var(--text-main)]">
          {title}
        </h2>
      </div>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <div className="min-w-0">
        <span
          className={[
            'font-display block text-sm font-semibold',
            disabled ? 'text-[var(--text-muted)]' : 'text-[var(--text-main)]',
          ].join(' ')}
        >
          {label}
        </span>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45',
          checked
            ? 'ui-accent-glow-sm border-[var(--accent)] bg-[var(--accent)]'
            : 'border-[var(--border-strong)] bg-[var(--bg-input)]',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={[
            'h-4.5 w-4.5 rounded-full transition-transform duration-150',
            checked
              ? 'translate-x-5 bg-[var(--accent-text)]'
              : 'translate-x-0 bg-[var(--text-secondary)]',
          ].join(' ')}
        />
      </button>
    </div>
  );
}

function VolumeSliderRow({
  id,
  label,
  description,
  value,
  disabled,
  onChange,
  onTest,
}) {
  const fillBg = `linear-gradient(to right, var(--accent) 0%, var(--accent) ${value}%, var(--border-main) ${value}%, var(--border-main) 100%)`;

  return (
    <div className="flex flex-col gap-2.5 py-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <label
            htmlFor={id}
            className="font-display block text-sm font-semibold text-[var(--text-main)]"
          >
            {label}
          </label>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="font-mono min-w-[38px] text-right text-xs font-semibold tabular-nums text-[var(--text-main)]">
            {value}%
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={onTest}
            title={disabled ? 'Включите звук для проверки' : `Проверить: ${label}`}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-3 w-3 fill-current text-[var(--accent)]" />
            <span>Проверить</span>
          </button>
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ background: fillBg }}
        className="settings-slider w-full"
      />
    </div>
  );
}

export function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const { themeId, theme: activeBoardTheme, setBoardTheme } = useBoardTheme();
  const ota = useOtaState();

  const [puzzleProgress, setPuzzleProgress] = useState(() =>
    loadPuzzleProgress()
  );
  const [confirmResetSettings, setConfirmResetSettings] = useState(false);
  const [confirmResetPuzzles, setConfirmResetPuzzles] = useState(false);
  const [statusNotice, setStatusNotice] = useState(null);

  const confirmTimersRef = useRef({
    settings: null,
    puzzles: null,
    notice: null,
  });

  useEffect(() => {
    const unsub = subscribePuzzleProgress((next) => {
      setPuzzleProgress(next);
    });
    return () => {
      unsub();
      if (confirmTimersRef.current.settings) {
        window.clearTimeout(confirmTimersRef.current.settings);
      }
      if (confirmTimersRef.current.puzzles) {
        window.clearTimeout(confirmTimersRef.current.puzzles);
      }
      if (confirmTimersRef.current.notice) {
        window.clearTimeout(confirmTimersRef.current.notice);
      }
    };
  }, []);

  const solvedPuzzlesCount = useMemo(
    () => PUZZLES.filter((p) => puzzleProgress[p.id]?.solved).length,
    [puzzleProgress]
  );

  function showNotice(text) {
    setStatusNotice(text);
    if (confirmTimersRef.current.notice) {
      window.clearTimeout(confirmTimersRef.current.notice);
    }
    confirmTimersRef.current.notice = window.setTimeout(() => {
      setStatusNotice(null);
    }, 3000);
  }

  function handleResetSettingsClick() {
    if (!confirmResetSettings) {
      setConfirmResetSettings(true);
      setConfirmResetPuzzles(false);
      if (confirmTimersRef.current.settings) {
        window.clearTimeout(confirmTimersRef.current.settings);
      }
      confirmTimersRef.current.settings = window.setTimeout(() => {
        setConfirmResetSettings(false);
      }, 4500);
      return;
    }

    if (confirmTimersRef.current.settings) {
      window.clearTimeout(confirmTimersRef.current.settings);
    }
    setConfirmResetSettings(false);
    resetSettings();
    showNotice('Настройки сброшены по умолчанию');
  }

  function handleResetPuzzlesClick() {
    if (!confirmResetPuzzles) {
      setConfirmResetPuzzles(true);
      setConfirmResetSettings(false);
      if (confirmTimersRef.current.puzzles) {
        window.clearTimeout(confirmTimersRef.current.puzzles);
      }
      confirmTimersRef.current.puzzles = window.setTimeout(() => {
        setConfirmResetPuzzles(false);
      }, 4500);
      return;
    }

    if (confirmTimersRef.current.puzzles) {
      window.clearTimeout(confirmTimersRef.current.puzzles);
    }
    setConfirmResetPuzzles(false);
    setPuzzleProgress(resetPuzzleProgress());
    showNotice('Прогресс задач очищен');
  }

  function handleToggleMasterSound(nextEnabled) {
    updateSettings({ soundEnabled: nextEnabled });
    if (nextEnabled) {
      playMoveSound();
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col py-2">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-main)] pb-5 sm:flex-row sm:items-center">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-3xl">
          Настройки
        </h1>

        <Button
          to="/play"
          variant="primary"
          size="md"
          className="w-full sm:w-auto"
        >
          <Swords className="h-4 w-4" />
          К партии
        </Button>
      </div>

      {/* Single flat layer of sections separated by thin dividers */}
      <div className="flex flex-col divide-y divide-[var(--border-main)]">
        {/* 0. Online Player Profile */}
        <SettingsSection icon={User} title="Профиль игрока">
          <ProfileEditor
            title="Ваш профиль для онлайн-игры"
            subtitle="Ник (2–16 символов) и цвет аватара отображаются соперникам и в таблице рейтинга."
            submitLabel="Сохранить профиль"
            showStats
          />
        </SettingsSection>

        {/* 1. Appearance */}
        <SettingsSection icon={Palette} title="Внешний вид">
          {/* UI Background Theme (5 options) */}
          <div>
            <span className="mb-2.5 block text-xs font-medium text-[var(--text-secondary)]">
              Тема интерфейса (фон)
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {UI_THEMES.map((option) => {
                const isSelected = option.id === settings.uiTheme;

                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateSettings({ uiTheme: option.id })}
                    className={[
                      'flex cursor-pointer flex-col gap-2 rounded-lg border p-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                      isSelected
                        ? 'ui-accent-glow-sm border-[var(--accent)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                    ].join(' ')}
                  >
                    {/* Mini 3-part layout swatch: sidebar + main + card */}
                    <div
                      style={{ backgroundColor: option.main }}
                      className="flex h-10 w-full overflow-hidden rounded border border-black/15"
                    >
                      <span
                        style={{ backgroundColor: option.sidebar }}
                        className="h-full w-3.5 shrink-0 border-r border-black/15"
                      />
                      <div className="flex flex-1 items-center justify-center p-1.5">
                        <span
                          style={{ backgroundColor: option.card }}
                          className="h-full w-full rounded-[3px] border border-black/15"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display truncate text-xs font-bold text-[var(--text-main)]">
                        {option.name}
                      </span>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                          strokeWidth={2.6}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* UI Accent Color (7 swatches) */}
          <div>
            <span className="mb-2.5 block text-xs font-medium text-[var(--text-secondary)]">
              Акцентный цвет
            </span>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {UI_ACCENTS.map((accentOption) => {
                const isSelected = accentOption.id === settings.uiAccent;
                const swatchColor =
                  accentOption.id === 'mono' && settings.uiTheme === 'light'
                    ? accentOption.swatchLight
                    : accentOption.swatch;

                return (
                  <button
                    key={accentOption.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateSettings({ uiAccent: accentOption.id })}
                    className={[
                      'flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                      isSelected
                        ? 'ui-accent-glow-sm border-[var(--accent)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                    ].join(' ')}
                  >
                    <span
                      style={{ backgroundColor: swatchColor }}
                      className={[
                        'flex h-7 w-7 items-center justify-center rounded-full border border-black/20 transition-transform',
                        isSelected
                          ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-elevated)]'
                          : '',
                      ].join(' ')}
                    >
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5"
                          style={{
                            color:
                              accentOption.id === 'green'
                                ? '#111a08'
                                : accentOption.id === 'teal'
                                  ? '#081c18'
                                  : accentOption.id === 'amber'
                                    ? '#1c1a17'
                                    : accentOption.id === 'mono' &&
                                        settings.uiTheme !== 'light'
                                      ? '#09090b'
                                      : '#ffffff',
                          }}
                          strokeWidth={2.8}
                        />
                      )}
                    </span>
                    <span className="font-display truncate text-[11px] font-semibold text-[var(--text-main)]">
                      {accentOption.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Neon Glow toggle */}
          <ToggleRow
            label="Неоновое свечение"
            description="Добавляет мягкое свечение акцентного цвета главным кнопкам, активному таймеру и выбранным элементам."
            checked={settings.uiGlow}
            onChange={(checked) => updateSettings({ uiGlow: checked })}
          />

          {/* Board theme 2x2 swatches */}
          <div>
            <span className="mb-2.5 block text-xs font-medium text-[var(--text-secondary)]">
              Тема доски
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {BOARD_THEMES.map((option) => {
                const isSelected = option.id === themeId;

                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setBoardTheme(option.id)}
                    className={[
                      'flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                      isSelected
                        ? 'ui-accent-glow-sm border-[var(--accent)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                    ].join(' ')}
                  >
                    <div className="grid h-11 w-11 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded ring-1 ring-black/25">
                      {SWATCH_2X2.map((sq) => (
                        <span
                          key={sq.id}
                          style={{
                            backgroundColor: sq.isLight
                              ? option.light
                              : option.dark,
                          }}
                        />
                      ))}
                    </div>

                    <div className="min-w-0 flex-1">
                      <span className="font-display block truncate text-sm font-bold text-[var(--text-main)]">
                        {option.name}
                      </span>
                      <span className="font-mono block truncate text-[10px] text-[var(--text-muted)]">
                        {option.light} / {option.dark}
                      </span>
                    </div>

                    {isSelected && (
                      <Check
                        className="h-4 w-4 shrink-0 text-[var(--accent)]"
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Piece sets preview (3 pieces over active board theme) */}
          <div>
            <span className="mb-2.5 block text-xs font-medium text-[var(--text-secondary)]">
              Набор фигур
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {PIECE_SETS.map((setOption) => {
                const isSelected = setOption.id === settings.pieceSet;

                return (
                  <button
                    key={setOption.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateSettings({ pieceSet: setOption.id })}
                    className={[
                      'flex cursor-pointer flex-col gap-2.5 rounded-lg border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                      isSelected
                        ? 'ui-accent-glow-sm border-[var(--accent)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                    ].join(' ')}
                  >
                    <div className="grid h-15 w-full grid-cols-3 overflow-hidden rounded-md ring-1 ring-black/25">
                      {PIECE_PREVIEW_TRIO.map((item) => (
                        <div
                          key={`${setOption.id}-${item.type}`}
                          style={{
                            backgroundColor: item.isLight
                              ? activeBoardTheme.light
                              : activeBoardTheme.dark,
                          }}
                          className="flex items-center justify-center p-1.5"
                        >
                          <ChessPieceIcon
                            type={item.type}
                            color={item.color}
                            pieceSet={setOption.id}
                            className="h-full w-full"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-display block truncate text-sm font-bold text-[var(--text-main)]">
                          {setOption.name}
                        </span>
                        <span className="font-mono block truncate text-[10px] text-[var(--text-muted)]">
                          {setOption.subtitle}
                        </span>
                      </div>

                      {isSelected && (
                        <Check
                          className="h-4 w-4 shrink-0 text-[var(--accent)]"
                          strokeWidth={2.5}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Board coordinates toggle */}
          <ToggleRow
            label="Координаты на доске (1–8, a–h)"
            description="Разметка линий и вертикалей в углах крайних клеток."
            checked={settings.showCoordinates}
            onChange={(checked) => updateSettings({ showCoordinates: checked })}
          />
        </SettingsSection>

        {/* 2. Sound */}
        <SettingsSection
          icon={settings.soundEnabled ? Volume2 : VolumeX}
          title="Звук"
        >
          <ToggleRow
            label="Звук в приложении"
            description="Синхронизирован с кнопкой звука в партии и задачах."
            checked={settings.soundEnabled}
            onChange={handleToggleMasterSound}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <VolumeSliderRow
              id="moves-volume-slider"
              label="Ходы и интерфейс"
              description="Ходы, взятия, блокировки и предупреждение часов."
              value={settings.movesVolume}
              disabled={!settings.soundEnabled}
              onChange={(val) => updateSettings({ movesVolume: val })}
              onTest={() => playMoveSound()}
            />

            <VolumeSliderRow
              id="effects-volume-slider"
              label="Способности и эффекты"
              description="Карты, метеорит, пушка, значок «!!» и финал."
              value={settings.effectsVolume}
              disabled={!settings.soundEnabled}
              onChange={(val) => updateSettings({ effectsVolume: val })}
              onTest={() => playAbilitySound()}
            />
          </div>
        </SettingsSection>

        {/* 3. Effects & Performance */}
        <SettingsSection icon={Sparkles} title="Эффекты и производительность">
          <ToggleRow
            label="Спецэффекты способностей (VFX)"
            description="Взрыв метеорита, дуга пушки, потоки ветра, змейка и вспышки."
            checked={settings.vfxEnabled}
            onChange={(checked) => updateSettings({ vfxEnabled: checked })}
          />

          <ToggleRow
            label="Тряска экрана (Screen Shake)"
            description="Вибрация доски при взрывах и взятии короля; отключается отдельно от VFX."
            checked={settings.screenShake}
            onChange={(checked) => updateSettings({ screenShake: checked })}
          />
        </SettingsSection>

        {/* 4. Gameplay */}
        <SettingsSection icon={Gamepad2} title="Геймплей">
          <ToggleRow
            label="Автопереворот доски в «Два игрока на одном экране»"
            description="В режиме Pass & Play доска переворачивается под активного игрока через 0.4 сек после хода."
            checked={settings.autoFlipPassAndPlay}
            onChange={(checked) =>
              updateSettings({ autoFlipPassAndPlay: checked })
            }
          />

          <ToggleRow
            label="Выбор фигуры при превращении пешки"
            description="Меню выбора (Ферзь, Ладья, Слон, Конь) на последней линии. Скрытый король и бот обрабатываются автоматически."
            checked={settings.askPromotion}
            onChange={(checked) => updateSettings({ askPromotion: checked })}
          />
        </SettingsSection>

        {/* 5. Data */}
        <SettingsSection icon={Database} title="Данные">
          {statusNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-main)]"
            >
              <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              <span>{statusNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Reset settings */}
            <div className="flex flex-col justify-between gap-3">
              <div>
                <span className="font-display block text-sm font-semibold text-[var(--text-main)]">
                  Настройки по умолчанию
                </span>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Вернёт Тёплый графит, зелёный акцент, фигуры cburnett и громкость 80%.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetSettingsClick}
                  className={[
                    'font-display inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors',
                    confirmResetSettings
                      ? 'border-[#d9534f] bg-[#c43c35] text-white'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:border-[#d9534f] hover:bg-[var(--bg-elevated-hover)]',
                  ].join(' ')}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {confirmResetSettings
                      ? 'Точно сбросить?'
                      : 'Сбросить настройки по умолчанию'}
                  </span>
                </button>

                {confirmResetSettings && (
                  <button
                    type="button"
                    onClick={() => setConfirmResetSettings(false)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                  >
                    Отмена
                  </button>
                )}
              </div>
            </div>

            {/* Reset puzzle progress */}
            <div className="flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display block text-sm font-semibold text-[var(--text-main)]">
                    Прогресс задач
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Решено {solvedPuzzlesCount}/{PUZZLES.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Удалит отметки о пройденных головоломках из браузера.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={solvedPuzzlesCount === 0 && !confirmResetPuzzles}
                  onClick={handleResetPuzzlesClick}
                  className={[
                    'font-display inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                    confirmResetPuzzles
                      ? 'border-[#d9534f] bg-[#c43c35] text-white'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:border-[#d9534f] hover:bg-[var(--bg-elevated-hover)]',
                  ].join(' ')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {confirmResetPuzzles
                      ? 'Точно сбросить?'
                      : 'Сбросить прогресс задач'}
                  </span>
                </button>

                {confirmResetPuzzles && (
                  <button
                    type="button"
                    onClick={() => setConfirmResetPuzzles(false)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                  >
                    Отмена
                  </button>
                )}
              </div>
            </div>
          </div>
        </SettingsSection>
      </div>

      {/* Footer: Privacy Policy link + App Version + Native Android OTA controls */}
      <footer className="mt-2 flex flex-col gap-3 border-t border-[var(--border-main)] pt-5 pb-4 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/privacy"
            className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Политика конфиденциальности</span>
          </Link>

          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            {APP_NAME} · Версия {ota.isNative ? ota.currentVersion : APP_VERSION}
          </span>
        </div>

        {ota.isNative && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-3.5 py-2.5">
            <div className="min-w-0 flex-1">
              {ota.status === 'ready_to_restart' ? (
                <span className="font-medium text-[var(--text-main)]">
                  Обновление {ota.availableVersion} загружено и готово к установке
                </span>
              ) : ota.status === 'native_update_required' ? (
                <span className="text-[var(--text-secondary)]">
                  Доступна крупная версия — обновите игру в RuStore
                </span>
              ) : ota.status === 'up_to_date' && ota.wasManual ? (
                <span className="text-[var(--text-secondary)]">
                  Установлена последняя версия
                </span>
              ) : ota.status === 'downloading' ? (
                <span className="text-[var(--text-secondary)]">
                  Загрузка обновления {ota.availableVersion}...
                </span>
              ) : ota.status === 'error' && ota.error ? (
                <span className="text-[#dc2626]">{ota.error}</span>
              ) : (
                <span className="text-[var(--text-secondary)]">
                  Обновления по воздуху (текущая: {ota.currentVersion})
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {ota.status === 'ready_to_restart' ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => applyPendingOta(ota.pendingBundleId)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Перезапустить для версии {ota.availableVersion}</span>
                </Button>
              ) : (
                <button
                  type="button"
                  disabled={
                    ota.status === 'checking' || ota.status === 'downloading'
                  }
                  onClick={() => checkForOtaUpdate({ manual: true })}
                  className="font-display inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-[var(--accent)] ${
                      ota.status === 'checking' || ota.status === 'downloading'
                        ? 'animate-spin'
                        : ''
                    }`}
                  />
                  <span>
                    {ota.status === 'checking'
                      ? 'Проверка...'
                      : ota.status === 'downloading'
                        ? 'Загрузка...'
                        : 'Проверить обновления'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </footer>
    </section>
  );
}
