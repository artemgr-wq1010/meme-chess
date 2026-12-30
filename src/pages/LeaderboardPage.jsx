import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Edit3,
  Globe,
  History,
  Loader2,
  RefreshCw,
  Sparkles,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import {
  calcWinRate,
  fetchLeaderboardData,
  formatRelativeTimeRu,
} from '../lib/leaderboard.js';
import { isOnlineConfigured } from '../lib/supabase.js';
import { getTimeControlById } from '../utils/timeControls.js';
import { usePlayerProfile } from '../utils/usePlayerProfile.js';
import {
  Button,
  PlayerAvatar,
  ProfileEditor,
} from '../components/index.js';

function getTopRankAccent(rank) {
  if (rank === 1) return '#d97706'; // Gold (high contrast on dark & light)
  if (rank === 2) return '#64748b'; // Silver-slate
  if (rank === 3) return '#b45309'; // Bronze
  return null;
}

function RankCell({ rank }) {
  const accent = getTopRankAccent(rank);
  if (accent) {
    return (
      <span
        style={{ color: accent }}
        className="font-display inline-flex items-center gap-1 text-xs font-extrabold tabular-nums sm:text-sm"
      >
        <Trophy className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
        <span>{rank}</span>
      </span>
    );
  }
  return (
    <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)]">
      {rank}
    </span>
  );
}

function LeaderboardRow({ row, isCurrentPlayer, isAlt = false }) {
  const winRateText = row.winRate !== null ? `${row.winRate}%` : '—';

  return (
    <div
      className={[
        'relative grid grid-cols-[40px_minmax(0,1fr)_64px_46px_52px] items-center gap-1.5 px-3 py-2.5 transition-colors sm:grid-cols-[54px_minmax(0,1fr)_84px_64px_76px_56px] sm:gap-2 sm:px-5',
        isCurrentPlayer
          ? 'bg-[var(--accent-soft)]'
          : isAlt
            ? 'bg-[var(--bg-row-alt)] hover:bg-[var(--bg-card-hover)]'
            : 'bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)]',
      ].join(' ')}
    >
      {/* Left accent indicator for current player */}
      {isCurrentPlayer && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[3px] bg-[var(--accent)]"
        />
      )}

      {/* # Rank */}
      <div className="flex items-center">
        <RankCell rank={row.rank} />
      </div>

      {/* Player avatar + username */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        <PlayerAvatar
          username={row.username}
          avatarColor={row.avatarColor}
          avatarUrl={row.avatarUrl}
          size="sm"
        />
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="font-display truncate text-xs font-bold text-[var(--text-main)] sm:text-sm">
            {row.username}
          </span>
          {isCurrentPlayer && (
            <span className="shrink-0 rounded bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[9px] font-bold leading-none text-[var(--accent-text)]">
              Вы
            </span>
          )}
        </div>
      </div>

      {/* Rating Elo */}
      <div className="text-right">
        <span className="font-display text-sm font-extrabold tabular-nums text-[var(--text-main)] sm:text-[15px]">
          {row.rating}
        </span>
      </div>

      {/* Games */}
      <div className="text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
        {row.gamesPlayed}
      </div>

      {/* Win % */}
      <div className="text-right font-mono text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
        {winRateText}
      </div>

      {/* Brilliant !! (hidden on narrow phones to prevent horizontal scroll) */}
      <div className="hidden text-right font-mono text-xs font-bold tabular-nums text-[#0d9488] sm:block">
        {row.brilliantCount}
      </div>
    </div>
  );
}

function StatCell({ label, value, highlight = false, valueClassName = '' }) {
  return (
    <div className="flex flex-col justify-between rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3 py-2">
      <span className="font-mono text-[10px] font-medium text-[var(--text-muted)]">
        {label}
      </span>
      <span
        className={[
          'font-display mt-1 text-base font-extrabold leading-tight tabular-nums sm:text-lg',
          highlight ? 'text-[var(--accent)]' : 'text-[var(--text-main)]',
          valueClassName,
        ].join(' ')}
      >
        {value}
      </span>
    </div>
  );
}

