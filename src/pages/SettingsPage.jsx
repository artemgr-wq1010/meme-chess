import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Gamepad2,
  Palette,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  COLORS,
  PIECE_SETS,
  PIECE_TYPES,
  PUZZLES,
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
import { Button, ChessPieceIcon } from '../components/index.js';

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

function SectionCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="rounded-xl border border-[#2c2c35] bg-[#1e1e24] p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-3 border-b border-[#2c2c35]/80 pb-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#26c2a3]/14 text-[#26c2a3]">
          <Icon className="h-4.5 w-4.5" strokeWidth={2.1} />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-sm font-extrabold tracking-tight text-white sm:text-base">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#9ca3af]">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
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
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[#2c2c35] bg-[#121215] px-3.5 py-3">
      <div className="min-w-0">
        <span
          className={[
            'font-display block text-sm font-bold',
            disabled ? 'text-[#7c8392]' : 'text-white',
          ].join(' ')}
        >
          {label}
        </span>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-[#9ca3af]">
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
          'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3] disabled:cursor-not-allowed disabled:opacity-45',
          checked
            ? 'border-[#26c2a3] bg-[#26c2a3]'
            : 'border-[#3d3d4a] bg-[#23232c]',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={[
            'h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-transform duration-150',
            checked ? 'translate-x-5' : 'translate-x-0',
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
  const fillBg = `linear-gradient(to right, #26c2a3 0%, #26c2a3 ${value}%, #2c2c35 ${value}%, #2c2c35 100%)`;

  return (
    <div className="rounded-xl border border-[#2c2c35] bg-[#121215] px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <label
            htmlFor={id}
            className="font-display block text-sm font-bold text-white"
          >
            {label}
          </label>
          <p className="mt-0.5 text-xs text-[#9ca3af]">{description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono min-w-[42px] text-right text-xs font-bold tabular-nums text-[#26c2a3]">
            {value}%
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={onTest}
            title={disabled ? 'Включите звук для проверки' : `Проверить: ${label}`}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#1e1e24] px-2.5 py-1 text-xs font-semibold text-[#e5e7eb] transition-colors hover:border-[#26c2a3] hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-3 w-3 fill-current text-[#26c2a3]" />
            <span>Проверить</span>
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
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
    </div>
  );
}

export function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const { themeId, theme: activeBoardTheme, setBoardTheme } = useBoardTheme();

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
    <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 py-2 sm:gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#2c2c35] pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="font-mono text-xs font-semibold tracking-widest text-[#26c2a3] uppercase">
            Конфигурация
          </span>
          <h1 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Настройки
          </h1>
          <p className="mt-1 text-sm text-[#9ca3af]">
            Все изменения применяются мгновенно и сохраняются в браузере.
          </p>
        </div>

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

      {/* 1. Appearance */}
      <SectionCard
        icon={Palette}
        title="Внешний вид"
        subtitle="Цветовая схема доски, стиль фигур и отображение координат."
      >
        {/* Board theme 2x2 swatches */}
        <div>
          <span className="font-mono mb-2.5 block text-[11px] font-semibold tracking-wider text-[#9ca3af] uppercase">
            Тема доски
          </span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {BOARD_THEMES.map((option) => {
              const isSelected = option.id === themeId;

              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setBoardTheme(option.id)}
                  className={[
                    'flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                    isSelected
                      ? 'border-[#26c2a3] bg-[#26c2a3]/10 shadow-sm shadow-[#26c2a3]/10'
                      : 'border-[#2c2c35] bg-[#121215] hover:border-[#3d3d4a]',
                  ].join(' ')}
                >
                  <div className="grid h-12 w-12 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-md shadow-inner ring-1 ring-black/30">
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
                    <span className="font-display block truncate text-sm font-bold text-white">
                      {option.name}
                    </span>
                    <span className="font-mono block truncate text-[10px] text-[#7c8392]">
                      {option.light} / {option.dark}
                    </span>
                  </div>

                  {isSelected && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#26c2a3] text-[#081c18]">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Piece sets preview (3 pieces over active board theme) */}
        <div>
          <span className="font-mono mb-2.5 block text-[11px] font-semibold tracking-wider text-[#9ca3af] uppercase">
            Набор фигур
          </span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {PIECE_SETS.map((setOption) => {
              const isSelected = setOption.id === settings.pieceSet;

              return (
                <button
                  key={setOption.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateSettings({ pieceSet: setOption.id })}
                  className={[
                    'flex cursor-pointer flex-col gap-3 rounded-xl border p-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#26c2a3]',
                    isSelected
                      ? 'border-[#26c2a3] bg-[#26c2a3]/10 shadow-sm shadow-[#26c2a3]/10'
                      : 'border-[#2c2c35] bg-[#121215] hover:border-[#3d3d4a]',
                  ].join(' ')}
                >
                  <div className="grid h-16 w-full grid-cols-3 overflow-hidden rounded-lg ring-1 ring-black/30">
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
                      <span className="font-display block truncate text-sm font-bold text-white">
                        {setOption.name}
                      </span>
                      <span className="font-mono block truncate text-[10px] text-[#7c8392]">
                        {setOption.subtitle}
                      </span>
                    </div>

                    {isSelected && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#26c2a3] text-[#081c18]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                      </span>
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
          description="Отображает разметку линий и вертикалей внутри крайних клеток."
          checked={settings.showCoordinates}
          onChange={(checked) => updateSettings({ showCoordinates: checked })}
        />
      </SectionCard>

      {/* 2. Sound */}
      <SectionCard
        icon={settings.soundEnabled ? Volume2 : VolumeX}
        title="Звук"
        subtitle="Общее отключение звука и раздельная регулировка громкости каналов."
      >
        <ToggleRow
          label="Звук в приложении"
          description="Синхронизирован с кнопкой звука на экране партии и в задачах."
          checked={settings.soundEnabled}
          onChange={handleToggleMasterSound}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <VolumeSliderRow
            id="moves-volume-slider"
            label="Ходы и интерфейс"
            description="Ходы, взятия, блокировки, отсчёт и предупреждение часов."
            value={settings.movesVolume}
            disabled={!settings.soundEnabled}
            onChange={(val) => updateSettings({ movesVolume: val })}
            onTest={() => playMoveSound()}
          />

          <VolumeSliderRow
            id="effects-volume-slider"
            label="Способности и эффекты"
            description="Карты, метеорит, пушка, значок «!!» и финал партии."
            value={settings.effectsVolume}
            disabled={!settings.soundEnabled}
            onChange={(val) => updateSettings({ effectsVolume: val })}
            onTest={() => playAbilitySound()}
          />
        </div>
      </SectionCard>

      {/* 3. Effects & Performance */}
      <SectionCard
        icon={Sparkles}
        title="Эффекты и производительность"
        subtitle="Управление визуальными эффектами способностей и тряской экрана."
      >
        <ToggleRow
          label="Спецэффекты способностей (VFX)"
          description="Взрыв метеорита, дуга пушки, потоки ветра, змейка и вспышки. При отключении остаётся мягкая подсветка клеток."
          checked={settings.vfxEnabled}
          onChange={(checked) => updateSettings({ vfxEnabled: checked })}
        />

        <ToggleRow
          label="Тряска экрана (Screen Shake)"
          description={
            settings.vfxEnabled
              ? 'Короткая вибрация доски при взрывах, тяжёлых картах и взятии короля.'
              : 'Отключена, пока выключены спецэффекты (VFX). Сами VFX остаются независимыми при включении.'
          }
          checked={settings.screenShake}
          onChange={(checked) => updateSettings({ screenShake: checked })}
        />
      </SectionCard>

      {/* 4. Gameplay */}
      <SectionCard
        icon={Gamepad2}
        title="Геймплей"
        subtitle="Поведение доски в локальной игре и превращение пешек."
      >
        <ToggleRow
          label="Автопереворот доски в «Два игрока на одном экране»"
          description="В режиме Pass & Play доска автоматически переворачивается под активного игрока через ~0.4 сек после хода."
          checked={settings.autoFlipPassAndPlay}
          onChange={(checked) =>
            updateSettings({ autoFlipPassAndPlay: checked })
          }
        />

        <ToggleRow
          label="Выбор фигуры при превращении пешки"
          description="Открывает меню выбора (Ферзь, Ладья, Слон, Конь) на последней линии. Если выключено — пешка сразу становится ферзём. Скрытый король («Дебют Петра I») и бот всегда обрабатываются автоматически."
          checked={settings.askPromotion}
          onChange={(checked) => updateSettings({ askPromotion: checked })}
        />
      </SectionCard>

      {/* 5. Data */}
      <SectionCard
        icon={Database}
        title="Данные"
        subtitle="Сброс локальных настроек и сохранённого прогресса головоломок."
      >
        {statusNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-[#26c2a3]/40 bg-[#26c2a3]/10 px-3.5 py-2.5 text-xs font-semibold text-[#26c2a3]"
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Reset settings */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#2c2c35] bg-[#121215] p-3.5">
            <div>
              <span className="font-display block text-sm font-bold text-white">
                Настройки по умолчанию
              </span>
              <p className="mt-0.5 text-xs text-[#9ca3af]">
                Вернёт стандартную тему, фигуры cburnett, громкость 80% и исходные флаги.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetSettingsClick}
                className={[
                  'font-display inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-all',
                  confirmResetSettings
                    ? 'border-[#ef4444] bg-[#ef4444] text-white shadow-sm shadow-[#ef4444]/30'
                    : 'border-[#2c2c35] bg-[#1e1e24] text-[#e5e7eb] hover:border-[#ef4444]/70 hover:text-white',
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
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#2c2c35] bg-[#1e1e24] px-3 text-xs font-semibold text-[#9ca3af] hover:text-white"
                >
                  Отмена
                </button>
              )}
            </div>
          </div>

          {/* Reset puzzle progress */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#2c2c35] bg-[#121215] p-3.5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display block text-sm font-bold text-white">
                  Прогресс задач
                </span>
                <span className="font-mono rounded bg-[#1e1e24] px-2 py-0.5 text-[10px] font-semibold text-[#9ca3af]">
                  Решено {solvedPuzzlesCount}/{PUZZLES.length}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#9ca3af]">
                Удалит отметки о пройденных головоломках из памяти этого браузера.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={solvedPuzzlesCount === 0 && !confirmResetPuzzles}
                onClick={handleResetPuzzlesClick}
                className={[
                  'font-display inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-all disabled:cursor-not-allowed disabled:opacity-45',
                  confirmResetPuzzles
                    ? 'border-[#ef4444] bg-[#ef4444] text-white shadow-sm shadow-[#ef4444]/30'
                    : 'border-[#2c2c35] bg-[#1e1e24] text-[#e5e7eb] hover:border-[#ef4444]/70 hover:text-white',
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
                  className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-[#2c2c35] bg-[#1e1e24] px-3 text-xs font-semibold text-[#9ca3af] hover:text-white"
                >
                  Отмена
                </button>
              )}
            </div>
          </div>
        </div>
      </SectionCard>
    </section>
  );
}
