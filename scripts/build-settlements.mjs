/**
 * Builds src/data/settlements.json – every locality of the Israeli Central Bureau of Statistics
 * (incl. Judea & Samaria and the Golan), as recorded on Wikidata (CC0): items carrying
 * P3466 "Israeli CBS municipal ID".
 *
 * Usage:
 *   npm i --no-save @turf/turf
 *   node scripts/build-settlements.mjs            # uses the cached query results if present
 *   node scripts/build-settlements.mjs --refresh  # re-runs the Wikidata queries
 *
 * Places that already exist in locations.json (same name, a few km away) are skipped, so a
 * locality is never taught twice. Descriptions are composed in the app from the fields here
 * (type, regional council, founding year, population) – nothing is invented.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'scripts/data-cache');
fs.mkdirSync(CACHE, { recursive: true });
const refresh = process.argv.includes('--refresh');

const ENDPOINT = 'https://query.wikidata.org/sparql';
const QUERIES = {
  'wikidata-localities.json': `
SELECT ?item ?code ?he ?en ?coord (GROUP_CONCAT(DISTINCT ?t; separator="|") AS ?types) (MAX(?pop) AS ?population) (MIN(YEAR(?inc)) AS ?founded) WHERE {
  ?item wdt:P3466 ?code .
  OPTIONAL { ?item rdfs:label ?he . FILTER(LANG(?he) = "he") }
  OPTIONAL { ?item rdfs:label ?en . FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item wdt:P625 ?coord }
  OPTIONAL { ?item wdt:P31 ?ty . BIND(STRAFTER(STR(?ty), "entity/") AS ?t) }
  OPTIONAL { ?item wdt:P1082 ?pop }
  OPTIONAL { ?item wdt:P571 ?inc }
}
GROUP BY ?item ?code ?he ?en ?coord`,
  'wikidata-admin.json': `
SELECT ?item ?dissolved ?admin ?adminHe ?adminType WHERE {
  ?item wdt:P3466 ?code .
  OPTIONAL { ?item wdt:P576 ?dissolved }
  OPTIONAL { ?item wdt:P131 ?admin . ?admin rdfs:label ?adminHe . FILTER(LANG(?adminHe)="he")
             OPTIONAL { ?admin wdt:P31 ?at . BIND(STRAFTER(STR(?at),"entity/") AS ?adminType) } }
}`,
};

async function sparql(file, query) {
  const target = path.join(CACHE, file);
  if (!refresh && fs.existsSync(target)) return JSON.parse(fs.readFileSync(target, 'utf8')).results.bindings;
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'User-Agent': 'eretz-quest-data-build/1.0',
        Accept: 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ query }),
    });
    if (res.ok) {
      const text = await res.text();
      fs.writeFileSync(target, text);
      return JSON.parse(text).results.bindings;
    }
    const wait = Number(res.headers.get('retry-after')) || 20 * attempt;
    console.log(`${file}: HTTP ${res.status}, retrying in ${wait}s`);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  throw new Error(`${file}: Wikidata query failed`);
}

const rows = await sparql('wikidata-localities.json', QUERIES['wikidata-localities.json']);
const adminRows = await sparql('wikidata-admin.json', QUERIES['wikidata-admin.json']);
const qid = (b) => b.item.value.split('/').pop();

/* ---------- what kind of place is it ---------- */
const CITY = ['Q1549591', 'Q515', 'Q3505887', 'Q15284', 'Q138019182', 'Q3154693', 'Q1674675', 'Q7930989', 'Q902814', 'Q1074523'];
const LOCAL_COUNCIL = ['Q1288520', 'Q48996593', 'Q3957'];
const KINDS = [
  [['Q161387'], 'קיבוץ'],
  [['Q7886462'], 'מושב שיתופי'],
  [['Q917146'], 'מושב'],
  [['Q2907285'], 'כפר נוער'],
  [['Q1501046'], 'יישוב קהילתי'],
  [['Q115309144'], 'כפר שיתופי'],
  [['Q1558054'], 'כפר אמנים'],
  [['Q532', 'Q5084', 'Q4783288', 'Q7897352', 'none'], 'כפר'],
  [['Q1962175'], 'היאחזות נח״ל'],
];
const SETTLEMENT_TYPES = new Set([
  ...CITY, ...LOCAL_COUNCIL, ...KINDS.flatMap(([t]) => t),
  'Q486972', 'Q582706', 'Q117802864', 'Q124176341', 'Q2373919', 'Q107661781', 'Q2908791', 'Q133055132', 'Q106468588',
  'Q15642541', 'none', // no P31 at all: recognised Bedouin villages
  'Q269770', 'Q28521933', // boarding / agricultural schools that are localities in their own right
]);
/** Items that are a regional council rather than a place, or regions moved by hand. */
const NOT_PLACE = new Set(['Q1022469']);
const NAMED = { 'כפר הנוער בן שמן': 'כפר נוער' };
const REGION_OVERRIDE = { 'מטה יהודה': 'jerusalem-judea-samaria', 'תמר': 'jordan-deadsea', 'מגידו': 'golan-galilee' };
const GONE = new Set(['Q22674925', 'Q12232785', 'Q350895', 'Q124080466', 'Q12403757', 'Q64728694']);

