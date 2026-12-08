import type { Answer, GameMode, RoundLength, RoundSettings } from '../types';

/**
 * All persistence lives in localStorage – no server, no sign-up.
 * Every read is defensive so a corrupted / old value never crashes the app.
 */

const KEYS = {
  stats: 'eretz-quest:stats:v1',
  settings: 'eretz-quest:settings:v1',
  audio: 'eretz-quest:audio:v1',
  mapLayer: 'eretz-quest:map-layer:v1',
  overlays: 'eretz-quest:overlays:v1',
} as const;

export interface LocationRecord {
  /** Times asked. */
  seen: number;
  /** Times answered well (≤ 25 km / correct option). */
  ok: number;
}

export interface Stats {
  gamesPlayed: number;
  questionsAnswered: number;
  /** Best total score per `${mode}-${length}`. */
  bestScores: Record<string, number>;
  /** Best (lowest) average distance in a finished pinpoint round of ≥ 5 questions. */
  bestAvgKm: number | null;
  /** locationId → mistake weight. Places with weight > 0 feed the review round. */
  mistakes: Record<string, number>;
  perLocation: Record<string, LocationRecord>;
}

export interface AudioPrefs {
  sfx: boolean;
  music: boolean;
}

const MAX_MISTAKE_WEIGHT = 5;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked (private mode) – the game still works, just without persistence */
  }
}

export const emptyStats = (): Stats => ({
  gamesPlayed: 0,
  questionsAnswered: 0,
  bestScores: {},
  bestAvgKm: null,
  mistakes: {},
  perLocation: {},
});

export function loadStats(): Stats {
  const stored = read<Partial<Stats>>(KEYS.stats);
  return { ...emptyStats(), ...(stored ?? {}) };
}

export function saveStats(stats: Stats) {
  write(KEYS.stats, stats);
}

export function resetStats(): Stats {
  const fresh = emptyStats();
  saveStats(fresh);
  return fresh;
}

export const bestScoreKey = (mode: GameMode, length: RoundLength) => `${mode}-${length}`;

/** Updates per-location stats and the mistakes list after a single answer. */
export function recordAnswer(stats: Stats, answer: Answer): Stats {
  const id = answer.location.id;
  const prev = stats.perLocation[id] ?? { seen: 0, ok: 0 };
  const mistakes = { ...stats.mistakes };

  if (answer.correct) {
    // A good answer slowly "heals" a weak spot.
    if (mistakes[id]) {
      mistakes[id] -= 1;
      if (mistakes[id] <= 0) delete mistakes[id];
    }
  } else {
    mistakes[id] = Math.min(MAX_MISTAKE_WEIGHT, (mistakes[id] ?? 0) + 1);
  }

  return {
    ...stats,
    questionsAnswered: stats.questionsAnswered + 1,
    mistakes,
    perLocation: {
      ...stats.perLocation,
      [id]: { seen: prev.seen + 1, ok: prev.ok + (answer.correct ? 1 : 0) },
    },
  };
}

export interface RoundRecordResult {
  stats: Stats;
  previousBest: number | null;
  isNewBest: boolean;
}

export function recordRoundEnd(
  stats: Stats,
  settings: RoundSettings,
  totalScore: number,
  answeredCount: number,
  avgKm: number | null,
): RoundRecordResult {
  const key = bestScoreKey(settings.mode, settings.length);
  const previousBest = stats.bestScores[key] ?? null;
  const isNewBest = answeredCount > 0 && totalScore > (previousBest ?? 0);

  let bestAvgKm = stats.bestAvgKm;
  if (avgKm !== null && answeredCount >= 5 && (bestAvgKm === null || avgKm < bestAvgKm)) {
    bestAvgKm = avgKm;
  }

  const next: Stats = {
    ...stats,
    gamesPlayed: stats.gamesPlayed + (answeredCount > 0 ? 1 : 0),
    bestScores: isNewBest ? { ...stats.bestScores, [key]: totalScore } : stats.bestScores,
    bestAvgKm,
  };
  return { stats: next, previousBest, isNewBest };
}

/* ---------------- Settings & preferences ---------------- */

export function loadSettings(fallback: RoundSettings): RoundSettings {
  const stored = read<Partial<RoundSettings>>(KEYS.settings);
  if (!stored) return fallback;
  const merged = { ...fallback, ...stored };
  // Never restore an empty selection – it would make the round impossible.
  if (!Array.isArray(merged.categories) || merged.categories.length === 0) {
    merged.categories = fallback.categories;
  }
  if (!Array.isArray(merged.regions) || merged.regions.length === 0) {
    merged.regions = fallback.regions;
  }
  return merged;
}

export function saveSettings(settings: RoundSettings) {
  write(KEYS.settings, settings);
}

export function loadAudioPrefs(): AudioPrefs {
  // Music is always off on load: browsers block autoplay anyway, and the user asked for "off by default".
  const stored = read<Partial<AudioPrefs>>(KEYS.audio);
  return { sfx: stored?.sfx ?? true, music: false };
}

export function saveAudioPrefs(prefs: AudioPrefs) {
  write(KEYS.audio, prefs);
}

export function loadMapLayer(): string | null {
  return read<string>(KEYS.mapLayer);
}

export function saveMapLayer(id: string) {
  write(KEYS.mapLayer, id);
}

/* ---------------- Optional map layers ---------------- */

export type OverlayId = 'borders' | 'tribes' | 'streams';
export type OverlayPrefs = Record<OverlayId, boolean>;

export function loadOverlays(): OverlayPrefs {
  const stored = read<Partial<OverlayPrefs>>(KEYS.overlays);
  return { borders: !!stored?.borders, tribes: !!stored?.tribes, streams: !!stored?.streams };
}

export function saveOverlays(prefs: OverlayPrefs) {
  write(KEYS.overlays, prefs);
}
