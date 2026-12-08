import rawLocations from '../data/locations.json';
import rawSettlements from '../data/settlements.json';
import type { Location, Question, RegionId, RoundSettings } from '../types';
import { haversineKm } from './geo';
import { shuffle } from './random';

/** The hand-written places: cities, landmarks, history and nature, each with its own story. */
export const CORE_LOCATIONS = rawLocations as Location[];

interface RawSettlement {
  id: string;
  name: string;
  kind: string;
  council?: string;
  councilId?: string;
  localCouncil?: boolean;
  lat: number;
  lng: number;
  pop?: number;
  founded?: number;
  region: RegionId;
}

const FEMININE = new Set(['עיר', 'היאחזות נח״ל']);

function roundPop(n: number): string {
  const r = n < 1000 ? Math.max(10, Math.round(n / 10) * 10) : n < 20000 ? Math.round(n / 100) * 100 : Math.round(n / 1000) * 1000;
  return r.toLocaleString('he-IL');
}

/** A short factual paragraph built only from the data (type, council, founding year, population). */
function describeSettlement(s: RawSettlement): string {
  const fem = FEMININE.has(s.kind);
  const where = s.council ? ` במועצה האזורית ${s.council}` : s.localCouncil ? ` בעל מעמד של מועצה מקומית` : '';
  const parts = [`${s.kind}${where}.`];
  if (s.founded) parts.push(`${fem ? 'נוסדה' : 'נוסד'} בשנת ${s.founded}.`);
  if (s.pop) parts.push(`מתגוררים ${fem ? 'בה' : 'בו'} כ-${roundPop(s.pop)} תושבים.`);
  return parts.join(' ');
}

/** Every locality in the country (CBS list via Wikidata), learned council by council. */
export const SETTLEMENTS: Location[] = (rawSettlements as RawSettlement[]).map((s) => {
  const big = s.kind === 'עיר' || (s.pop ?? 0) >= 20000;
  return {
    id: s.id,
    name: s.name,
    category: big ? 'city' : 'settlement',
    region: s.region,
    difficulty: big || (s.pop ?? 0) >= 10000 ? 2 : 3,
    lat: s.lat,
    lng: s.lng,
    description: describeSettlement(s),
    yishuv: true,
    kind: s.kind,
    council: s.council,
    councilId: s.councilId,
  };
});

export const ALL_LOCATIONS: Location[] = [...CORE_LOCATIONS, ...SETTLEMENTS];

const BY_ID = new Map(ALL_LOCATIONS.map((l) => [l.id, l]));
export const getLocation = (id: string) => BY_ID.get(id);

export function filterPool(settings: RoundSettings, learned?: ReadonlySet<string>): Location[] {
  // The full locality list joins a quiz only once learned – otherwise "all places" means the core set.
  const learnedFilter = settings.learnedOnly && learned;
  return (learnedFilter ? ALL_LOCATIONS : CORE_LOCATIONS).filter(
    (l) =>
      (!learnedFilter || learned.has(l.id)) &&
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
  // Core places get core distractors; a kibbutz gets its neighbours from the full locality list.
  const pool = target.yishuv
    ? ALL_LOCATIONS.filter((l) => l.category === 'city' || l.category === 'settlement')
    : CORE_LOCATIONS;
  const candidates = pool.filter((l) => l.id !== target.id && l.name !== target.name && haversineKm(l, target) > 4);
  const scored = candidates.map((l) => {
    let score = Math.random() * 1.5;
    const km = haversineKm(l, target);
    if (target.yishuv) {
      if (l.council && l.council === target.council) score += 2;
      if (km < 30) score += 2;
      if (l.kind === target.kind) score += 1;
      if (l.region === target.region) score += 1;
    } else {
      if (l.category === target.category) score += 2;
      if (l.region === target.region) score += 2;
      if (km < 80) score += 1;
    }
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