/* ---------- regional council per locality ---------- */
const REGIONAL_COUNCIL = 'Q1022469';
const dissolved = new Set();
const council = new Map();
for (const b of adminRows) {
  if (b.dissolved) dissolved.add(qid(b));
  if (b.adminType?.value === REGIONAL_COUNCIL && b.adminHe) {
    council.set(qid(b), { id: b.admin.value.split('/').pop(), name: b.adminHe.value.replace(/^מועצה אזורית\s+/, '') });
  }
}

/* ---------- the land, without the Gaza Strip ---------- */
const countries = JSON.parse(fs.readFileSync(path.join(CACHE, 'countries.geojson'), 'utf8'));
const feat = (a3) => countries.features.find((f) => f.properties.ADM0_A3 === a3);
const [gaza, westBank] = feat('PSX').geometry.coordinates
  .map((c) => turf.polygon(c))
  .sort((a, b) => turf.bbox(a)[0] - turf.bbox(b)[0]);
const land = turf.union(turf.featureCollection([feat('ISR'), westBank]));
const landLine = turf.polygonToLine(land);
const onLand = (pt) =>
  !turf.booleanPointInPolygon(pt, gaza) &&
  (turf.booleanPointInPolygon(pt, land) || turf.pointToLineDistance(pt, landLine.type === 'FeatureCollection' ? landLine.features[0] : landLine, { units: 'kilometers' }) < 1.5);

