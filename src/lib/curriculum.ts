import type { Difficulty, LatLng, Location, RegionId } from '../types';
import { haversineKm } from './geo';
import { REGIONS } from './meta';
import { CORE_LOCATIONS, getLocation, SETTLEMENTS } from './questions';

/**
 * The learning path. Lessons are generated from locations.json, so a new place added to the
 * data automatically lands in a lesson of its region (sorted by difficulty, north to south).
 */

export interface Lesson {
  id: string;
  unitId: string;
  /** 0-based position inside the unit. */
  index: number;
  title: string;
  placeIds: string[];
  /** Settlement track: the regional council (or "other localities") the lesson belongs to. */
  group?: string;
}

export interface Unit {
  id: string;
  title: string;
  subtitle: string;
  lessons: Lesson[];
  /** 'core' = the main path; 'settlements' = every locality in the country, in any order. */
  track: 'core' | 'settlements';
}

/** Unit 1: the skeleton of the map – big cities and landmarks everyone should know first. */
const FIRST_UNIT = {
  id: 'basics',
  title: 'צעדים ראשונים במפה',
  subtitle: 'הערים הגדולות וסימני הדרך שעליהם נבנה את כל השאר',
  lessons: [
    { title: 'הערים הגדולות', placeIds: ['jerusalem', 'tel-aviv', 'haifa', 'beer-sheva', 'eilat'] },
    { title: 'סימני דרך בטבע', placeIds: ['hermon', 'kinneret', 'rosh-hanikra', 'ein-bokek', 'makhtesh-ramon'] },
  ],
};

const REGION_UNITS: { region: RegionId; subtitle: string }[] = [
  { region: 'jerusalem-judea-samaria', subtitle: 'לב הארץ – הבירה, הרי יהודה והרי שומרון' },
  { region: 'coast-shephelah', subtitle: 'מישור החוף, הכרמל והשפלה' },
  { region: 'golan-galilee', subtitle: 'הגליל, העמקים, הכנרת ורמת הגולן' },
  { region: 'jordan-deadsea', subtitle: 'בקעת הירדן, מדבר יהודה וים המלח' },
  { region: 'negev-arava', subtitle: 'הנגב, המכתשים, הערבה ואילת' },
];

const TIER_TITLES: Record<Difficulty, string> = {
  1: 'המקומות המוכרים',
  2: 'מעמיקים',
  3: 'למתקדמים',
};

const MAX_LESSON = 6;

function chunkEvenly<T>(items: T[], max: number): T[][] {
  if (items.length === 0) return [];
  const n = Math.ceil(items.length / max);
  const out: T[][] = [];
  let start = 0;
  for (let i = 0; i < n; i++) {
    const size = Math.round((items.length - start) / (n - i));
    out.push(items.slice(start, start + size));
    start += size;
  }
  return out;
}

function buildUnits(): Unit[] {
  const units: Unit[] = [
    {
      id: FIRST_UNIT.id,
      title: FIRST_UNIT.title,
      subtitle: FIRST_UNIT.subtitle,
      track: 'core',
      lessons: FIRST_UNIT.lessons.map((l, index) => ({
        id: `${FIRST_UNIT.id}-${index + 1}`,
        unitId: FIRST_UNIT.id,
        index,
        title: l.title,
        placeIds: l.placeIds.filter((id) => getLocation(id)),
      })),
    },
  ];
  const taken = new Set(units[0].lessons.flatMap((l) => l.placeIds));

  for (const { region, subtitle } of REGION_UNITS) {
    const places = CORE_LOCATIONS.filter((l) => l.region === region && !taken.has(l.id));
    // Group by difficulty; a tiny tier (1–2 places) joins the next one instead of being its own lesson.
    const tiers: { level: Difficulty; places: Location[] }[] = ([1, 2, 3] as Difficulty[])
      .map((level) => ({
        level,
        places: places.filter((p) => p.difficulty === level).sort((a, b) => b.lat - a.lat),
      }))
      .filter((t) => t.places.length > 0);
    for (let i = 0; i < tiers.length; i++) {
      if (tiers[i].places.length < 3 && tiers.length > 1) {
        const target = i + 1 < tiers.length ? tiers[i + 1] : tiers[i - 1];
        target.places = i + 1 < tiers.length ? [...tiers[i].places, ...target.places] : [...target.places, ...tiers[i].places];
        tiers.splice(i, 1);
        i--;
      }
    }

    const lessons: Lesson[] = [];
    for (const tier of tiers) {
      const chunks = chunkEvenly(tier.places, MAX_LESSON);
      chunks.forEach((chunk, k) => {
        const index = lessons.length;
        lessons.push({
          id: `${region}-${index + 1}`,
          unitId: region,
          index,
          title: chunks.length > 1 ? `${TIER_TITLES[tier.level]} · חלק ${k + 1}` : TIER_TITLES[tier.level],
          placeIds: chunk.map((p) => p.id),
        });
      });
    }
    units.push({ id: region, title: REGIONS[region], subtitle, lessons, track: 'core' });
  }
  return units;
}

