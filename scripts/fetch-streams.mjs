/**
 * Downloads the routes of the major streams from OpenStreetMap through Nominatim
 * (polite: one request per second) into scripts/data-cache/streams-raw.json.
 * Then run scripts/build-map-overlays.mjs. Data © OpenStreetMap contributors (ODbL).
 *
 *   NODE_USE_ENV_PROXY=1 node scripts/fetch-streams.mjs   # the env flag only matters behind a proxy
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'data-cache');
fs.mkdirSync(CACHE, { recursive: true });

// [name shown in the game, word that must appear in the OSM name]
const STREAMS = [
  ['נהר הירדן', 'ירדן'], ['נחל דן', 'דן'], ['נחל חרמון', 'חרמון'], ['נחל עיון', 'עיון'], ['נחל כזיב', 'כזיב'],
  ['נחל געתון', 'געתון'], ['נחל נעמן', 'נעמן'], ['נחל קישון', 'קישון'], ['נחל ציפורי', 'ציפורי'], ['נחל עמוד', 'עמוד'],
  ['נחל צלמון', 'צלמון'], ['נחל חרוד', 'חרוד'], ['נחל משושים', 'משושים'], ['נחל יהודיה', 'יהודיה'], ['נחל גילבון', 'גילבון'],
  ['נחל דליות', 'דליות'], ['נחל תנינים', 'תנינים'], ['נחל חדרה', 'חדרה'], ['נחל אלכסנדר', 'אלכסנדר'], ['נחל פולג', 'פולג'],
  ['נחל הירקון', 'ירקון'], ['נחל קנה', 'קנה'], ['נחל איילון', 'איילון'], ['נחל שורק', 'שורק'], ['נחל האלה', 'האלה'],
  ['נחל לכיש', 'לכיש'], ['נחל שקמה', 'שקמה'], ['נחל הבשור', 'בשור'], ['נחל גרר', 'גרר'], ['נחל באר שבע', 'באר שבע'],
  ['נחל חברון', 'חברון'], ['נחל שילה', 'שילה'], ['נחל תרצה', 'תרצה'], ['נחל פרת', 'פרת'], ['נחל קדרון', 'קדרון'],
  ['נחל ערוגות', 'ערוגות'], ['נחל דרגה', 'דרגה'], ['נחל חבר', 'חבר'], ['נחל צאלים', 'צאלים'], ['נחל צין', 'צין'],
  ['נחל פארן', 'פארן'], ['נחל רמון', 'רמון'], ['נחל ערבה', 'ערבה'], ['נחל ניצנה', 'ניצנה'], ['נחל מכמש', 'מכמש'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function search(q) {
  const u = new URL('https://nominatim.openstreetmap.org/search');
  const params = { q, format: 'jsonv2', polygon_geojson: '1', limit: '40', dedupe: '0', layer: 'natural', viewbox: '34.1,33.5,36.0,29.4', bounded: '1' };
  Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
  const res = await fetch(u, { headers: { 'User-Agent': 'eretz-quest-data-build/1.0' } });
  await sleep(1150);
  return res.ok ? res.json() : [];
}
const size = (g) => JSON.stringify(g.coordinates).length;

const out = {};
for (const [name, core] of STREAMS) {
  const found = new Map();
  for (const q of [...new Set([name, `נחל ${core}`, `נהר ${core}`, `נחל ה${core}`, core])]) {
    for (const r of await search(q)) {
      const nm = (r.name || '').split('/')[0].trim();
      if (r.category !== 'waterway' || !/Line/.test(r.geojson?.type) || !nm.includes(core)) continue;
      if (core === 'דן' && nm !== 'נחל דן') continue;
      found.set(`${r.osm_type}/${r.osm_id}`, { ...r, nm });
    }
  }
  const all = [...found.values()];
  const relations = all.filter((r) => r.osm_type === 'relation').sort((a, b) => size(b.geojson) - size(a.geojson));
  let picked;
  if (relations.length) picked = [relations[0]];
  else {
    // A stream without a relation is split into many ways with the same name – take them all.
    const counts = {};
    all.forEach((r) => (counts[r.nm] = (counts[r.nm] ?? 0) + 1));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    picked = all.filter((r) => r.nm === top);
  }
  if (!picked.length) {
    console.log(name, '– not found');
    continue;
  }
  const lines = picked.flatMap((r) => (r.geojson.type === 'LineString' ? [r.geojson.coordinates] : r.geojson.coordinates));
  out[name] = { osm: picked.map((r) => `${r.osm_type}/${r.osm_id}`).join(','), geojson: { type: 'MultiLineString', coordinates: lines } };
  console.log(name, '–', picked.length, 'OSM objects');
}
fs.writeFileSync(path.join(CACHE, 'streams-raw.json'), JSON.stringify(out));
