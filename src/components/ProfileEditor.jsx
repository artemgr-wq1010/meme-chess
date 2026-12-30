import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { processAvatarFile } from '../lib/avatarUtils.js';
import {
  AVATAR_COLORS,
  validateUsername,
} from '../lib/playerProfile.js';
import { formatOnlineError } from '../lib/onlineLobby.js';
import { isOnlineConfigured } from '../lib/supabase.js';
import { usePlayerProfile } from '../utils/usePlayerProfile.js';
import { Button } from './Button.jsx';
import { PlayerAvatar, getInitials } from './PlayerAvatar.jsx';

export { PlayerAvatar as PlayerAvatarBadge, getInitials };

export function ProfileEditor({
  title = 'Профиль игрока',
  subtitle = 'Ник, цвет и фото аватара видны соперникам в онлайн-партиях и в таблице рейтинга.',
  submitLabel = 'Сохранить профиль',
  onSaved = null,
  onCancel = null,
  cancelLabel = 'Отмена',
  showStats = true,
}) {
  const { profile, saveProfile, updateLocalProfile } = usePlayerProfile();
  const [usernameInput, setUsernameInput] = useState(profile.username);
  const [selectedColor, setSelectedColor] = useState(profile.avatarColor);
  const [avatarUrlInput, setAvatarUrlInput] = useState(profile.avatarUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    setUsernameInput(profile.username);
    setSelectedColor(profile.avatarColor);
    setAvatarUrlInput(profile.avatarUrl ?? null);
  }, [profile.username, profile.avatarColor, profile.avatarUrl]);

  const validation = validateUsername(usernameInput);
  const hasChanges =
    validation.value !== profile.username ||
    selectedColor !== profile.avatarColor ||
    (avatarUrlInput ?? null) !== (profile.avatarUrl ?? null) ||
    !profile.isCustomUsername;

  function openFilePicker() {
    if (uploadingPhoto || saving) return;
    fileInputRef.current?.click();
  }

  async function syncAvatarImmediately(nextUrl, successLabel) {
    setErrorMsg(null);
    setStatusMsg(null);
    setAvatarUrlInput(nextUrl);

    // Save locally immediately so it persists offline and updates UI without delay
    updateLocalProfile({ avatarUrl: nextUrl });

    if (!isOnlineConfigured) {
      setStatusMsg(successLabel);
      onSaved?.({
        username: profile.username,
        avatarColor: selectedColor,
        avatarUrl: nextUrl,
      });
      return;
    }

    try {
      await saveProfile({ avatarUrl: nextUrl });
      setStatusMsg(successLabel);
      onSaved?.({
        username: profile.username,
        avatarColor: selectedColor,
        avatarUrl: nextUrl,
      });
    } catch (err) {
      setStatusMsg(null);
      setErrorMsg(
        `Фото сохранено локально и синхронизируется при следующем входе (${formatOnlineError(err)}).`
      );
    }
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    // Reset input value so picking the same file again triggers onChange
    event.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setStatusMsg(null);
    setUploadingPhoto(true);
    try {
      const compressedDataUrl = await processAvatarFile(file);
      await syncAvatarImmediately(compressedDataUrl, 'Фото аватара обновлено');
    } catch (err) {
      setErrorMsg(
        err?.message || 'Не удалось загрузить изображение — попробуйте другой файл'
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleRemovePhoto() {
    if (uploadingPhoto || saving || !avatarUrlInput) return;
    setUploadingPhoto(true);
    try {
      await syncAvatarImmediately(null, 'Фото удалено — показан цветной круг');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const check = validateUsername(usernameInput);
    if (!check.valid) {
      setErrorMsg(check.error);
      return;
    }

    setSaving(true);
    try {
      updateLocalProfile({
        username: check.value,
        avatarColor: selectedColor,
        avatarUrl: avatarUrlInput ?? null,
        isCustomUsername: true,
      });

      if (isOnlineConfigured) {
        await saveProfile({
          username: check.value,
          avatarColor: selectedColor,
          avatarUrl: avatarUrlInput ?? null,
        });
      }

      setStatusMsg('Профиль сохранён');
      if (onSaved) {
        onSaved({
          username: check.value,
          avatarColor: selectedColor,
          avatarUrl: avatarUrlInput ?? null,
        });
      }
    } catch (err) {
      setErrorMsg(
        `Сохранено локально и синхронизируется при следующем входе (${formatOnlineError(err)}).`
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-5"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          {/* Clickable avatar preview */}
          <button
            type="button"
            onClick={openFilePicker}
            disabled={uploadingPhoto || saving}
            title="Нажмите, чтобы загрузить фото аватара"
            aria-label="Загрузить фото аватара"
            className="group relative shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-card)] disabled:cursor-not-allowed"
          >
            <PlayerAvatar
              username={validation.value || profile.username}
              avatarColor={selectedColor}
              avatarUrl={avatarUrlInput}
              size="xl"
            />
            <span
              aria-hidden="true"
              className="absolute right-0 bottom-0 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--bg-card)] bg-[var(--accent)] text-[var(--accent-text)] shadow-sm transition-transform group-hover:scale-105"
            >
              {uploadingPhoto ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Camera className="h-3 w-3" strokeWidth={2.3} />
              )}
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <h3 className="font-display text-sm font-bold text-[var(--text-main)] sm:text-base">
              {title}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {subtitle}
            </p>

            {/* Upload / Delete photo actions */}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingPhoto || saving}
                onClick={openFilePicker}
                className="font-display inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploadingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                ) : (
                  <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
                )}
                <span>Загрузить фото</span>
              </button>

              {avatarUrlInput && (
                <button
                  type="button"
                  disabled={uploadingPhoto || saving}
                  onClick={handleRemovePhoto}
                  className="font-display inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[#d9534f] hover:text-[var(--text-main)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Удалить</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {showStats && (
          <div className="flex items-center gap-2 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3 py-1.5 font-mono text-xs">
            <span className="font-bold text-[var(--accent)]">
              {profile.rating} Elo
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-secondary)]">
              {profile.wins}В / {profile.losses}П / {profile.draws}Н
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Nickname field */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="player-profile-username"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            Никнейм (2–16 символов)
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="player-profile-username"
              type="text"
              maxLength={16}
              autoComplete="off"
              value={usernameInput}
              onChange={(event) => {
                setUsernameInput(event.target.value);
                setErrorMsg(null);
                setStatusMsg(null);
              }}
              placeholder="Ваш ник"
              className="h-10 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-input)] pr-10 pl-9 text-sm font-semibold text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 font-mono text-[10px] text-[var(--text-muted)]">
              {usernameInput.trim().length}/16
            </span>
          </div>
        </div>

        {/* Avatar color picker */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Цвет круга (если нет фото)
          </span>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {AVATAR_COLORS.map((color) => {
              const isSelected = color === selectedColor;
              return (
                <button
                  key={color}
                  type="button"
                  aria-label={`Цвет аватара ${color}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedColor(color);
                    setStatusMsg(null);
                  }}
                  style={{ backgroundColor: color }}
                  className={[
                    'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/25 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                    isSelected
                      ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-card)]'
                      : '',
                  ].join(' ')}
                >
                  {isSelected && (
                    <Check className="h-4 w-4 text-white" strokeWidth={2.8} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="rounded-md border border-[#d9534f]/50 bg-[#d9534f]/10 px-3 py-2 text-xs text-[var(--text-main)]"
        >
          {errorMsg}
        </p>
      )}

      {statusMsg && !errorMsg && (
        <p
          role="status"
          className="flex items-center gap-1.5 rounded-md border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--text-main)]"
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>{statusMsg}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={
            saving ||
            uploadingPhoto ||
            !validation.valid ||
            (!hasChanges && Boolean(statusMsg))
          }
        >
          {saving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Сохранение...</span>
            </>
          ) : (
            <span>{submitLabel}</span>
          )}
        </Button>
      </div>
    </form>
  );
}
