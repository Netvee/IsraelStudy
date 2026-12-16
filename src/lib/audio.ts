/**
 * Sound module.
 *  - Sound effects are synthesised on the fly with the Web Audio API (no audio files).
 *  - Background music: four original themes in public/audio/music/, crossfaded by app area.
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
/*
 * One theme per part of the app (original chiptune, CC0 – see scripts/music/).
 * Moving to another part crossfades to its theme, and each theme resumes where it left off.
 * The files are streamed (HTMLAudioElement) but routed through Web Audio gain nodes,
 * because iOS ignores element.volume – the gain node is what makes the fades work everywhere.
 */

export type MusicZone = 'home' | 'hills' | 'temple' | 'turbo';

const beats = (bars: number, bpm: number) => (bars * 4 * 60) / bpm;
const TRACKS: Record<MusicZone, { file: string; loop: number }> = {
  home: { file: 'a-new-path.mp3', loop: beats(72, 124) },
  hills: { file: 'hills-of-galilee.mp3', loop: beats(68, 120) },
  temple: { file: 'temple-of-the-ancients.mp3', loop: beats(60, 96) },
  turbo: { file: 'turbo-trail.mp3', loop: beats(72, 150) },
};
const MUSIC_VOLUME = 0.3;
const CROSSFADE_S = 2.5;

interface Channel {
  el: HTMLAudioElement;
  gain: GainNode | null;
  loop: number;
  stopTimer?: number;
}
const channels = new Map<MusicZone, Channel>();
let musicOn = false;
let zone: MusicZone = 'home';
let loopTimer: number | undefined;

function channel(z: MusicZone): Channel {
  let ch = channels.get(z);
  if (ch) return ch;
  const el = new Audio(`${import.meta.env.BASE_URL}audio/music/${TRACKS[z].file}`);
  el.preload = 'auto';
  // Each file ends with a short copy of its own start, so jumping back by exactly one loop is seamless.
  el.addEventListener('ended', () => {
    el.currentTime = 0;
    if (musicOn && z === zone) void el.play().catch(() => {});
  });
  const ac = getContext();
  let gain: GainNode | null = null;
  if (ac) {
    try {
      gain = ac.createGain();
      gain.gain.value = 0;
      ac.createMediaElementSource(el).connect(gain);
      gain.connect(ac.destination);
    } catch {
      gain = null;
    }
  }
  if (!gain) el.volume = 0;
  ch = { el, gain, loop: TRACKS[z].loop };
  channels.set(z, ch);
  return ch;
}

/** Fades a channel to `to` over `secs`; pauses it once silent so it keeps its place for next time. */
function fade(ch: Channel, to: number, secs: number) {
  const ac = ctx;
  if (ch.gain && ac) {
    const g = ch.gain.gain;
    const now = ac.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(to, now + secs);
  } else {
    ch.el.volume = to;
  }
  window.clearTimeout(ch.stopTimer);
  if (to === 0) ch.stopTimer = window.setTimeout(() => ch.el.pause(), secs * 1000 + 100);
}

function watchLoops() {
  window.clearInterval(loopTimer);
  loopTimer = window.setInterval(() => {
    for (const ch of channels.values()) {
      if (!ch.el.paused && ch.el.currentTime >= ch.loop) ch.el.currentTime -= ch.loop;
    }
  }, 150);
}

async function startZone(z: MusicZone, secs: number): Promise<boolean> {
  const ch = channel(z);
  try {
    await ch.el.play();
  } catch {
    return false;
  }
  fade(ch, MUSIC_VOLUME, secs);
  for (const [other, och] of channels) if (other !== z && !och.el.paused) fade(och, 0, secs);
  watchLoops();
  return true;
}

export type MusicResult = 'playing' | 'stopped' | 'blocked';

export async function setMusicEnabled(enabled: boolean): Promise<MusicResult> {
  if (!enabled) {
    musicOn = false;
    for (const ch of channels.values()) if (!ch.el.paused) fade(ch, 0, 0.6);
    window.clearInterval(loopTimer);
    return 'stopped';
  }
  getContext();
  musicOn = true;
  if (await startZone(zone, 1.5)) return 'playing';
  musicOn = false;
  return 'blocked';
}

/** Tells the music which part of the app is on screen; crossfades if that changes the theme. */
export function setMusicZone(z: MusicZone) {
  if (z === zone) return;
  zone = z;
  if (musicOn) void startZone(z, CROSSFADE_S);
}

// Don't keep playing from a phone's pocket: pause in the background, resume on return.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!musicOn) return;
    const ch = channels.get(zone);
    if (!ch) return;
    if (document.hidden) ch.el.pause();
    else void ch.el.play().catch(() => {});
  });
}
