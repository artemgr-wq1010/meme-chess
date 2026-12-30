import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Clock,
  Flame,
  Globe,
  Layers,
  Loader2,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { DECK_MODES, GAME_MODES } from '../engine/index.js';
import { fetchOnlineGameWithProfiles } from '../lib/onlineLobby.js';
import { isOnlineConfigured } from '../lib/supabase.js';
import { getTimeControlById } from '../utils/timeControls.js';
import { usePlayerProfile } from '../utils/usePlayerProfile.js';
import { Button } from './Button.jsx';
import { PlayerAvatar } from './PlayerAvatar.jsx';

export function OnlineMatchConnectingView({ gameId }) {
  const { profile } = usePlayerProfile();
  const [loading, setLoading] = useState(true);
  const [game, setGame] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadGame() {
      if (!isOnlineConfigured) {
        setError('Онлайн временно не настроен');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const result = await fetchOnlineGameWithProfiles(gameId);
        if (!active) return;
        if (!result) {
          setError('Партия не найдена или была отменена.');
        } else {
          setGame(result);
        }
      } catch {
        if (!active) return;
        setError('Не удалось загрузить данные партии.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadGame();
    return () => {
      active = false;
    };
  }, [gameId]);

  const timeControl = getTimeControlById(game?.time_control);
  const isChaos = game?.energy_mode === GAME_MODES.CHAOS;
  const isDraft = game?.deck_mode === DECK_MODES.DRAFT;

  const isWhiteMe = game?.white_id === profile.id;
  const isBlackMe = game?.black_id === profile.id;

  const whiteName =
    game?.whiteProfile?.username || (isWhiteMe ? profile.username : 'Белые');
  const whiteColor =
    game?.whiteProfile?.avatarColor || (isWhiteMe ? profile.avatarColor : '#3b82f6');
  const whiteRating =
    game?.whiteProfile?.rating ?? (isWhiteMe ? profile.rating : 1000);

  const blackName =
    game?.blackProfile?.username || (isBlackMe ? profile.username : 'Чёрные');
  const blackColor =
    game?.blackProfile?.avatarColor || (isBlackMe ? profile.avatarColor : '#64748b');
  const blackRating =
    game?.blackProfile?.rating ?? (isBlackMe ? profile.rating : 1000);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center py-6">
      <div className="w-full overflow-hidden rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] shadow-2xl shadow-black/35">
        {/* Top Accent Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--accent)]">
              <Globe className="h-4.5 w-4.5" strokeWidth={2} />
            </span>
            <div>
              <h1 className="font-display text-base font-extrabold tracking-tight text-[var(--text-main)] sm:text-lg">
                {loading
                  ? 'Подключение к партии...'
                  : error
                    ? 'Партия недоступна'
                    : 'Соперник найден! Подключение к партии...'}
              </h1>
              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                ID: {gameId}
                {game?.room_code ? ` · Код комнаты: ${game.room_code}` : ''}
              </p>
            </div>
          </div>

          {!error && (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--accent)]" />
          )}
        </div>

        {/* Body */}
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
              <p className="text-sm text-[var(--text-secondary)]">
                Загружаем профили игроков и параметры матча...
              </p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <AlertCircle className="h-9 w-9 text-[#d9534f]" />
              <p className="font-display text-base font-bold text-[var(--text-main)]">
                {error}
              </p>
              <p className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
                Проверьте ссылку приглашения или вернитесь в онлайн-лобби, чтобы начать новый поиск.
              </p>
            </div>
          ) : (
            <>
              {/* Players VS strip */}
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
                {/* White player */}
                <div
                  className={[
                    'flex items-center gap-3 rounded-lg border p-3.5',
                    isWhiteMe
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-sidebar)]',
                  ].join(' ')}
                >
                  <PlayerAvatar
                    username={whiteName}
                    avatarColor={whiteColor}
                    avatarUrl={game?.whiteProfile?.avatarUrl ?? (isWhiteMe ? profile.avatarUrl : null)}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display truncate text-sm font-bold text-[var(--text-main)]">
                        {whiteName}
                      </span>
                      {isWhiteMe && (
                        <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-text)]">
                          Вы
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                      <span>Белые</span>
                      <span>·</span>
                      <span>{whiteRating} Elo</span>
                    </div>
                  </div>
                </div>

                {/* VS indicator */}
                <div className="flex items-center justify-center">
                  <span className="font-display rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-extrabold tracking-widest text-[var(--text-secondary)]">
                    VS
                  </span>
                </div>

                {/* Black player */}
                <div
                  className={[
                    'flex items-center gap-3 rounded-lg border p-3.5',
                    isBlackMe
                      ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-sidebar)]',
                  ].join(' ')}
                >
                  <PlayerAvatar
                    username={blackName}
                    avatarColor={blackColor}
                    avatarUrl={game?.blackProfile?.avatarUrl ?? (isBlackMe ? profile.avatarUrl : null)}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display truncate text-sm font-bold text-[var(--text-main)]">
                        {blackName}
                      </span>
                      {isBlackMe && (
                        <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-text)]">
                          Вы
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                      <span>Чёрные</span>
                      <span>·</span>
                      <span>{blackRating} Elo</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Match parameters */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-xs font-semibold text-[var(--text-main)]">
                  {game.is_rated ? (
                    <>
                      <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Рейтинговая</span>
                    </>
                  ) : (
                    <>
                      <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Приватная (без рейтинга)</span>
                    </>
                  )}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-xs font-semibold text-[var(--text-main)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>{timeControl.label}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-xs font-semibold text-[var(--text-main)]">
                  {isChaos ? (
                    <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
                  ) : (
                    <Swords className="h-3.5 w-3.5 text-[var(--accent)]" />
                  )}
                  <span>{isChaos ? 'Абсолютный хаос' : 'Тактика'}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-xs font-semibold text-[var(--text-main)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>{isDraft ? 'Драфт' : 'Своя колода'}</span>
                </span>
              </div>

              {/* Info banner for Phase 1 */}
              <div className="flex items-start gap-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5">
                <Shield className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[var(--accent)]" />
                <div className="min-w-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <span className="font-display block font-bold text-[var(--text-main)]">
                    Комната матча создана (статус: {game.status})
                  </span>
                  Оба игрока успешно связаны в базе Supabase. Живая синхронизация ходов, способностей и онлайн-часов на доске подключается на следующем этапе.
                </div>
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2.5 border-t border-[var(--border-main)] pt-4 sm:flex-row sm:justify-end">
            <Button to="/online" variant="primary" size="md">
              <Globe className="h-4 w-4" />
              <span>В онлайн-лобби</span>
            </Button>
            <Button to="/play" variant="secondary" size="md">
              <Bot className="h-4 w-4" />
              <span>Офлайн-партия</span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