/* ---------------- The settlement track: every locality, council by council ---------------- */

const SETTLEMENT_REGIONS: RegionId[] = [
  'golan-galilee',
  'coast-shephelah',
  'jerusalem-judea-samaria',
  'jordan-deadsea',
  'negev-arava',
];
const OTHER_GROUP = 'ערים ויישובים נוספים';

function buildSettlementUnits(): Unit[] {
  return SETTLEMENT_REGIONS.map((region) => {
    const unitId = `y-${region}`;
    const groups = new Map<string, { key: string; title: string; short: string; places: Location[] }>();
    for (const p of SETTLEMENTS) {
      if (p.region !== region) continue;
      const key = p.councilId ?? `${region}-other`;
      const g = groups.get(key) ?? {
        key,
        title: p.council ? `מועצה אזורית ${p.council}` : OTHER_GROUP,
        short: p.council ?? OTHER_GROUP,
        places: [],
      };
      g.places.push(p);
      groups.set(key, g);
    }
    // Councils from north to south; the towns outside a council come last.
    const meanLat = (ps: Location[]) => ps.reduce((a, p) => a + p.lat, 0) / ps.length;
    const ordered = [...groups.values()].sort((a, b) =>
      a.title === OTHER_GROUP ? 1 : b.title === OTHER_GROUP ? -1 : meanLat(b.places) - meanLat(a.places),
    );
    const lessons: Lesson[] = [];
    let count = 0;
    for (const g of ordered) {
      const chunks = chunkEvenly([...g.places].sort((a, b) => b.lat - a.lat), MAX_LESSON);
      count += g.places.length;
      chunks.forEach((chunk, k) => {
        lessons.push({
          id: `y-${g.key}-${k + 1}`,
          unitId,
          index: lessons.length,
          // Short title for the lesson header (the council is named once, in the group heading).
          title: chunks.length > 1 ? `${g.short} · חלק ${k + 1}` : g.short,
          group: g.title,
          placeIds: chunk.map((p) => p.id),
        });
      });
    }
    return {
      id: unitId,
      title: `יישובי ${REGIONS[region]}`,
      subtitle: `${count} יישובים · ${ordered.filter((g) => g.title !== OTHER_GROUP).length} מועצות אזוריות ועוד`,
      lessons,
      track: 'settlements' as const,
    };
  });
}

export const CORE_UNITS: Unit[] = buildUnits();
export const SETTLEMENT_UNITS: Unit[] = buildSettlementUnits();
export const UNITS: Unit[] = [...CORE_UNITS, ...SETTLEMENT_UNITS];
export const LESSONS: Lesson[] = UNITS.flatMap((u) => u.lessons);

const LESSON_BY_ID = new Map(LESSONS.map((l) => [l.id, l]));
export const getLesson = (id: string) => LESSON_BY_ID.get(id);
export const getUnit = (id: string) => UNITS.find((u) => u.id === id);
export const lessonPlaces = (lesson: Lesson): Location[] => lesson.placeIds.map((id) => getLocation(id)!);

/**
 * Unit 1 is sequential; once it's done every region opens, each one sequential inside.
 * The settlement track opens with the regions too, and its lessons can be taken in any order.
 */
export function isLessonUnlocked(lesson: Lesson, done: ReadonlySet<string>): boolean {
  const unit = getUnit(lesson.unitId)!;
  if (unit.track === 'settlements') return UNITS[0].lessons.every((l) => done.has(l.id));
  if (lesson.index > 0 && !done.has(unit.lessons[lesson.index - 1].id)) return false;
  if (unit.id === FIRST_UNIT.id) return true;
  return UNITS[0].lessons.every((l) => done.has(l.id));
}

/** The next lesson to study: first unlocked, not-yet-done lesson in path order. */
export function nextLesson(done: ReadonlySet<string>): Lesson | undefined {
  return LESSONS.find((l) => !done.has(l.id) && isLessonUnlocked(l, done));
}

