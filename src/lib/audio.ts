/**
 * Sound module.
 *  - Sound effects are synthesised on the fly with the Web Audio API (no audio files).
 *  - Background music is an optional file at public/audio/bg-music.mp3, played in a soft loop.
 *    If the file is missing we detect it quietly and report it, without console errors.
 */

type OscType = OscillatorType;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxEnabled = true;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(compressor);
    compressor.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  return ctx;
}

/** Must be called from a user gesture once, so iOS/Safari allow audio. */
export function unlockAudio() {
  getContext();
}

export function setSfxEnabled(enabled: boolean) {
  sfxEnabled = enabled;
}

interface ToneOptions {
  freq: number;
  /** Seconds from now. */
  at?: number;
  duration?: number;
  type?: OscType;
  volume?: number;
  /** Glide to this frequency over the duration. */
  toFreq?: number;
  attack?: number;
}

function tone({
  freq,
  at = 0,
  duration = 0.25,
  type = 'sine',
  volume = 0.25,
  toFreq,
  attack = 0.01,
}: ToneOptions) {
  const ac = getContext();
  if (!ac || !master) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function play(fn: () => void) {
  if (!sfxEnabled) return;
  try {
    fn();
  } catch {
    /* audio is a nice-to-have – never break the game because of it */
  }
}

// Note frequencies (Hz)
const N = {
  C4: 261.63,
  E4: 329.63,
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
};

export const sfx = {
  /** Soft UI tick for buttons / chips. */
  tap: () => play(() => tone({ freq: 1200, duration: 0.05, type: 'triangle', volume: 0.06 })),

  /** Gentle "pin drop" when clicking the map. */
  pin: () =>
    play(() => {
      tone({ freq: 900, toFreq: 520, duration: 0.09, type: 'triangle', volume: 0.18 });
      tone({ freq: 260, at: 0.02, duration: 0.12, type: 'sine', volume: 0.12 });
    }),

  /** Bright major arpeggio for a bullseye / correct answer. */
  bullseye: () =>
    play(() => {
      [N.C5, N.E5, N.G5, N.C6].forEach((f, i) =>
        tone({ freq: f, at: i * 0.07, duration: 0.6 - i * 0.05, type: 'triangle', volume: 0.16 }),
      );
      tone({ freq: N.C4, duration: 0.7, type: 'sine', volume: 0.12 });
    }),

  /** Neutral two-note cue for a near guess. */
  close: () =>
    play(() => {
      tone({ freq: N.A4, duration: 0.22, type: 'sine', volume: 0.16 });
      tone({ freq: N.D5, at: 0.12, duration: 0.3, type: 'sine', volume: 0.14 });
    }),

  /** Soft, low, non-grating cue for a miss. */
  miss: () =>
    play(() => {
      tone({ freq: N.E4, toFreq: 220, duration: 0.45, type: 'sine', volume: 0.16, attack: 0.03 });
      tone({ freq: N.C4, toFreq: 196, at: 0.05, duration: 0.45, type: 'sine', volume: 0.08 });
    }),

  /** Short celebratory fanfare at the end of a round. */
  finish: () =>
    play(() => {
      const seq = [N.G4, N.C5, N.E5, N.G5];
      seq.forEach((f, i) =>
        tone({ freq: f, at: i * 0.12, duration: 0.18, type: 'triangle', volume: 0.15 }),
      );
      [N.C5, N.E5, N.G5, N.C6].forEach((f) =>
        tone({ freq: f, at: 0.5, duration: 1.1, type: 'triangle', volume: 0.1, attack: 0.04 }),
      );
      tone({ freq: N.C4, at: 0.5, duration: 1.2, type: 'sine', volume: 0.12 });
      tone({ freq: N.A5, at: 0.9, duration: 0.5, type: 'sine', volume: 0.05 });
    }),
};

/* ---------------- Background music ---------------- */

const MUSIC_URL = `${import.meta.env.BASE_URL}audio/bg-music.mp3`;
const MUSIC_VOLUME = 0.22;

let musicEl: HTMLAudioElement | null = null;
let musicAvailable: boolean | null = null;
let fadeTimer: number | undefined;

/**
 * Checks once whether the music file exists. We only do this when the user turns music on,
 * so a missing file never causes a request (or a console error) on page load.
 * Dev servers answer unknown paths with index.html, so we also check the content type.
 */
async function checkMusicAvailable(): Promise<boolean> {
  if (musicAvailable !== null) return musicAvailable;
  try {
    const res = await fetch(MUSIC_URL, { method: 'HEAD', cache: 'no-store' });
    const type = res.headers.get('content-type') ?? '';
    musicAvailable = res.ok && !type.includes('text/html');
  } catch {
    musicAvailable = false;
  }
  return musicAvailable;
}

function fadeTo(target: number, ms: number, onDone?: () => void) {
  if (!musicEl) return;
  window.clearInterval(fadeTimer);
  const el = musicEl;
  const steps = 20;
  const delta = (target - el.volume) / steps;
  let i = 0;
  fadeTimer = window.setInterval(() => {
    i++;
    el.volume = Math.min(1, Math.max(0, el.volume + delta));
    if (i >= steps) {
      window.clearInterval(fadeTimer);
      el.volume = target;
      onDone?.();
    }
  }, ms / steps);
}

export type MusicResult = 'playing' | 'stopped' | 'missing' | 'blocked';

export async function setMusicEnabled(enabled: boolean): Promise<MusicResult> {
  if (!enabled) {
    if (musicEl && !musicEl.paused) fadeTo(0, 500, () => musicEl?.pause());
    return 'stopped';
  }
  if (!(await checkMusicAvailable())) return 'missing';
  if (!musicEl) {
    musicEl = new Audio(MUSIC_URL);
    musicEl.loop = true;
    musicEl.preload = 'auto';
    musicEl.addEventListener('error', () => {
      musicAvailable = false;
    });
  }
  musicEl.volume = 0;
  try {
    await musicEl.play();
    fadeTo(MUSIC_VOLUME, 1200);
    return 'playing';
  } catch {
    return 'blocked';
  }
}
