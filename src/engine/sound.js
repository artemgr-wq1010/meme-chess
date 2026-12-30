import { EVENT_TYPES, GAME_STATUS } from './constants.js';
import { getSettings, updateSettings } from './settings.js';

export const SOUND_FILES = Object.freeze({
  move: '/sounds/move.mp3',
  capture: '/sounds/capture.mp3',
  ability: '/sounds/ability.mp3',
  meteor: '/sounds/meteor.mp3',
  cannon: '/sounds/cannon.mp3',
  brilliant: '/sounds/brilliant.mp3',
  win: '/sounds/win.mp3',
  illegal: '/sounds/illegal.mp3',
});

// Volume channel assignment:
// - 'moves': move, capture, illegal, low_time, countdown tick
// - 'effects': ability, meteor, cannon, brilliant, win
const MOVES_CHANNEL_SOUNDS = new Set([
  'move',
  'capture',
  'illegal',
  'low_time',
  'countdown',
]);

let audioCtx = null;
let noiseBufferCache = null;
let preloadStarted = false;

// Audio element cache for real MP3 files in public/sounds/
// Status map: 'loading' | 'ready' | 'missing'
const audioTemplateCache = new Map();
const audioStatusCache = new Map();

function getChannelVolumeScale(soundKey) {
  const settings = getSettings();
  const percent = MOVES_CHANNEL_SOUNDS.has(soundKey)
    ? settings.movesVolume
    : settings.effectsVolume;
  return Math.max(0, Math.min(1, Number(percent) / 100));
}

function getAudioContext(ignoreMute = false) {
  if ((!ignoreMute && !getSettings().soundEnabled) || typeof window === 'undefined') {
    return null;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return null;
  }

  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return audioCtx;
}

function createMasterOutput(ctx, volumeScale) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.0001, volumeScale), ctx.currentTime);
  master.connect(ctx.destination);
  return master;
}

function getNoiseBuffer(ctx) {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 1.0);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

/**
 * Probes and caches a real audio file from public/sounds/ once.
 * Guards against Vite SPA HTML fallbacks by verifying content-type is not HTML.
 */
function loadRealAudioFile(soundKey) {
  if (
    typeof window === 'undefined' ||
    typeof fetch !== 'function' ||
    typeof Audio === 'undefined'
  ) {
    audioStatusCache.set(soundKey, 'missing');
    return;
  }

  const url = SOUND_FILES[soundKey];
  if (!url || audioStatusCache.has(soundKey)) {
    return;
  }

  audioStatusCache.set(soundKey, 'loading');

  fetch(url, { method: 'HEAD' })
    .then((response) => {
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const isValidAudio =
        response.ok &&
        !contentType.includes('text/html') &&
        (contentType.includes('audio') ||
          contentType.includes('octet-stream') ||
          contentType === '');

      if (!isValidAudio) {
        audioStatusCache.set(soundKey, 'missing');
        return;
      }

      const audio = new Audio(url);
      audio.preload = 'auto';

      const handleReady = () => {
        audioTemplateCache.set(soundKey, audio);
        audioStatusCache.set(soundKey, 'ready');
      };

      const handleError = () => {
        audioStatusCache.set(soundKey, 'missing');
      };

      audio.addEventListener('canplaythrough', handleReady, { once: true });
      audio.addEventListener('error', handleError, { once: true });
      audio.load();
    })
    .catch(() => {
      audioStatusCache.set(soundKey, 'missing');
    });
}

function ensurePreloadStarted() {
  if (preloadStarted || typeof window === 'undefined') {
    return;
  }
  preloadStarted = true;
  for (const key of Object.keys(SOUND_FILES)) {
    loadRealAudioFile(key);
  }
}

/**
 * Plays a cached MP3 file with overlap support via cloneNode(true).
 * Returns true if a real cached audio file was played, false to trigger fallback.
 */