/* ---------- existing places (to skip and to borrow regions from) ---------- */
const core = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/locations.json'), 'utf8'));
const norm = (s) => s.replace(/[״"׳'`\-–־ ]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו');
const km = (a, b) => turf.distance([a.lng, a.lat], [b.lng, b.lat]);

/* ---------- build ---------- */
const byItem = new Map();
for (const b of rows) if (!byItem.has(qid(b))) byItem.set(qid(b), b);

const skipped = { dissolved: 0, gone: 0, notLocality: 0, noCoord: 0, offLand: 0, inCore: 0 };
const out = [];
for (const [item, b] of byItem) {
  const types = (b.types?.value ?? '').split('|').filter(Boolean);
  if (types.length === 0) types.push('none');
  const heName = b.he.value;
  if (NAMED[heName]) types.push('Q2907285');
  if (types.some((t) => NOT_PLACE.has(t)) || /^מועצה (אזורית|מקומית)/.test(heName)) { skipped.notLocality++; continue; }
  if (dissolved.has(item)) { skipped.dissolved++; continue; }
  if (types.some((t) => GONE.has(t))) { skipped.gone++; continue; }
  if (!types.some((t) => SETTLEMENT_TYPES.has(t))) { skipped.notLocality++; continue; }
  const m = b.coord?.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
  if (!m) { skipped.noCoord++; continue; }
  const lng = +(+m[1]).toFixed(4);
  const lat = +(+m[2]).toFixed(4);
  if (!onLand(turf.point([lng, lat]))) { skipped.offLand++; continue; }
  const name = b.he.value.replace(/\s*\(.*\)\s*$/, '').trim();
  if (core.some((c) => norm(c.name) === norm(name) && km(c, { lat, lng }) < 8)) { skipped.inCore++; continue; }

  const isCity = types.some((t) => CITY.includes(t));
  const kind = isCity ? 'עיר' : (KINDS.find(([ts]) => ts.some((t) => types.includes(t)))?.[1] ?? 'יישוב');
  const pop = b.population ? Math.round(+b.population.value) : undefined;
  const founded = b.founded ? +b.founded.value : undefined;
  const rc = isCity ? undefined : council.get(item);
  const entry = {
    id: `y${b.code.value}`,
    name,
    kind,
    ...(rc ? { council: rc.name, councilId: rc.id } : {}),
    ...(!isCity && types.some((t) => LOCAL_COUNCIL.includes(t)) && !rc ? { localCouncil: true } : {}),
    lat,
    lng,
    ...(pop ? { pop } : {}),
    ...(founded && founded >= 1800 && founded <= new Date().getFullYear() ? { founded } : {}),
  };
  out.push(entry);
}

/* region: the region of the nearest well-known place, then one region per regional council (majority) */
for (const e of out) {
  let best = core[0];
  for (const c of core) if (km(c, e) < km(best, e)) best = c;
  e.region = best.region;
}
const votes = new Map();
for (const e of out) if (e.councilId) {
  const v = votes.get(e.councilId) ?? {};
  v[e.region] = (v[e.region] ?? 0) + 1;
  votes.set(e.councilId, v);
}
for (const e of out) if (e.councilId) {
  e.region = REGION_OVERRIDE[e.council] ?? Object.entries(votes.get(e.councilId)).sort((a, b) => b[1] - a[1])[0][0];
}

/* duplicate names → add the council (or "ליד X") so every answer option is unambiguous */
const allNames = new Map();
for (const e of [...core, ...out]) allNames.set(e.name, (allNames.get(e.name) ?? 0) + 1);
const groups = new Map();
for (const e of out) if (allNames.get(e.name) > 1) groups.set(e.name, [...(groups.get(e.name) ?? []), e]);
for (const [name, group] of groups) {
  const kinds = new Set(group.map((e) => e.kind));
  const byKind = kinds.size === group.length && allNames.get(name) === group.length;
  for (const e of group) e.name = `${name} (${byKind ? e.kind : (e.council ?? e.kind)})`;
}

/* unique ids (a CBS code can be shared by two items after a merger) */
const seen = new Map();
for (const e of out) {
  const n = (seen.get(e.id) ?? 0) + 1;
  seen.set(e.id, n);
  if (n > 1) e.id = `${e.id}-${n}`;
}

out.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
const json = '[\n' + out.map((e) => JSON.stringify(e)).join(',\n') + '\n]\n';
fs.writeFileSync(path.join(ROOT, 'src/data/settlements.json'), json);
console.log(`settlements.json: ${out.length} localities, ${(json.length / 1024).toFixed(0)} KB`);
console.log('skipped:', skipped);
const count = (k) => Object.entries(out.reduce((a, e) => ((a[e[k]] = (a[e[k]] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);
console.log('kinds:', count('kind').map((x) => x.join(' ')).join(', '));
console.log('regions:', count('region').map((x) => x.join(' ')).join(', '));
console.log('with council:', out.filter((e) => e.council).length, '· councils:', new Set(out.map((e) => e.council).filter(Boolean)).size);
