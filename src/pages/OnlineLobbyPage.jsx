import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bot,
  Check,
  Clock,
  Copy,
  Edit3,
  Flame,
  Globe,
  Infinity as InfinityIcon,
  KeyRound,
  Layers,
  LayoutGrid,
  Link2,
  Loader2,
  Search,
  Shuffle,
  Swords,
  Timer,
  Trophy,
  Users,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  ABILITIES,
  ABILITY_TARGETING_LABELS,
  DECK_MODES,
  GAME_MODES,
  GAME_MODE_CONFIGS,
} from '../engine/index.js';
import {
  cancelPrivateRoom,
  cancelPrivateRoomBeacon,
  createPrivateRoom,
  findOrJoinMatch,
  formatOnlineError,
  getQueueCount,
  heartbeatMatchmaking,
  joinPrivateRoomByCode,
  leaveMatchmaking,
  leaveMatchmakingBeacon,
  pollMatchedGame,
  pollPrivateRoom,
  sanitizeRoomCodeInput,
  subscribeToMatchedGame,
  subscribeToPrivateRoom,
} from '../lib/onlineLobby.js';
import { ensureProfile } from '../lib/playerProfile.js';
import { isOnlineConfigured } from '../lib/supabase.js';
import { getPublicInviteBaseUrl } from '../config/version.js';
import { getAbilityIcon } from '../utils/abilityIcons.js';
import { getCategoryTheme } from '../utils/categoryTheme.js';
import {
  TIME_CONTROLS,
  getSavedTimeControlId,
  getTimeControlById,
  saveTimeControlId,
} from '../utils/timeControls.js';
import { usePlayerProfile } from '../utils/usePlayerProfile.js';
import {
  Button,
  CardPreviewBoard,
  PlayerAvatar,
  ProfileEditor,
} from '../components/index.js';

const DECK_SIZE = 4;
const ONLINE_DECK_STORAGE_KEY = 'meme_chess_online_deck_v1';
const RATED_TIME_CONTROLS = TIME_CONTROLS.filter((tc) => tc.id !== 'unlimited');
const MODE_ORDER = [GAME_MODES.TACTICS, GAME_MODES.CHAOS];

function loadSavedOnlineDeck() {
  const validIds = new Set(ABILITIES.map((a) => a.id));
  const required = Math.min(DECK_SIZE, ABILITIES.length);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(ONLINE_DECK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = [];
          for (const id of parsed) {
            if (validIds.has(id) && !valid.includes(id)) {
              valid.push(id);
            }
            if (valid.length === required) break;
          }
          if (valid.length === required) return valid;
        }
      }
    }
  } catch {
    // Ignore storage read error
  }
  return ABILITIES.slice(0, required).map((a) => a.id);
}

function saveOnlineDeck(deck) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ONLINE_DECK_STORAGE_KEY, JSON.stringify(deck));
    }
  } catch {
    // Ignore storage write error
  }
}

function pickRandomDeck() {
  const pool = ABILITIES.map((a) => a.id);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(DECK_SIZE, pool.length));
}

