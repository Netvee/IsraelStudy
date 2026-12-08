import rawLocations from '../data/locations.json';
import type { Location, Question, RoundSettings } from '../types';
import { haversineKm } from './geo';
import { shuffle } from './random';

export const ALL_LOCATIONS = rawLocations as Location[];

const BY_ID = new Map(ALL_LOCATIONS.map((l) => [l.id, l]));
export const getLocation = (id: string) => BY_ID.get(id);

export function filterPool(settings: RoundSettings, learned?: ReadonlySet<string>): Location[] {
  return ALL_LOCATIONS.filter(
    (l) =>
      (!settings.learnedOnly || !learned || learned.has(l.id)) &&
      settings.categories.includes(l.category) &&
      settings.regions.includes(l.region) &&
      (settings.difficulty === 'all' || l.difficulty === settings.difficulty),
  );
}

/** Locations the player got wrong, strongest weakness first (ties shuffled for variety). */
export function weakLocations(mistakes: Record<string, number>): Location[] {
  return shuffle(ALL_LOCATIONS.filter((l) => (mistakes[l.id] ?? 0) > 0)).sort(
    (a, b) => (mistakes[b.id] ?? 0) - (mistakes[a.id] ?? 0),
  );
}

/**
 * Builds the ordered list of location ids for a round.
 * In a review ("weak spots") round, weak places come first and the rest is filled from the pool.
 * For an endless round we return one full pass; the game refills it when it runs out.
 */
export function buildQueue(
  pool: Location[],
  count: number | 'endless',
  weak: Location[] | null,
): string[] {
  const base = shuffle(pool).map((l) => l.id);
  if (!weak || weak.length === 0) {
    return count === 'endless' ? base : base.slice(0, count);
  }
  const weakIds = weak.map((l) => l.id);
  const weakSet = new Set(weakIds);
  const filler = base.filter((id) => !weakSet.has(id));
  if (count === 'endless') return [...weakIds, ...filler];
  // Shuffle the chosen weak ones so the round isn't always in the same order.
  const chosenWeak = shuffle(weakIds.slice(0, count));
  return [...chosenWeak, ...filler].slice(0, count);
}

/** Refill for endless mode – avoids repeating the place that was just asked. */
export function refillQueue(pool: Location[], lastId: string | undefined): string[] {
  const ids = shuffle(pool).map((l) => l.id);
  if (ids.length > 1 && ids[0] === lastId) {
    [ids[0], ids[1]] = [ids[1], ids[0]];
  }
  return ids;
}

/**
 * Three plausible distractors: preferably same category and region, never a place
 * that sits practically on top of the target (that would make the question ambiguous).
 */
export function buildOptions(target: Location): Location[] {
  const candidates = ALL_LOCATIONS.filter(
    (l) => l.id !== target.id && l.name !== target.name && haversineKm(l, target) > 4,
  );
  const scored = candidates.map((l) => {
    let score = Math.random() * 1.5;
    if (l.category === target.category) score += 2;
    if (l.region === target.region) score += 2;
    if (haversineKm(l, target) < 80) score += 1;
    return { l, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const distractors = scored.slice(0, 3).map((s) => s.l);
  return shuffle([target, ...distractors]);
}

export function makeQuestion(location: Location, settings: RoundSettings): Question {
  return settings.mode === 'identify'
    ? { location, options: buildOptions(location) }
    : { location };
}
