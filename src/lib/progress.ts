/**
 * Learning progress: which lessons are done, which places are learned, and when each place is
 * due for review (a small Leitner-box spaced-repetition scheme). Stored in localStorage only.
 */

const KEY = 'eretz-quest:progress:v1';
const DAY = 24 * 60 * 60 * 1000;

/** Days until the next review after reaching box n (index = box). */
const INTERVALS = [0, 1, 3, 7, 16, 35, 70];
export const MAX_BOX = INTERVALS.length - 1;
/** From this box on a place counts as "mastered". */
export const MASTERED_BOX = 4;

export interface PlaceProgress {
  box: number;
  /** Timestamp (ms) – the place is due for review from this moment. */
  due: number;
  learnedAt: number;
}

export interface Progress {
  places: Record<string, PlaceProgress>;
  lessonsDone: string[];
  streak: { day: string; count: number } | null;
}

export const emptyProgress = (): Progress => ({ places: {}, lessonsDone: [], streak: null });

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      places: p.places && typeof p.places === 'object' ? p.places : {},
      lessonsDone: Array.isArray(p.lessonsDone) ? p.lessonsDone : [],
      streak: p.streak ?? null,
    };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode / full storage – progress just isn't kept */
  }
}

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
/** Reviews become due at the start of the day, so "tomorrow" means tomorrow morning. */
const dueAfterDays = (now: number, days: number) => (days === 0 ? now : startOfDay(now) + days * DAY);
const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

function touchStreak(p: Progress, now: number): Progress['streak'] {
  const today = dayKey(now);
  if (p.streak?.day === today) return p.streak;
  const yesterday = dayKey(now - DAY);
  return { day: today, count: p.streak?.day === yesterday ? p.streak.count + 1 : 1 };
}

/** Current streak in days (0 if the last study day was before yesterday). */
export function currentStreak(p: Progress, now = Date.now()): number {
  if (!p.streak) return 0;
  return p.streak.day === dayKey(now) || p.streak.day === dayKey(now - DAY) ? p.streak.count : 0;
}

export function completeLesson(p: Progress, lessonId: string, placeIds: string[], now = Date.now()): Progress {
  const places = { ...p.places };
  for (const id of placeIds) {
    if (!places[id]) places[id] = { box: 1, due: dueAfterDays(now, INTERVALS[1]), learnedAt: now };
  }
  return {
    places,
    lessonsDone: p.lessonsDone.includes(lessonId) ? p.lessonsDone : [...p.lessonsDone, lessonId],
    streak: touchStreak(p, now),
  };
}

/** Result of a review question. A wrong answer sends the place back to box 1. */
export function recordReview(p: Progress, id: string, correct: boolean, now = Date.now()): Progress {
  const prev = p.places[id];
  if (!prev) return p;
  const box = correct ? Math.min(MAX_BOX, prev.box + 1) : 1;
  return {
    ...p,
    places: { ...p.places, [id]: { ...prev, box, due: dueAfterDays(now, INTERVALS[box]) } },
    streak: touchStreak(p, now),
  };
}

/** A mistake in the test makes a learned place due for review right away. */
export function demote(p: Progress, id: string, now = Date.now()): Progress {
  const prev = p.places[id];
  if (!prev) return p;
  return { ...p, places: { ...p.places, [id]: { ...prev, box: 1, due: now } } };
}

/** Places due for review, the most overdue first. */
export function dueIds(p: Progress, now = Date.now()): string[] {
  return Object.entries(p.places)
    .filter(([, v]) => v.due <= now)
    .sort((a, b) => a[1].due - b[1].due || a[1].box - b[1].box)
    .map(([id]) => id);
}

/** When the next review becomes due (null when nothing is learned yet). */
export function nextDue(p: Progress): number | null {
  const all = Object.values(p.places).map((v) => v.due);
  return all.length ? Math.min(...all) : null;
}

export function resetProgress(): Progress {
  const fresh = emptyProgress();
  saveProgress(fresh);
  return fresh;
}