function formatElapsed(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function OnlineLobbyPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile, updateLocalProfile } = usePlayerProfile();

  const initialJoinCode = sanitizeRoomCodeInput(searchParams.get('join') || '');

  const [activeTab, setActiveTab] = useState(
    initialJoinCode ? 'friend' : 'quick'
  );
  const [editingProfile, setEditingProfile] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [syncWarning, setSyncWarning] = useState(null);

  // Match parameters
  const [quickTimeId, setQuickTimeId] = useState(() => {
    const saved = getSavedTimeControlId();
    return saved === 'unlimited' ? '3+2' : saved;
  });
  const [friendTimeId, setFriendTimeId] = useState(() =>
    getSavedTimeControlId()
  );
  const [energyMode, setEnergyMode] = useState(GAME_MODES.TACTICS);
  const [deckMode, setDeckMode] = useState(DECK_MODES.CUSTOM);
  const [selectedDeck, setSelectedDeck] = useState(loadSavedOnlineDeck);
  const [deckPickerOpen, setDeckPickerOpen] = useState(false);

  // Quick Play state
  const [isSearching, setIsSearching] = useState(false);
  const [startingSearch, setStartingSearch] = useState(false);
  const [searchElapsedSec, setSearchElapsedSec] = useState(0);
  const [queueCount, setQueueCount] = useState(null);
  const [quickError, setQuickError] = useState(null);

  // Private Room state
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [activeRoom, setActiveRoom] = useState(null);
  const [copiedType, setCopiedType] = useState(null); // 'code' | 'link' | null
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [friendError, setFriendError] = useState(null);

  // Refs for safe unmount & unload cleanup
  const isSearchingRef = useRef(false);
  const activeRoomRef = useRef(null);
  const matchedRef = useRef(false);
  const searchStartedAtIsoRef = useRef(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    isSearchingRef.current = isSearching;
  }, [isSearching]);

  useEffect(() => {
    activeRoomRef.current = activeRoom;
  }, [activeRoom]);

  // Sync URL ?join=CODE if user navigates while on /online
  useEffect(() => {
    const codeParam = sanitizeRoomCodeInput(searchParams.get('join') || '');
    if (codeParam) {
      setActiveTab('friend');
      setJoinCode(codeParam);
    }
  }, [searchParams]);

  // Ensure profile exists & fetch latest rating on mount
  useEffect(() => {
    if (!isOnlineConfigured) {
      return undefined;
    }
    let mounted = true;
    ensureProfile()
      .then(() => {
        if (mounted) setSyncWarning(null);
      })
      .catch((err) => {
        if (mounted) {
          setSyncWarning(formatOnlineError(err));
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Save deck whenever full
  const requiredDeckSize = Math.min(DECK_SIZE, ABILITIES.length);
  const isDeckComplete = selectedDeck.length === requiredDeckSize;
  const isDraftMode = deckMode === DECK_MODES.DRAFT;

  useEffect(() => {
    if (isDeckComplete) {
      saveOnlineDeck(selectedDeck);
    }
  }, [selectedDeck, isDeckComplete]);

  // Redirect helper when a match is found or joined
  const enterOnlineMatch = useCallback(
    (gameId) => {
      if (!gameId || matchedRef.current) {
        return;
      }
      matchedRef.current = true;
      isSearchingRef.current = false;
      activeRoomRef.current = null;
      setIsSearching(false);
      setActiveRoom(null);
      navigate(`/play?game=${encodeURIComponent(gameId)}`);
    },
    [navigate]
  );

  // Quick Play: Realtime listener + 3s fallback poll + 25s heartbeat + 1s timer
  useEffect(() => {
    if (!isSearching) {
      return undefined;
    }

    const playerId = profile.id;
    const startedIso =
      searchStartedAtIsoRef.current || new Date(Date.now() - 5000).toISOString();

    const unsubscribe = subscribeToMatchedGame(playerId, (gameRow) => {
      if (gameRow?.id) {
        enterOnlineMatch(gameRow.id);
      }
    });

    // Initial queue count
    getQueueCount().then((count) => {
      if (isSearchingRef.current && count !== null) {
        setQueueCount(count);
      }
    });

    const elapsedTimer = window.setInterval(() => {
      setSearchElapsedSec((prev) => prev + 1);
    }, 1000);

    const pollTimer = window.setInterval(async () => {
      if (!isSearchingRef.current || matchedRef.current) return;
      const [foundGame, count] = await Promise.all([
        pollMatchedGame(playerId, startedIso),
        getQueueCount(),
      ]);
      if (foundGame?.id) {
        enterOnlineMatch(foundGame.id);
        return;
      }
      if (isSearchingRef.current && count !== null) {
        setQueueCount(count);
      }
    }, 3000);

    const heartbeatTimer = window.setInterval(() => {
      if (!isSearchingRef.current || matchedRef.current) return;
      heartbeatMatchmaking(playerId).catch(() => {});
    }, 25_000);

    return () => {
      unsubscribe();
      window.clearInterval(elapsedTimer);
      window.clearInterval(pollTimer);
      window.clearInterval(heartbeatTimer);
    };
  }, [isSearching, profile.id, enterOnlineMatch]);

  // Private Room: Realtime listener + 3s fallback poll
  useEffect(() => {
    if (!activeRoom?.id) {
      return undefined;
    }

    const roomId = activeRoom.id;

    const handleRoomUpdate = (row) => {
      if (
        row &&
        (row.status === 'draft' || row.status === 'playing' || row.black_id)
      ) {
        enterOnlineMatch(row.id);
      }
    };

    const unsubscribe = subscribeToPrivateRoom(roomId, handleRoomUpdate);

    const pollTimer = window.setInterval(async () => {
      if (!activeRoomRef.current || matchedRef.current) return;
      const latest = await pollPrivateRoom(roomId);
      if (latest) {
        handleRoomUpdate(latest);
      }
    }, 3000);

    return () => {
      unsubscribe();
      window.clearInterval(pollTimer);
    };
  }, [activeRoom?.id, enterOnlineMatch]);

  // Tab close / refresh cleanup (keepalive fetch) & unmount cleanup
  useEffect(() => {
    const playerId = profile.id;

    function handlePageExit() {
      if (matchedRef.current) return;
      if (isSearchingRef.current) {
        leaveMatchmakingBeacon(playerId);
      }
      if (activeRoomRef.current?.id) {
        cancelPrivateRoomBeacon(activeRoomRef.current.id, playerId);
      }
    }

    window.addEventListener('pagehide', handlePageExit);
    window.addEventListener('beforeunload', handlePageExit);

    return () => {
      window.removeEventListener('pagehide', handlePageExit);
      window.removeEventListener('beforeunload', handlePageExit);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (!matchedRef.current) {
        if (isSearchingRef.current) {
          leaveMatchmaking(playerId).catch(() => {});
        }
        if (activeRoomRef.current?.id) {
          cancelPrivateRoom(activeRoomRef.current.id, playerId).catch(() => {});
        }
      }
    };
  }, [profile.id]);

  // Deck toggle helper
  function handleToggleCard(abilityId) {
    setSelectedDeck((prev) => {
      if (prev.includes(abilityId)) {
        return prev.filter((id) => id !== abilityId);
      }
      if (prev.length >= requiredDeckSize) {
        return prev;
      }
      return [...prev, abilityId];
    });
  }

  function handleRandomDeck() {
    setSelectedDeck(pickRandomDeck());
  }

  // Quick Play actions
  async function handleStartQuickSearch() {
    setQuickError(null);
    if (!isDraftMode && !isDeckComplete) {
      setQuickError(`Выберите ${requiredDeckSize} карты в колоду перед поиском.`);
      return;
    }

    setStartingSearch(true);
    matchedRef.current = false;
    try {
      const synced = await ensureProfile();
      saveTimeControlId(quickTimeId);
      searchStartedAtIsoRef.current = new Date(Date.now() - 5000).toISOString();

      const result = await findOrJoinMatch({
        playerId: synced.id,
        rating: synced.rating,
        timeControl: quickTimeId,
        energyMode,
        deckMode,
        deck: selectedDeck,
      });

      if (result.gameId) {
        enterOnlineMatch(result.gameId);
        return;
      }

      setSearchElapsedSec(0);
      setIsSearching(true);
    } catch (err) {
      setQuickError(formatOnlineError(err, 'Не удалось начать поиск игры'));
    } finally {
      setStartingSearch(false);
    }
  }

  async function handleCancelQuickSearch() {
    isSearchingRef.current = false;
    setIsSearching(false);
    setSearchElapsedSec(0);
    setQueueCount(null);
    try {
      await leaveMatchmaking(profile.id);
    } catch {
      // Ignore cancel cleanup errors
    }
  }

  // Private room actions
  async function handleCreatePrivateRoom() {
    setFriendError(null);
    if (!isDraftMode && !isDeckComplete) {
      setFriendError(
        `Выберите ${requiredDeckSize} карты в колоду перед созданием комнаты.`
      );
      return;
    }

    setCreatingRoom(true);
    matchedRef.current = false;
    try {
      const synced = await ensureProfile();
      saveTimeControlId(friendTimeId);

      const room = await createPrivateRoom({
        playerId: synced.id,
        timeControl: friendTimeId,
        energyMode,
        deckMode,
        deck: selectedDeck,
      });

      setActiveRoom(room);
    } catch (err) {
      setFriendError(formatOnlineError(err, 'Не удалось создать комнату'));
    } finally {
      setCreatingRoom(false);
    }
  }

  async function handleCancelPrivateRoom() {
    const roomToCancel = activeRoom;
    activeRoomRef.current = null;
    setActiveRoom(null);
    if (!roomToCancel?.id) return;
    try {
      await cancelPrivateRoom(roomToCancel.id, profile.id);
    } catch {
      // Ignore cancel errors
    }
  }

  async function handleJoinByCode(event) {
    if (event) event.preventDefault();
    setFriendError(null);

    const cleanCode = sanitizeRoomCodeInput(joinCode);
    if (cleanCode.length !== 4) {
      setFriendError('Введите 4-значный код комнаты');
      return;
    }
    if (!isDeckComplete) {
      setFriendError(
        `Соберите колоду из ${requiredDeckSize} карт перед входом в комнату.`
      );
      return;
    }

    setJoiningRoom(true);
    matchedRef.current = false;
    try {
      const synced = await ensureProfile();
      const gameId = await joinPrivateRoomByCode({
        code: cleanCode,
        playerId: synced.id,
        deck: selectedDeck,
      });

      if (searchParams.has('join')) {
        setSearchParams({}, { replace: true });
      }
      enterOnlineMatch(gameId);
    } catch (err) {
      setFriendError(formatOnlineError(err, 'Не удалось войти в комнату'));
    } finally {
      setJoiningRoom(false);
    }
  }

  async function handleCopyText(text, type) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedType(type);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedType(null);
      }, 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  async function handleSwitchTab(nextTab) {
    if (nextTab === activeTab) return;
    if (isSearching) {
      await handleCancelQuickSearch();
    }
    if (activeRoom) {
      await handleCancelPrivateRoom();
    }
    setActiveTab(nextTab);
  }

  const selectedDeckAbilities = useMemo(
    () =>
      selectedDeck
        .map((id) => ABILITIES.find((a) => a.id === id))
        .filter(Boolean),
    [selectedDeck]
  );

  const isLocked = isSearching || Boolean(activeRoom);
  const showFirstTimeOnboarding =
    !profile.isCustomUsername && !onboardingDismissed && !editingProfile;

  // Fallback when Supabase env vars are missing
  if (!isOnlineConfigured) {
    return (
      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-8">
        <div className="flex w-full flex-col items-center gap-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-6 text-center sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
            <WifiOff className="h-6 w-6" />
          </span>
          <div>
            <h1 className="font-display text-xl font-extrabold text-[var(--text-main)]">
              Онлайн временно не настроен
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Подключение к серверу мультиплеера отключено в текущей сборке. Офлайн-режимы, боты, задачи и разбор партий полностью доступны.
            </p>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <Button to="/play" variant="primary" size="md">
              <Bot className="h-4 w-4" />
              <span>Играть против бота</span>
            </Button>
            <Button to="/" variant="secondary" size="md">
              <span>На главную</span>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const activeTimeId = activeTab === 'quick' ? quickTimeId : friendTimeId;
  const activeTimeOptions =
    activeTab === 'quick' ? RATED_TIME_CONTROLS : TIME_CONTROLS;
  const activeTimeControl = getTimeControlById(activeTimeId);
  const activeModeConfig =
    GAME_MODE_CONFIGS[energyMode] ?? GAME_MODE_CONFIGS[GAME_MODES.TACTICS];
  const inviteUrl = activeRoom
    ? `${getPublicInviteBaseUrl()}/online?join=${activeRoom.room_code}`
    : '';

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 py-2">
      {/* Top Header + Profile Pill */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-main)] pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--accent)]">
            <Globe className="h-5 w-5" strokeWidth={2} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-3xl">
              Онлайн-лобби
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Рейтинговый поиск соперника или приватная комната по коду
            </p>
          </div>
        </div>

        {/* Profile quick card */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-2 sm:justify-start">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setEditingProfile((prev) => !prev)}
              aria-label="Редактировать профиль и аватар"
              className="shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <PlayerAvatar
                username={profile.username}
                avatarColor={profile.avatarColor}
                avatarUrl={profile.avatarUrl}
                size="sm"
              />
            </button>
            <div className="min-w-0">
              <span className="font-display block truncate text-sm font-bold text-[var(--text-main)]">
                {profile.username}
              </span>
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                <span className="font-bold text-[var(--accent)]">
                  {profile.rating}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span>
                  {profile.wins}В-{profile.losses}П-{profile.draws}Н
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingProfile((prev) => !prev)}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
          >
            {editingProfile ? (
              <>
                <X className="h-3.5 w-3.5" />
                <span>Закрыть</span>
              </>
            ) : (
              <>
                <Edit3 className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Ник</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sync notice if SQL tables not yet applied */}
      {syncWarning && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-3 text-xs text-[var(--text-secondary)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>{syncWarning}</span>
        </div>
      )}

      {/* First-time profile prompt OR inline profile editor */}
      {(showFirstTimeOnboarding || editingProfile) && (
        <ProfileEditor
          title={
            showFirstTimeOnboarding
              ? 'Выберите ник перед игрой онлайн'
              : 'Редактирование профиля'
          }
          subtitle={
            showFirstTimeOnboarding
              ? 'Регистрация не нужна — профиль привязан к вашему браузеру.'
              : 'Ник и цвет аватара обновятся сразу в профиле и таблице рейтинга.'
          }
          submitLabel="Сохранить"
          showStats={false}
          cancelLabel={showFirstTimeOnboarding ? 'Позже' : 'Отмена'}
          onSaved={() => {
            setEditingProfile(false);
            setOnboardingDismissed(true);
          }}
          onCancel={() => {
            if (showFirstTimeOnboarding) {
              updateLocalProfile({ isCustomUsername: true });
              setOnboardingDismissed(true);
            }
            setEditingProfile(false);
          }}
        />
      )}

      {/* Main 2-tab switcher: Quick Play vs Play with Friend */}
      <div
        role="tablist"
        aria-label="Режим онлайн-игры"
        className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'quick'}
          onClick={() => handleSwitchTab('quick')}
          className={[
            'font-display flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-bold transition-colors',
            activeTab === 'quick'
              ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-main)]',
          ].join(' ')}
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="truncate">Поиск игры</span>
          <span
            className={[
              'hidden rounded px-1.5 py-0.5 font-mono text-[10px] font-bold sm:inline',
              activeTab === 'quick'
                ? 'bg-black/15 text-[var(--accent-text)]'
                : 'bg-[var(--bg-card)] text-[var(--text-muted)]',
            ].join(' ')}
          >
            Рейтинг
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'friend'}
          onClick={() => handleSwitchTab('friend')}
          className={[
            'font-display flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-bold transition-colors',
            activeTab === 'friend'
              ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-main)]',
          ].join(' ')}
        >
          <Users className="h-4 w-4 shrink-0" />
          <span className="truncate">Играть с другом</span>
          <span
            className={[
              'hidden rounded px-1.5 py-0.5 font-mono text-[10px] font-bold sm:inline',
              activeTab === 'friend'
                ? 'bg-black/15 text-[var(--accent-text)]'
                : 'bg-[var(--bg-card)] text-[var(--text-muted)]',
            ].join(' ')}
          >
            По коду
          </span>
        </button>
      </div>

      {/* TAB 1: QUICK PLAY (RATED) */}
      {activeTab === 'quick' && (
        <div className="flex flex-col gap-5">
          {isSearching ? (
            <div className="flex flex-col items-center gap-5 rounded-xl border border-[var(--accent)] bg-[var(--bg-card)] p-6 text-center sm:p-8">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]">
                <Loader2 className="h-7 w-7 animate-spin" />
              </div>

              <div>
                <h2 className="font-display text-xl font-extrabold text-[var(--text-main)]">
                  Поиск соперника...
                </h2>
                <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[var(--accent)]">
                  {formatElapsed(searchElapsedSec)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 font-semibold text-[var(--text-main)]">
                  <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Рейтинговая
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 font-semibold text-[var(--text-main)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {activeTimeControl.label}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 font-semibold text-[var(--text-main)]">
                  {energyMode === GAME_MODES.CHAOS ? (
                    <Flame className="h-3.5 w-3.5 text-[var(--accent)]" />
                  ) : (
                    <Swords className="h-3.5 w-3.5 text-[var(--accent)]" />
                  )}
                  {activeModeConfig.name}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2.5 py-1 font-semibold text-[var(--text-main)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {isDraftMode ? 'Драфт' : 'Своя колода'}
                </span>
              </div>

              {queueCount !== null && (
                <p className="font-mono text-xs text-[var(--text-muted)]">
                  Сейчас в поиске: {queueCount}
                </p>
              )}

              <Button
                variant="secondary"
                size="md"
                onClick={handleCancelQuickSearch}
                className="min-w-[180px]"
              >
                <X className="h-4 w-4" />
                <span>Отмена</span>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-6">
              {/* Time Control (1+0, 3+2, 5+0) */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]">
                    Контроль времени
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    Рейтинг Elo (K=32)
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {activeTimeOptions.map((tc) => {
                    const isSelected = tc.id === quickTimeId;
                    const TimeIcon =
                      tc.id === '1+0'
                        ? Zap
                        : tc.id === '3+2'
                          ? Clock
                          : Timer;

                    return (
                      <button
                        key={tc.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setQuickTimeId(tc.id)}
                        className={[
                          'flex cursor-pointer flex-col items-start gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors sm:flex-row sm:items-center sm:gap-3',
                          isSelected
                            ? 'ui-accent-glow-sm border-[var(--accent)] bg-[var(--bg-elevated)]'
                            : 'border-[var(--border-main)] bg-[var(--bg-sidebar)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                        ].join(' ')}
                      >
                        <TimeIcon
                          className={`h-4 w-4 shrink-0 ${
                            isSelected
                              ? 'text-[var(--accent)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="font-display block text-sm font-bold text-[var(--text-main)]">
                            {tc.label}
                          </span>
                          <span className="block truncate font-mono text-[10px] text-[var(--text-muted)]">
                            {tc.category}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Energy Mode */}
              <div className="flex flex-col gap-2">
                <span className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]">
                  Режим энергии
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {MODE_ORDER.map((id) => {
                    const cfg = GAME_MODE_CONFIGS[id];
                    const isSelected = energyMode === id;
                    const Icon = id === GAME_MODES.CHAOS ? Flame : Swords;

                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setEnergyMode(id)}
                        className={[
                          'flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                            : 'border-[var(--border-main)] bg-[var(--bg-sidebar)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                        ].join(' ')}
                      >
                        <Icon
                          className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${
                            isSelected
                              ? 'text-[var(--accent)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-[var(--text-main)]">
                              {cfg.name}
                            </span>
                            {isSelected && (
                              <Check
                                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                                strokeWidth={2.5}
                              />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {cfg.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Deck Mode & Summary */}
              <OnlineDeckSection
                deckMode={deckMode}
                onChangeDeckMode={setDeckMode}
                selectedDeck={selectedDeck}
                selectedDeckAbilities={selectedDeckAbilities}
                requiredDeckSize={requiredDeckSize}
                deckPickerOpen={deckPickerOpen}
                onToggleDeckPicker={() => setDeckPickerOpen((prev) => !prev)}
                onToggleCard={handleToggleCard}
                onRandomDeck={handleRandomDeck}
              />

              {quickError && (
                <p
                  role="alert"
                  className="flex items-center gap-2 rounded-md border border-[#d9534f]/50 bg-[#d9534f]/10 px-3 py-2 text-xs text-[var(--text-main)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#d9534f]" />
                  <span>{quickError}</span>
                </p>
              )}

              {/* Search CTA */}
              <div className="flex flex-col items-stretch justify-between gap-3 border-t border-[var(--border-main)] pt-4 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-[var(--text-secondary)]">
                  <span className="text-[var(--text-main)]">
                    {activeTimeControl.label}
                  </span>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--text-main)]">
                    {activeModeConfig.name}
                  </span>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--accent)]">
                    {isDraftMode
                      ? 'Драфт'
                      : `Колода ${selectedDeck.length}/${requiredDeckSize}`}
                  </span>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  disabled={
                    startingSearch || (!isDraftMode && !isDeckComplete)
                  }
                  onClick={handleStartQuickSearch}
                  className="min-h-[46px] sm:min-w-[220px]"
                >
                  {startingSearch ? (
                    <>
                      <Loader2 className="h-4.5 w-4.5 animate-spin" />
                      <span>Подключение...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4.5 w-4.5" />
                      <span>Найти соперника</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PLAY WITH FRIEND (PRIVATE ROOM, UNRATED) */}
      {activeTab === 'friend' && (
        <div className="flex flex-col gap-5">
          {activeRoom ? (
            <div className="flex flex-col items-center gap-5 rounded-xl border border-[var(--accent)] bg-[var(--bg-card)] p-6 text-center sm:p-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                <span>Ждём соперника...</span>
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  Код комнаты
                </span>
                <div className="font-mono mt-2 inline-flex items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-6 py-3 text-4xl font-extrabold tracking-[0.3em] text-[var(--text-main)] select-all sm:text-5xl">
                  {activeRoom.room_code}
                </div>
              </div>

              <div className="flex w-full max-w-md flex-col gap-2.5 sm:flex-row">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => handleCopyText(activeRoom.room_code, 'code')}
                  className="flex-1"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Код скопирован</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Копировать код</span>
                    </>
                  )}
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => handleCopyText(inviteUrl, 'link')}
                  className="flex-1"
                >
                  {copiedType === 'link' ? (
                    <>
                      <Check className="h-4 w-4 text-[var(--accent)]" />
                      <span>Ссылка скопирована</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4 text-[var(--accent)]" />
                      <span>Копировать ссылку</span>
                    </>
                  )}
                </Button>
              </div>

              <p className="max-w-md text-xs text-[var(--text-muted)]">
                Отправьте код или ссылку другу — как только он войдёт, вы оба сразу перейдёте к партии.
              </p>

              <Button
                variant="secondary"
                size="sm"
                onClick={handleCancelPrivateRoom}
              >
                <X className="h-3.5 w-3.5" />
                <span>Отменить комнату</span>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(290px,360px)]">
              {/* Left: Create Room */}
              <div className="flex flex-col gap-5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[var(--text-main)]">
                    Создать приватную комнату
                  </h2>
                  <span className="rounded border border-[var(--border-main)] bg-[var(--bg-sidebar)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                    Без рейтинга
                  </span>
                </div>

                {/* Time control (including unlimited) */}
                <div className="flex flex-col gap-2">
                  <span className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]">
                    Контроль времени
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {TIME_CONTROLS.map((tc) => {
                      const isSelected = tc.id === friendTimeId;
                      const TimeIcon =
                        tc.id === '1+0'
                          ? Zap
                          : tc.id === '3+2'
                            ? Clock
                            : tc.id === '5+0'
                              ? Timer
                              : InfinityIcon;

                      return (
                        <button
                          key={tc.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setFriendTimeId(tc.id)}
                          className={[
                            'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors',
                            isSelected
                              ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-main)] bg-[var(--bg-sidebar)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                          ].join(' ')}
                        >
                          <TimeIcon
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          />
                          <span className="font-display truncate text-xs font-bold text-[var(--text-main)]">
                            {tc.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Energy Mode */}
                <div className="flex flex-col gap-2">
                  <span className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]">
                    Режим энергии
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {MODE_ORDER.map((id) => {
                      const cfg = GAME_MODE_CONFIGS[id];
                      const isSelected = energyMode === id;
                      const Icon = id === GAME_MODES.CHAOS ? Flame : Swords;

                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setEnergyMode(id)}
                          className={[
                            'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors',
                            isSelected
                              ? 'border-[var(--accent)] bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-main)] bg-[var(--bg-sidebar)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]',
                          ].join(' ')}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isSelected
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          />
                          <span className="font-display truncate text-sm font-bold text-[var(--text-main)]">
                            {cfg.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Deck section */}
                <OnlineDeckSection
                  deckMode={deckMode}
                  onChangeDeckMode={setDeckMode}
                  selectedDeck={selectedDeck}
                  selectedDeckAbilities={selectedDeckAbilities}
                  requiredDeckSize={requiredDeckSize}
                  deckPickerOpen={deckPickerOpen}
                  onToggleDeckPicker={() => setDeckPickerOpen((prev) => !prev)}
                  onToggleCard={handleToggleCard}
                  onRandomDeck={handleRandomDeck}
                />

                <div className="border-t border-[var(--border-main)] pt-4">
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={
                      creatingRoom || (!isDraftMode && !isDeckComplete)
                    }
                    onClick={handleCreatePrivateRoom}
                    className="min-h-[46px] w-full"
                  >
                    {creatingRoom ? (
                      <>
                        <Loader2 className="h-4.5 w-4.5 animate-spin" />
                        <span>Создание комнаты...</span>
                      </>
                    ) : (
                      <>
                        <Users className="h-4.5 w-4.5" />
                        <span>Создать комнату</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Right: Join by 4-char Code */}
              <form
                onSubmit={handleJoinByCode}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-6"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4.5 w-4.5 text-[var(--accent)]" />
                    <h2 className="font-display text-base font-bold text-[var(--text-main)]">
                      Войти по коду
                    </h2>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Введите 4-значный код комнаты, который прислал друг. Если комната настроена на «Свою колоду», в бой пойдёт ваша выбранная четвёрка карт.
                  </p>

                  <div className="mt-1">
                    <label
                      htmlFor="join-room-code-input"
                      className="sr-only"
                    >
                      Код комнаты
                    </label>
                    <input
                      id="join-room-code-input"
                      type="text"
                      inputMode="text"
                      autoCapitalize="characters"
                      autoComplete="off"
                      maxLength={4}
                      value={joinCode}
                      onChange={(event) => {
                        setJoinCode(sanitizeRoomCodeInput(event.target.value));
                        setFriendError(null);
                      }}
                      placeholder="K7M4"
                      className="font-mono h-14 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] px-4 text-center text-2xl font-extrabold tracking-[0.35em] text-[var(--text-main)] uppercase placeholder:tracking-[0.25em] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>

                {friendError && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-[#d9534f]/50 bg-[#d9534f]/10 px-3 py-2 text-xs text-[var(--text-main)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#d9534f]" />
                    <span>{friendError}</span>
                  </p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={
                    joiningRoom ||
                    joinCode.length !== 4 ||
                    !isDeckComplete ||
                    isLocked
                  }
                  className="min-h-[46px] w-full"
                >
                  {joiningRoom ? (
                    <>
                      <Loader2 className="h-4.5 w-4.5 animate-spin" />
                      <span>Входим...</span>
                    </>
                  ) : (
                    <span>Войти в комнату</span>
                  )}
                </Button>
              </form>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function OnlineDeckSection({
  deckMode,
  onChangeDeckMode,
  selectedDeck,
  selectedDeckAbilities,
  requiredDeckSize,
  deckPickerOpen,
  onToggleDeckPicker,
  onToggleCard,
  onRandomDeck,
}) {
  const isDraftMode = deckMode === DECK_MODES.DRAFT;
  const isDeckFull = selectedDeck.length >= requiredDeckSize;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xs font-bold tracking-wide text-[var(--text-secondary)]">
            Колода
          </span>

          <div
            role="tablist"
            aria-label="Режим колоды"
            className="inline-flex rounded-md border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isDraftMode}
              onClick={() => onChangeDeckMode(DECK_MODES.CUSTOM)}
              className={[
                'font-display inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold transition-colors',
                !isDraftMode
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]',
              ].join(' ')}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Своя (4 из {ABILITIES.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isDraftMode}
              onClick={() => onChangeDeckMode(DECK_MODES.DRAFT)}
              className={[
                'font-display inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold transition-colors',
                isDraftMode
                  ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]',
              ].join(' ')}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Драфт</span>
            </button>
          </div>
        </div>

        {!isDraftMode && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRandomDeck}
              className="font-display inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated-hover)]"
            >
              <Shuffle className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Случайные 4</span>
            </button>
            <button
              type="button"
              onClick={onToggleDeckPicker}
              className="font-display inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-2.5 text-xs font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)]"
            >
              <span>{deckPickerOpen ? 'Свернуть выбор' : 'Изменить карты'}</span>
            </button>
          </div>
        )}
      </div>

      {isDraftMode ? (
        <div className="flex items-start gap-3 rounded-lg border border-[var(--border-main)] bg-[var(--bg-sidebar)] p-3.5">
          <Layers className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[var(--accent)]" />
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Оба игрока по очереди выберут 4 карты из случайных пар перед началом партии (взятую оставляешь себе, вторую отдаёшь сопернику).
          </p>
        </div>
      ) : (
        <>
          {/* Compact 4-card active deck preview strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Array.from({ length: requiredDeckSize }, (_, slotIdx) => {
              const ability = selectedDeckAbilities[slotIdx] ?? null;
              if (!ability) {
                return (
                  <button
                    key={`empty-${slotIdx}`}
                    type="button"
                    onClick={() => {
                      if (!deckPickerOpen) onToggleDeckPicker();
                    }}
                    className="flex h-12 cursor-pointer items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-sidebar)] text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--accent)]"
                  >
                    Слот #{slotIdx + 1}
                  </button>
                );
              }
              const Icon = getAbilityIcon(ability);
              const cat = getCategoryTheme(ability.category);

              return (
                <button
                  key={ability.id}
                  type="button"
                  onClick={() => onToggleCard(ability.id)}
                  title="Нажмите, чтобы убрать карту из колоды"
                  className="group relative flex h-12 cursor-pointer items-center gap-2 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-2.5 text-left transition-colors hover:border-[#d9534f]"
                >
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: cat.accent }}
                    className="absolute inset-x-0 top-0 h-[2.5px]"
                  />
                  <Icon className="h-4 w-4 shrink-0 text-[var(--text-main)]" />
                  <span className="font-display min-w-0 flex-1 truncate text-xs font-bold text-[var(--text-main)]">
                    {ability.name}
                  </span>
                  <span className="font-mono shrink-0 text-xs font-bold text-[var(--accent)]">
                    {ability.cost}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Expandable full 15-card picker */}
          {(deckPickerOpen || !isDeckFull) && (
            <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-3 lg:grid-cols-4">
              {ABILITIES.map((ability) => {
                const selectionIndex = selectedDeck.indexOf(ability.id);
                const isSelected = selectionIndex !== -1;
                const isCardLocked = !isSelected && isDeckFull;
                const Icon = getAbilityIcon(ability);
                const cat = getCategoryTheme(ability.category);
                const targetingLabel =
                  ABILITY_TARGETING_LABELS[ability.targeting] ?? ability.targeting;

                return (
                  <button
                    key={ability.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isCardLocked}
                    onClick={() => onToggleCard(ability.id)}
                    style={{ backgroundImage: isCardLocked ? undefined : cat.tint }}
                    className={[
                      'group relative flex flex-col justify-between overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]',
                      isSelected
                        ? 'ui-accent-glow-sm cursor-pointer border-[var(--accent)] bg-[var(--bg-elevated)]'
                        : isCardLocked
                          ? 'cursor-not-allowed border-[var(--border-main)] bg-[var(--bg-card-disabled)] opacity-60'
                          : 'cursor-pointer border-[var(--border-main)] bg-[var(--bg-sidebar)] hover:border-[var(--border-strong)]',
                    ].join(' ')}
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: cat.accent }}
                      className="ui-card-topbar absolute inset-x-0 top-0 z-20 h-[3px]"
                    />

                    <div className="relative p-2 pb-0">
                      <CardPreviewBoard
                        ability={ability}
                        fadeBottom
                        interactiveHover={!isCardLocked}
                      />

                      {isSelected && (
                        <span className="font-display absolute top-3 left-3 z-20 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--accent-text)] shadow">
                          #{selectionIndex + 1}
                        </span>
                      )}

                      <span className="font-display absolute top-3 right-3 z-20 inline-flex items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[var(--text-main)] shadow">
                        {ability.cost}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5 pt-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-main)]" />
                          <span className="font-display truncate text-xs font-bold text-[var(--text-main)]">
                            {ability.name}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
                          {ability.description}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {cat.label} · {targetingLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