export function LeaderboardPage() {
  const { profile } = usePlayerProfile();
  const [editingProfile, setEditingProfile] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [leaders, setLeaders] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [myLeaderRow, setMyLeaderRow] = useState(null);
  const [isOutsideTop50, setIsOutsideTop50] = useState(false);
  const [recentGames, setRecentGames] = useState([]);
  const [error, setError] = useState(null);

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const result = await fetchLeaderboardData(profile.id);
      setLeaders(result.leaders);
      setMyRank(result.myRank);
      setMyLeaderRow(result.myLeaderRow);
      setIsOutsideTop50(result.isOutsideTop50);
      setRecentGames(result.recentGames);
      setError(result.error);

      setLoading(false);
      setRefreshing(false);
    },
    [profile.id]
  );

  useEffect(() => {
    loadData({ silent: false });
  }, [loadData]);

  const myWinRate = calcWinRate(profile.wins, profile.gamesPlayed);
  const wldText = `${profile.wins} / ${profile.losses} / ${profile.draws}`;

  return (
    <section className="flex flex-1 flex-col gap-5 py-2">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-main)] pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-3xl">
            Рейтинг
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)] sm:text-sm">
            Топ-50 игроков онлайн-сезона по рейтингу Elo и история ваших матчей
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || refreshing || !isOnlineConfigured}
            onClick={() => loadData({ silent: true })}
            className="font-display inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[var(--accent)] ${
                refreshing ? 'animate-spin' : ''
              }`}
            />
            <span>Обновить</span>
          </button>

          <Button
            to="/online"
            variant="primary"
            size="md"
            className="flex-1 sm:flex-none"
          >
            <Globe className="h-4 w-4" />
            <span>Сыграть онлайн</span>
          </Button>
        </div>
      </div>

      {/* 1. Personal Player Card */}
      <div className="flex flex-col gap-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <button
              type="button"
              onClick={() => setEditingProfile((prev) => !prev)}
              aria-label="Изменить фото и профиль"
              className="shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <PlayerAvatar
                username={profile.username}
                avatarColor={profile.avatarColor}
                avatarUrl={profile.avatarUrl}
                size="lg"
              />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display truncate text-lg font-extrabold tracking-tight text-[var(--text-main)] sm:text-xl">
                  {profile.username}
                </h2>
                <span className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--accent)]">
                  {myRank ? `#${myRank}` : 'Без ранга'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {profile.gamesPlayed > 0
                  ? `Сыграно рейтинговых партий: ${profile.gamesPlayed}`
                  : 'Сыграйте рейтинговый матч в «Поиске игры», чтобы попасть в таблицу'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingProfile((prev) => !prev)}
            className="font-display inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
          >
            {editingProfile ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Закрыть</span>
              </>
            ) : (
              <>
                <Edit3 className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Изменить ник</span>
              </>
            )}
          </button>
        </div>

        {/* Inline compact Profile Editor */}
        {editingProfile && (
          <ProfileEditor
            title="Редактирование профиля"
            subtitle="Новый ник и цвет аватара сразу обновятся в таблице лидеров."
            submitLabel="Сохранить"
            showStats={false}
            onSaved={() => {
              setEditingProfile(false);
              loadData({ silent: true });
            }}
            onCancel={() => setEditingProfile(false)}
          />
        )}

        {/* 6-metric personal stats strip */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <StatCell label="Рейтинг Elo" value={profile.rating} highlight />
          <StatCell
            label="Место"
            value={myRank ? `#${myRank}` : '—'}
          />
          <StatCell label="Лучший рейтинг" value={profile.bestRating} />
          <StatCell label="В / П / Н" value={wldText} />
          <StatCell
            label="Побед %"
            value={myWinRate !== null ? `${myWinRate}%` : '—'}
          />
          <StatCell
            label="Бриллианты !!"
            value={
              <span className="inline-flex items-center gap-1 text-[#0d9488]">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{profile.brilliantCount}</span>
              </span>
            }
          />
        </div>
      </div>

      {/* Error notice (if Supabase table missing or network issue) */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#dc2626]/40 bg-[#dc2626]/10 px-4 py-3 text-xs text-[var(--text-main)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
          <span>{error}</span>
        </div>
      )}

      {/* Main 2-column grid on xl: Left Top-50 Table, Right Recent Matches */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* 2. Top-50 Leaderboard Table */}
        <div className="overflow-x-clip rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)]">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="font-display text-sm font-bold text-[var(--text-main)]">
                Таблица лидеров (Топ-50)
              </h2>
            </div>
            {leaders.length > 0 && (
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {leaders.length} {leaders.length === 1 ? 'игрок' : leaders.length < 5 ? 'игрока' : 'игроков'}
              </span>
            )}
          </div>

          <div className="overflow-x-auto [touch-action:pan-x_pan-y] sm:overflow-x-visible">
            <div className="min-w-[300px]">
          {/* Column Headers */}
          <div className="grid grid-cols-[40px_minmax(0,1fr)_64px_46px_52px] items-center gap-1.5 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)]/70 px-3 py-2 font-mono text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase sm:grid-cols-[54px_minmax(0,1fr)_84px_64px_76px_56px] sm:gap-2 sm:px-5 sm:text-[11px]">
            <span>#</span>
            <span>Игрок</span>
            <span className="text-right">Рейтинг</span>
            <span className="text-right">Партии</span>
            <span className="text-right">Побед %</span>
            <span className="hidden text-right sm:block">!!</span>
          </div>

          {/* Table Body */}
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-14 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
              <span className="text-xs text-[var(--text-secondary)]">
                Загружаем таблицу лидеров...
              </span>
            </div>
          ) : !isOnlineConfigured ? (
            <div className="flex flex-col items-center justify-center gap-3 px-4 py-14 text-center">
              <WifiOff className="h-8 w-8 text-[var(--text-muted)]" strokeWidth={1.8} />
              <div>
                <p className="font-display text-sm font-bold text-[var(--text-main)]">
                  Онлайн временно не настроен
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                  Подключите Supabase, чтобы участвовать в рейтинговых партиях и видеть таблицу лидеров.
                </p>
              </div>
              <Button to="/online" variant="primary" size="sm">
                <Globe className="h-3.5 w-3.5" />
                <span>Сыграть онлайн</span>
              </Button>
            </div>
          ) : leaders.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-4 py-14 text-center">
              <Trophy className="h-8 w-8 text-[var(--accent)]" strokeWidth={1.8} />
              <div>
                <p className="font-display text-sm font-bold text-[var(--text-main)]">
                  Рейтинговых партий пока нет
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                  Станьте первым в таблице лидеров — найдите соперника в быстром поиске!
                </p>
              </div>
              <Button to="/online" variant="primary" size="sm">
                <Globe className="h-3.5 w-3.5" />
                <span>Сыграть онлайн</span>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-main)]">
              {leaders.map((row, idx) => (
                <LeaderboardRow
                  key={row.id}
                  row={row}
                  isCurrentPlayer={row.id === profile.id}
                  isAlt={idx % 2 === 1}
                />
              ))}

              {/* Pinned bottom row if current player is ranked below Top-50 */}
              {isOutsideTop50 && myLeaderRow && (
                <>
                  <div className="bg-[var(--bg-sidebar)] px-5 py-1.5 text-center font-mono text-[10px] tracking-[0.25em] text-[var(--text-muted)]">
                    •••
                  </div>
                  <LeaderboardRow
                    row={myLeaderRow}
                    isCurrentPlayer
                    isAlt={false}
                  />
                </>
              )}
            </div>
          )}
            </div>
          </div>
        </div>

        {/* 3. Recent Online Matches */}
        <aside className="overflow-x-clip rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)]">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="font-display text-sm font-bold text-[var(--text-main)]">
                Последние онлайн-партии
              </h2>
            </div>
            {recentGames.length > 0 && (
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {recentGames.length}
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 px-4 py-10 text-xs text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
              <span>Загрузка истории...</span>
            </div>
          ) : recentGames.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-10 text-center">
              <History className="h-7 w-7 text-[var(--text-muted)]" strokeWidth={1.7} />
              <p className="font-display text-sm font-bold text-[var(--text-main)]">
                История матчей пуста
              </p>
              <p className="max-w-xs text-xs text-[var(--text-secondary)]">
                Здесь появятся ваши последние завершённые рейтинговые и дружеские онлайн-партии.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-main)]">
              {recentGames.map((match) => {
                const tc = getTimeControlById(match.timeControl);
                const outcomeLabel =
                  match.outcome === 'win'
                    ? 'Победа'
                    : match.outcome === 'loss'
                      ? 'Поражение'
                      : 'Ничья';
                const outcomeColorClass =
                  match.outcome === 'win'
                    ? 'text-[#16a34a]'
                    : match.outcome === 'loss'
                      ? 'text-[#dc2626]'
                      : 'text-[var(--text-secondary)]';

                const deltaText =
                  match.eloDelta > 0
                    ? `+${match.eloDelta}`
                    : `${match.eloDelta}`;
                const deltaColorClass =
                  match.eloDelta > 0
                    ? 'text-[#16a34a]'
                    : match.eloDelta < 0
                      ? 'text-[#dc2626]'
                      : 'text-[var(--text-muted)]';

                return (
                  <div
                    key={match.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-card-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerAvatar
                        username={match.opponentName}
                        avatarColor={match.opponentAvatarColor}
                        avatarUrl={match.opponentAvatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display truncate text-xs font-bold text-[var(--text-main)] sm:text-sm">
                            {match.opponentName}
                          </span>
                          {match.opponentRating !== null && (
                            <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                              {match.opponentRating}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-2.5 w-2.5" />
                            {tc.label}
                          </span>
                          <span>·</span>
                          <span>
                            {match.myColor === 'white' ? 'Белые' : 'Чёрные'}
                          </span>
                          <span>·</span>
                          <span>{formatRelativeTimeRu(match.finishedAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={`font-display block text-xs font-bold ${outcomeColorClass}`}
                      >
                        {outcomeLabel}
                      </span>
                      {match.isRated ? (
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${deltaColorClass}`}
                        >
                          {deltaText} Elo
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          Дружеская
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