function tryPlayCachedAudio(soundKey, volumeScale) {
  ensurePreloadStarted();

  const status = audioStatusCache.get(soundKey);
  if (status !== 'ready') {
    return false;
  }

  const template = audioTemplateCache.get(soundKey);
  if (!template) {
    return false;
  }

  try {
    // Clone when overlapping rapid moves so playback never cuts off or stutters
    const instance =
      !template.paused && template.currentTime > 0
        ? template.cloneNode(true)
        : template;

    instance.volume = Math.max(0, Math.min(1, 0.85 * volumeScale));
    instance.currentTime = 0;
    const playPromise = instance.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Organic, tactile Web Audio API fallback synthesis (zero 8-bit beeps)
// ---------------------------------------------------------------------------

function playWoodenThud(ctx, output, startTime, {
  noiseDuration = 0.032,
  bandFreq = 720,
  bandQ = 1.6,
  lowpassFreq = 1550,
  noiseGain = 0.28,
  bodyStartFreq = 190,
  bodyEndFreq = 65,
  bodyDuration = 0.04,
  bodyGain = 0.24,
} = {}) {
  // 1. Short filtered wooden surface contact impulse (25-40ms)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(bandFreq, startTime);
  bandpass.Q.setValueAtTime(bandQ, startTime);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(lowpassFreq, startTime);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, startTime);
  nGain.gain.linearRampToValueAtTime(noiseGain, startTime + 0.003);
  nGain.gain.exponentialRampToValueAtTime(0.0001, startTime + noiseDuration);

  noise.connect(bandpass);
  bandpass.connect(lowpass);
  lowpass.connect(nGain);
  nGain.connect(output);
  noise.start(startTime);
  noise.stop(startTime + noiseDuration + 0.008);

  // 2. Tight damped low wooden body resonance (190 Hz -> 65 Hz)
  const body = ctx.createOscillator();
  body.type = 'sine';
  body.frequency.setValueAtTime(bodyStartFreq, startTime);
  body.frequency.exponentialRampToValueAtTime(bodyEndFreq, startTime + bodyDuration);

  const bGain = ctx.createGain();
  bGain.gain.setValueAtTime(0.0001, startTime);
  bGain.gain.linearRampToValueAtTime(bodyGain, startTime + 0.004);
  bGain.gain.exponentialRampToValueAtTime(0.0001, startTime + bodyDuration + 0.012);

  body.connect(bGain);
  bGain.connect(output);
  body.start(startTime);
  body.stop(startTime + bodyDuration + 0.02);
}

function synthMove(ctx, output) {
  playWoodenThud(ctx, output, ctx.currentTime, {
    noiseDuration: 0.032,
    bandFreq: 740,
    bandQ: 1.7,
    lowpassFreq: 1500,
    noiseGain: 0.26,
    bodyStartFreq: 190,
    bodyEndFreq: 65,
    bodyDuration: 0.038,
    bodyGain: 0.24,
  });
}

function synthCapture(ctx, output) {
  const now = ctx.currentTime;
  // First sharper wooden knock (displacing captured piece)
  playWoodenThud(ctx, output, now, {
    noiseDuration: 0.028,
    bandFreq: 1180,
    bandQ: 1.4,
    lowpassFreq: 2200,
    noiseGain: 0.34,
    bodyStartFreq: 235,
    bodyEndFreq: 82,
    bodyDuration: 0.032,
    bodyGain: 0.22,
  });
  // Second heavier wooden clack 34ms later (capturing piece landing)
  playWoodenThud(ctx, output, now + 0.034, {
    noiseDuration: 0.038,
    bandFreq: 680,
    bandQ: 1.6,
    lowpassFreq: 1650,
    noiseGain: 0.36,
    bodyStartFreq: 185,
    bodyEndFreq: 58,
    bodyDuration: 0.044,
    bodyGain: 0.3,
  });
}

function synthAbility(ctx, output) {
  const now = ctx.currentTime;

  // Dense soft air whoosh
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.1, now);
  filter.frequency.setValueAtTime(240, now);
  filter.frequency.exponentialRampToValueAtTime(1320, now + 0.11);
  filter.frequency.exponentialRampToValueAtTime(340, now + 0.26);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, now);
  nGain.gain.linearRampToValueAtTime(0.24, now + 0.07);
  nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(output);
  noise.start(now);
  noise.stop(now + 0.29);

  // Warm low bass accent
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(115, now + 0.02);
  sub.frequency.exponentialRampToValueAtTime(48, now + 0.24);

  const sGain = ctx.createGain();
  sGain.gain.setValueAtTime(0.0001, now + 0.02);
  sGain.gain.linearRampToValueAtTime(0.26, now + 0.045);
  sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

  sub.connect(sGain);
  sGain.connect(output);
  sub.start(now + 0.02);
  sub.stop(now + 0.28);
}

