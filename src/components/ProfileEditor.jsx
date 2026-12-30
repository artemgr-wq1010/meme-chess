import { useEffect, useState } from 'react';
import { Check, Loader2, ShieldCheck, User } from 'lucide-react';
import {
  AVATAR_COLORS,
  validateUsername,
} from '../lib/playerProfile.js';
import { formatOnlineError } from '../lib/onlineLobby.js';
import { isOnlineConfigured } from '../lib/supabase.js';
import { usePlayerProfile } from '../utils/usePlayerProfile.js';
import { Button } from './Button.jsx';

export function getInitials(username) {
  const clean = String(username || '').trim();
  if (!clean) return 'ИГ';
  const parts = clean.split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function PlayerAvatarBadge({
  username,
  avatarColor,
  size = 'md',
  className = '',
}) {
  const sizeClass =
    size === 'lg'
      ? 'h-12 w-12 text-base rounded-lg'
      : size === 'sm'
        ? 'h-8 w-8 text-xs rounded-md'
        : 'h-10 w-10 text-sm rounded-lg';

  return (
    <span
      style={{ backgroundColor: avatarColor || AVATAR_COLORS[0] }}
      className={[
        'font-display inline-flex shrink-0 items-center justify-center font-extrabold text-white shadow-sm ring-1 ring-black/20 select-none',
        sizeClass,
        className,
      ].join(' ')}
      aria-hidden="true"
    >
      {getInitials(username)}
    </span>
  );
}

export function ProfileEditor({
  title = 'Профиль игрока',
  subtitle = 'Ник и цвет аватара видны соперникам в онлайн-партиях и в таблице рейтинга.',
  submitLabel = 'Сохранить профиль',
  onSaved = null,
  onCancel = null,
  cancelLabel = 'Отмена',
  showStats = true,
}) {
  const { profile, saveProfile, updateLocalProfile } = usePlayerProfile();
  const [usernameInput, setUsernameInput] = useState(profile.username);
  const [selectedColor, setSelectedColor] = useState(profile.avatarColor);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setUsernameInput(profile.username);
    setSelectedColor(profile.avatarColor);
  }, [profile.username, profile.avatarColor]);

  const validation = validateUsername(usernameInput);
  const hasChanges =
    validation.value !== profile.username ||
    selectedColor !== profile.avatarColor ||
    !profile.isCustomUsername;

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMsg(null);
    setSavedNotice(false);

    const check = validateUsername(usernameInput);
    if (!check.valid) {
      setErrorMsg(check.error);
      return;
    }

    setSaving(true);
    try {
      // Always save locally first so UI updates immediately even if DB isn't migrated yet
      updateLocalProfile({
        username: check.value,
        avatarColor: selectedColor,
        isCustomUsername: true,
      });

      if (isOnlineConfigured) {
        await saveProfile({
          username: check.value,
          avatarColor: selectedColor,
        });
      }

      setSavedNotice(true);
      if (onSaved) {
        onSaved({ username: check.value, avatarColor: selectedColor });
      }
    } catch (err) {
      setErrorMsg(
        `Сохранено локально. Синхронизация с сервером: ${formatOnlineError(err)}`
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <PlayerAvatarBadge
            username={validation.value || profile.username}
            avatarColor={selectedColor}
            size="lg"
          />
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-[var(--text-main)] sm:text-base">
              {title}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {subtitle}
            </p>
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
                setSavedNotice(false);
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
            Цвет аватара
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
                    setSavedNotice(false);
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

      {savedNotice && !errorMsg && (
        <p
          role="status"
          className="flex items-center gap-1.5 rounded-md border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--text-main)]"
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>Профиль сохранён</span>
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
          disabled={saving || !validation.valid || (!hasChanges && savedNotice)}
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