/** Largest distance between two places of the lesson (km) – sets the practice tolerance. */
export function lessonSpreadKm(places: Location[]): number {
  let max = 0;
  for (let i = 0; i < places.length; i++)
    for (let j = i + 1; j < places.length; j++) max = Math.max(max, haversineKm(places[i], places[j]));
  return max;
}

/* ---------------- Orientation hints ("15 km north-east of Jerusalem") ---------------- */

export interface Anchor extends LatLng {
  id: string;
  name: string;
  major?: boolean;
}

const MAJOR = new Set(['jerusalem', 'tel-aviv', 'haifa', 'beer-sheva', 'eilat', 'tiberias']);
const ANCHOR_IDS: Record<string, string> = {
  jerusalem: 'ירושלים',
  'tel-aviv': 'תל אביב',
  haifa: 'חיפה',
  'beer-sheva': 'באר שבע',
  eilat: 'אילת',
  tiberias: 'טבריה',
  safed: 'צפת',
  nazareth: 'נצרת',
  acre: 'עכו',
  nahariya: 'נהריה',
  'kiryat-shmona': 'קריית שמונה',
  afula: 'עפולה',
  katzrin: 'קצרין',
  karmiel: 'כרמיאל',
  netanya: 'נתניה',
  hadera: 'חדרה',
  ashdod: 'אשדוד',
  ashkelon: 'אשקלון',
  'beit-shemesh': 'בית שמש',
  modiin: 'מודיעין',
  ariel: 'אריאל',
  'maale-adumim': 'מעלה אדומים',
  dimona: 'דימונה',
  arad: 'ערד',
  'mitzpe-ramon': 'מצפה רמון',
  'beit-shean': 'בית שאן',
  sderot: 'שדרות',
};

export const ANCHORS: Anchor[] = [
  ...Object.entries(ANCHOR_IDS).flatMap(([id, name]) => {
    const l = getLocation(id);
    return l ? [{ id, name, lat: l.lat, lng: l.lng, major: MAJOR.has(id) }] : [];
  }),
  // Historic cities that are not quiz items themselves but are classic reference points.
  { id: 'shechem', name: 'שכם', lat: 32.2211, lng: 35.2544 },
  { id: 'hebron', name: 'חברון', lat: 31.5326, lng: 35.0998 },
  { id: 'bethlehem', name: 'בית לחם', lat: 31.7054, lng: 35.2024 },
  { id: 'jericho', name: 'יריחו', lat: 31.8611, lng: 35.46 },
];

const DIRECTIONS = ['צפונית', 'צפון-מזרחית', 'מזרחית', 'דרום-מזרחית', 'דרומית', 'דרום-מערבית', 'מערבית', 'צפון-מערבית'];

/** Compass direction of `to` as seen from `from` (Hebrew adjective, e.g. "צפון-מזרחית"). */
export function directionWord(from: LatLng, to: LatLng): string {
  const dy = to.lat - from.lat;
  const dx = (to.lng - from.lng) * Math.cos(((from.lat + to.lat) / 2) * (Math.PI / 180));
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI; // 0 = north, 90 = east
  return DIRECTIONS[(Math.round(deg / 45) + 8) % 8];
}

const roundKm = (km: number) => (km < 10 ? Math.max(1, Math.round(km)) : Math.round(km / 5) * 5);

export interface Hint {
  text: string;
  anchor: Anchor;
}

const hintCache = new Map<string, Hint>();

/** A short, memorable sentence that places a location relative to a well-known city. */
export function orientationHint(loc: Location): Hint {
  const cached = hintCache.get(loc.id);
  if (cached) return cached;
  // Big cities are described relative to other big cities ("Jerusalem is ~55 km SE of Tel Aviv").
  const pool = MAJOR.has(loc.id) ? ANCHORS.filter((a) => a.major) : ANCHORS;
  let best: Anchor = pool[0];
  let bestScore = Infinity;
  for (const a of pool) {
    if (a.id === loc.id) continue;
    const km = haversineKm(a, loc);
    const score = km * (a.major ? 0.7 : 1);
    if (score < bestScore) {
      bestScore = score;
      best = a;
    }
  }
  const km = haversineKm(best, loc);
  const text =
    km < 3
      ? `ממש ליד ${best.name} – פחות מ-3 ק״מ ממרכזה`
      : `כ-${roundKm(km)} ק״מ ${directionWord(best, loc)} ל${best.name}`;
  const hint = { text, anchor: best };
  hintCache.set(loc.id, hint);
  return hint;
}
