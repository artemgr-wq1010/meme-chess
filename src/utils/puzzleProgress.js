const PUZZLE_PROGRESS_KEY = 'meme_chess_puzzle_progress';
const PUZZLE_PROGRESS_EVENT = 'meme_chess_puzzle_progress_change';

export function loadPuzzleProgress() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PUZZLE_PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed;
        }
      }
    }
  } catch {
    // Ignore corrupted storage
  }
  return {};
}

export function savePuzzleSolved(puzzleId, usedHint) {
  const current = loadPuzzleProgress();
  const prev = current[puzzleId];

  // Upgrade usedHint -> false if user solves cleanly later; never downgrade a clean solve
  const nextUsedHint =
    prev?.solved && prev.usedHint === false ? false : Boolean(usedHint);

  const next = {
    ...current,
    [puzzleId]: {
      solved: true,
      usedHint: nextUsedHint,
    },
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PUZZLE_PROGRESS_KEY, JSON.stringify(next));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(PUZZLE_PROGRESS_EVENT, { detail: next })
      );
    }
  } catch {
    // Ignore storage quota / restriction
  }

  return next;
}

export function resetPuzzleProgress() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(PUZZLE_PROGRESS_KEY);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(PUZZLE_PROGRESS_EVENT, { detail: {} })
      );
    }
  } catch {
    // Ignore storage restriction
  }
  return {};
}

export function subscribePuzzleProgress(listener) {
  if (typeof window === 'undefined' || typeof listener !== 'function') {
    return () => {};
  }
  const handleCustom = (event) => {
    listener(event?.detail ?? loadPuzzleProgress());
  };
  const handleStorage = (event) => {
    if (event.key === PUZZLE_PROGRESS_KEY) {
      listener(loadPuzzleProgress());
    }
  };
  window.addEventListener(PUZZLE_PROGRESS_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(PUZZLE_PROGRESS_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