function synthMeteor(ctx, output) {
  const now = ctx.currentTime;

  // Deep muffled explosion sub-rumble
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(98, now);
  sub.frequency.exponentialRampToValueAtTime(27, now + 0.56);

  const sGain = ctx.createGain();
  sGain.gain.setValueAtTime(0.0001, now);
  sGain.gain.linearRampToValueAtTime(0.36, now + 0.025);
  sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

  sub.connect(sGain);
  sGain.connect(output);
  sub.start(now);
  sub.stop(now + 0.64);

  // Thick muffled lowpass rumble
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.setValueAtTime(0.85, now);
  lp.frequency.setValueAtTime(460, now);
  lp.frequency.exponentialRampToValueAtTime(82, now + 0.55);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, now);
  nGain.gain.linearRampToValueAtTime(0.34, now + 0.02);
  nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

  noise.connect(lp);
  lp.connect(nGain);
  nGain.connect(output);
  noise.start(now);
  noise.stop(now + 0.6);
}

function synthCannon(ctx, output) {
  const now = ctx.currentTime;

  // Pressurized pneumatic launch punch
  const punch = ctx.createOscillator();
  punch.type = 'sine';
  punch.frequency.setValueAtTime(165, now);
  punch.frequency.exponentialRampToValueAtTime(36, now + 0.28);

  const pGain = ctx.createGain();
  pGain.gain.setValueAtTime(0.0001, now);
  pGain.gain.linearRampToValueAtTime(0.34, now + 0.01);
  pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

  punch.connect(pGain);
  pGain.connect(output);
  punch.start(now);
  punch.stop(now + 0.32);

  // Rising air blast whoosh
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(0.9, now);
  bp.frequency.setValueAtTime(320, now);
  bp.frequency.exponentialRampToValueAtTime(1600, now + 0.14);
  bp.frequency.exponentialRampToValueAtTime(220, now + 0.34);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, now);
  nGain.gain.linearRampToValueAtTime(0.3, now + 0.018);
  nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(output);
  noise.start(now);
  noise.stop(now + 0.37);
}

function synthBrilliant(ctx, output) {
  const now = ctx.currentTime;
  const freqs = [392, 587.33]; // Warm muted G4 + D5 interval

  freqs.forEach((freq, idx) => {
    const start = now + idx * 0.055;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(output);
    osc.start(start);
    osc.stop(start + 0.36);
  });
}

function synthWin(ctx, output) {
  const now = ctx.currentTime;
  const chord = [261.63, 329.63, 392.0, 523.25]; // Warm damped C major marimba-like swell

  chord.forEach((freq, idx) => {
    const start = now + idx * 0.08;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, start);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.13, start + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.03, start);

    osc.connect(lp);
    harmonic.connect(hGain);
    hGain.connect(lp);
    lp.connect(gain);
    gain.connect(output);

    osc.start(start);
    harmonic.start(start);
    osc.stop(start + 0.44);
    harmonic.stop(start + 0.44);
  });
}

function synthIllegal(ctx, output) {
  const now = ctx.currentTime;
  // Heavy muted stone-block thud
  playWoodenThud(ctx, output, now, {
    noiseDuration: 0.04,
    bandFreq: 340,
    bandQ: 1.2,
    lowpassFreq: 680,
    noiseGain: 0.32,
    bodyStartFreq: 125,
    bodyEndFreq: 52,
    bodyDuration: 0.065,
    bodyGain: 0.3,
  });
  playWoodenThud(ctx, output, now + 0.075, {
    noiseDuration: 0.035,
    bandFreq: 280,
    bandQ: 1.2,
    lowpassFreq: 540,
    noiseGain: 0.22,
    bodyStartFreq: 105,
    bodyEndFreq: 46,
    bodyDuration: 0.06,
    bodyGain: 0.22,
  });
}

function synthLowTime(ctx, output) {
  const now = ctx.currentTime;
  // Gentle, muted double wooden knock (tactile, non-harsh low-time alert)
  playWoodenThud(ctx, output, now, {
    noiseDuration: 0.026,
    bandFreq: 640,
    bandQ: 2.0,
    lowpassFreq: 1150,
    noiseGain: 0.16,
    bodyStartFreq: 175,
    bodyEndFreq: 95,
    bodyDuration: 0.042,
    bodyGain: 0.16,
  });
  playWoodenThud(ctx, output, now + 0.125, {
    noiseDuration: 0.026,
    bandFreq: 760,
    bandQ: 2.0,
    lowpassFreq: 1250,
    noiseGain: 0.18,
    bodyStartFreq: 205,
    bodyEndFreq: 110,
    bodyDuration: 0.042,
    bodyGain: 0.18,
  });
}

const FALLBACK_SYNTHS = {
  move: synthMove,
  capture: synthCapture,
  ability: synthAbility,
  meteor: synthMeteor,
  cannon: synthCannon,
  brilliant: synthBrilliant,
  win: synthWin,
  illegal: synthIllegal,
  low_time: synthLowTime,
};

// ---------------------------------------------------------------------------
// Public Sound API (fully synchronized with settings.js)
// ---------------------------------------------------------------------------

export function isSoundEnabled() {
  return getSettings().soundEnabled;
}

export function setSoundEnabled(enabled) {
  const next = updateSettings({ soundEnabled: Boolean(enabled) });
  return next.soundEnabled;
}

export function toggleSound() {
  return setSoundEnabled(!isSoundEnabled());
}

export function playSound(soundKey, { ignoreMute = false } = {}) {
  if (!ignoreMute && !isSoundEnabled()) {
    return;
  }

  const volumeScale = getChannelVolumeScale(soundKey);
  if (volumeScale <= 0) {
    return;
  }

  if (tryPlayCachedAudio(soundKey, volumeScale)) {
    return;
  }

  const ctx = getAudioContext(ignoreMute);
  if (!ctx) {
    return;
  }

  const output = createMasterOutput(ctx, volumeScale);
  const synth = FALLBACK_SYNTHS[soundKey] ?? synthMove;
  synth(ctx, output);
}

export function playMoveSound() {
  playSound('move');
}

export function playCaptureSound() {
  playSound('capture');
}

export function playAbilitySound() {
  playSound('ability');
}

export function playMeteorSound() {
  playSound('meteor');
}

export function playCannonSound() {
  playSound('cannon');
}

export function playBrilliantSound() {
  playSound('brilliant');
}

export function playVictorySound() {
  playSound('win');
}

export function playIllegalSound() {
  playSound('illegal');
}

export function playLowTimeSound() {
  if (!isSoundEnabled()) {
    return;
  }
  const volumeScale = getChannelVolumeScale('low_time');
  if (volumeScale <= 0) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const output = createMasterOutput(ctx, volumeScale);
  synthLowTime(ctx, output);
}

/**
 * Muted wooden percussive tick for 3-2-1 countdown steps.
 */
export function playCountdownTickSound(step = 3) {
  if (!isSoundEnabled()) {
    return;
  }
  const volumeScale = getChannelVolumeScale('countdown');
  if (volumeScale <= 0) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  const output = createMasterOutput(ctx, volumeScale);
  const pitchMap = { 3: 170, 2: 205, 1: 245 };
  const startFreq = pitchMap[step] ?? 185;
  playWoodenThud(ctx, output, ctx.currentTime, {
    noiseDuration: 0.025,
    bandFreq: startFreq * 3.8,
    bandQ: 2.2,
    lowpassFreq: 1400,
    noiseGain: 0.16,
    bodyStartFreq: startFreq,
    bodyEndFreq: startFreq * 0.55,
    bodyDuration: 0.045,
    bodyGain: 0.18,
  });
}

/**
 * Plays the appropriate hybrid sound directly from gameState.lastEvent.
 */
export function playSoundForEvent(lastEvent, gameStatus) {
  if (!lastEvent || !isSoundEnabled()) {
    return;
  }

  if (
    gameStatus === GAME_STATUS.FINISHED ||
    gameStatus === GAME_STATUS.DRAW ||
    lastEvent.type === EVENT_TYPES.MERCY_DRAW
  ) {
    playVictorySound();
    return;
  }

  if (
    lastEvent.type === EVENT_TYPES.WALL_SELF_DESTRUCT ||
    lastEvent.type === EVENT_TYPES.DECOY_REVEALED ||
    lastEvent.type === EVENT_TYPES.SNAKE_TRAPPED
  ) {
    playIllegalSound();
    return;
  }

  if (lastEvent.type === EVENT_TYPES.PAWN_ESCAPE) {
    playBrilliantSound();
    return;
  }

  if (lastEvent.fx?.sound === 'brilliant') {
    playBrilliantSound();
    return;
  }

  if (lastEvent.type === EVENT_TYPES.ABILITY) {
    if (lastEvent.fx?.sound === 'meteor_impact' || lastEvent.abilityId === 'meteor') {
      playMeteorSound();
      return;
    }
    if (
      lastEvent.fx?.sound === 'gagarin_launch' ||
      lastEvent.abilityId === 'gagarin_cannon'
    ) {
      playCannonSound();
      return;
    }
    playAbilitySound();
    return;
  }

  if (lastEvent.type === EVENT_TYPES.CAPTURE) {
    playCaptureSound();
    return;
  }

  if (lastEvent.type === EVENT_TYPES.MOVE) {
    playMoveSound();
  }
}

// Preload existing real audio assets eagerly in browser so even move #1 uses cached MP3s
if (typeof window !== 'undefined') {
  ensurePreloadStarted();
}
