/**
 * Builds the optional map layers in src/data/overlays/:
 *   borders.json – the country's land borders (Natural Earth 1:10m, public domain)
 *   tribes.json  – the tribal territories (traditional maps based on the Book of Joshua – approximate)
 *   streams.json – major rivers and streams (© OpenStreetMap contributors, ODbL)
 *   land.json    – outline of the land, used to fade everything outside it on the home map
 *
 * Usage:
 *   npm i --no-save @turf/turf
 *   node scripts/fetch-streams.mjs        # only when the stream list changes (slow: Nominatim, 1 req/s)
 *   node scripts/build-map-overlays.mjs
 *
 * Inputs are cached in scripts/data-cache/ (git-ignored).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'scripts/data-cache');
const OUT = path.join(ROOT, 'src/data/overlays');
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const NE_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';
const countriesFile = path.join(CACHE, 'countries.geojson');
if (!fs.existsSync(countriesFile)) {
  console.log('downloading Natural Earth countries…');
  const res = await fetch(NE_URL);
  fs.writeFileSync(countriesFile, Buffer.from(await res.arrayBuffer()));
}
const countries = JSON.parse(fs.readFileSync(countriesFile, 'utf8'));
const country = (a3) => countries.features.find((f) => f.properties.ADM0_A3 === a3);

const round = (geojson, digits = 4) => JSON.parse(JSON.stringify(geojson, (k, v) => (typeof v === 'number' ? +v.toFixed(digits) : v)));
const write = (name, data) => {
  const json = JSON.stringify(round(data));
  fs.writeFileSync(path.join(OUT, name), json);
  console.log(`${name}: ${(json.length / 1024).toFixed(0)} KB`);
};

const VIEW = turf.bboxPolygon([33.5, 29.2, 36.6, 33.8]);
const clipToView = (f) => turf.intersect(turf.featureCollection([f, VIEW]));

/* ---------------- 1. Borders ---------------- */
const israel = country('ISR');
const [gazaPoly, westBankPoly] = country('PSX').geometry.coordinates
  .map((c) => turf.polygon(c))
  .sort((a, b) => turf.bbox(a)[0] - turf.bbox(b)[0]); // Gaza is the western part
const neighbours = ['LBN', 'SYR', 'JOR', 'EGY'].map((a) => clipToView(country(a)));
const land = turf.union(turf.featureCollection([israel, westBankPoly, gazaPoly, ...neighbours]));

/** Keep only the parts of a ring that run along another polygon (land borders, not the coast). */
function landSegments(ring, others, tolKm = 0.6) {
  const lines = [];
  let cur = [];
  const otherLines = others.flatMap((o) => turf.flatten(turf.polygonToLine(o)).features);
  const near = (pt) => otherLines.some((l) => turf.pointToLineDistance(pt, l, { units: 'kilometers' }) < tolKm);
  for (const c of ring) {
    if (near(turf.point(c))) cur.push(c);
    else {
      if (cur.length > 1) lines.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) lines.push(cur);
  return lines;
}
const outer = turf.union(turf.featureCollection([israel, westBankPoly]));
const outerRing = outer.geometry.type === 'Polygon' ? outer.geometry.coordinates[0] : outer.geometry.coordinates.sort((a, b) => b[0].length - a[0].length)[0][0];
const borderLines = landSegments(outerRing, neighbours);

/* ---------- land.json: the outline of the land (Israel with Judea and Samaria), for the home-screen progress map ---------- */
const landOutline = turf.simplify(turf.polygon([outerRing]), { tolerance: 0.003, highQuality: true });
write('land.json', { ring: landOutline.geometry.coordinates[0] });
const gazaLines = landSegments(gazaPoly.geometry.coordinates[0], [israel, country('EGY')]);
const simplify = (coords) => turf.simplify(turf.lineString(coords), { tolerance: 0.0008, highQuality: true }).geometry.coordinates;
write('borders.json', {
  border: borderLines.map(simplify),
  gaza: gazaLines.filter((l) => turf.length(turf.lineString(l)) > 2).map(simplify),
  labels: [
    { name: 'לבנון', lat: 33.62, lng: 35.62 },
    { name: 'סוריה', lat: 33.48, lng: 36.15 },
    { name: 'ירדן', lat: 30.8, lng: 35.8 },
    { name: 'מצרים', lat: 30.45, lng: 34.05 },
    { name: 'רצועת עזה', lat: 31.42, lng: 34.37 },
  ],
});

/* ---------------- 2. Tribal territories ---------------- */
// Shared corner points [lat, lng] – neighbouring tribes use the same points, so borders match exactly.
const P = {
  A1: [33.45, 34.9], A2: [33.45, 35.42], A3: [33.05, 35.38], A4: [32.9, 35.25], A5: [32.72, 35.13], A6: [32.62, 35.0], A7: [32.62, 34.7],
  D1: [33.38, 35.58], D2: [33.38, 35.85], D3: [33.15, 35.85], D4: [33.15, 35.58],
  Na: [33.05, 35.62], Nb: [32.9, 35.635], Nc: [32.8, 35.59], KS: [32.71, 35.58], // Jordan & middle of the Sea of Galilee
  T: [32.687, 35.39], // Mount Tabor – where Zebulun, Issachar and Naphtali meet
  Z1: [32.8, 35.32], Z2: [32.66, 35.24], M: [32.6, 35.22], G: [32.5, 35.35],
  YJ: [32.645, 35.57], J1: [32.45, 35.57], J2: [32.1, 35.53], J3: [31.88, 35.54], DSN: [31.76, 35.55], // the Jordan
  E1: [32.17, 35.38], E2: [32.13, 35.24], E3: [32.13, 35.05], E4: [32.1, 34.88], E5: [32.1, 34.4], // Nahal Kanah / Yarkon
  DN1: [31.95, 35.0], BH: [31.88, 35.1], BE: [31.93, 35.23], JR: [31.88, 35.47], // Beth Horon – Bethel – Jericho
  KY: [31.8, 35.1], NF: [31.79, 35.17], JH: [31.767, 35.225], AD: [31.77, 35.33], // Kiryat Yearim – Nephtoah – Hinnom – Adummim
  DN3: [31.76, 34.98], DS1: [31.82, 34.82], DS2: [31.93, 34.69], DSEA: [31.93, 34.3], // Nahal Sorek
  DSM: [31.46, 35.5], DSS: [31.0, 35.42], AK: [30.95, 35.2], KD: [30.65, 34.42], EA: [31.13, 33.8], SEAS: [31.4, 33.8],
  EM1: [33.15, 36.3], EM2: [32.68, 36.3], GE: [31.85, 36.3], GS: [31.8, 35.8], RE: [31.45, 36.3], AR: [31.46, 35.57],
};
const ring = (...keys) => {
  const pts = keys.map((k) => [P[k][1], P[k][0]]);
  return turf.polygon([[...pts, pts[0]]]);
};
const TRIBES = [
  { id: 'asher', name: 'אשר', color: '#2B8C9B', poly: ring('A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'), label: [33.08, 35.2] },
  { id: 'naphtali', name: 'נפתלי', color: '#7A5BA8', poly: ring('A2', 'D1', 'D4', 'Na', 'Nb', 'Nc', 'KS', 'T', 'Z1', 'A4', 'A3'), label: [33.02, 35.48] },
  { id: 'dan-north', name: 'דן (לשם)', color: '#B5543C', poly: ring('D1', 'D2', 'D3', 'D4'), label: [33.27, 35.7] },
  { id: 'zebulun', name: 'זבולון', color: '#3E8E5A', poly: ring('A4', 'Z1', 'T', 'Z2', 'M', 'A6', 'A5'), label: [32.76, 35.22] },
  { id: 'issachar', name: 'יששכר', color: '#C99A2E', poly: ring('T', 'KS', 'YJ', 'J1', 'G', 'M', 'Z2'), label: [32.6, 35.43] },
  { id: 'manasseh', name: 'מנשה', color: '#5D7FB8', poly: ring('A7', 'A6', 'M', 'G', 'J1', 'J2', 'E1', 'E2', 'E3', 'E4', 'E5'), label: [32.35, 35.15] },
  { id: 'ephraim', name: 'אפרים', color: '#C2703D', poly: ring('J2', 'J3', 'JR', 'BE', 'BH', 'DN1', 'E4', 'E3', 'E2', 'E1'), label: [32.03, 35.25] },
  { id: 'dan', name: 'דן', color: '#B5543C', poly: ring('E5', 'E4', 'DN1', 'BH', 'KY', 'DN3', 'DS1', 'DS2', 'DSEA'), label: [31.95, 34.86] },
  { id: 'benjamin', name: 'בנימין', color: '#8C6BB1', poly: ring('BH', 'BE', 'JR', 'J3', 'DSN', 'AD', 'JH', 'NF', 'KY'), label: [31.84, 35.3] },
  { id: 'judah', name: 'יהודה', color: '#B08D3C', poly: ring('DSEA', 'DS2', 'DS1', 'DN3', 'KY', 'NF', 'JH', 'AD', 'DSN', 'DSM', 'DSS', 'AK', 'KD', 'EA', 'SEAS'), label: [31.55, 35.05] },
  { id: 'simeon', name: 'שמעון', color: '#4F9C8C', poly: turf.polygon([[[34.45, 31.42], [34.95, 31.42], [35.1, 31.2], [34.95, 30.98], [34.45, 30.95], [34.32, 31.2], [34.45, 31.42]]]), label: [31.2, 34.7] },
  { id: 'manasseh-east', name: 'חצי שבט מנשה', color: '#5D7FB8', poly: ring('D4', 'D3', 'EM1', 'EM2', 'YJ', 'KS', 'Nc', 'Nb', 'Na'), label: [32.92, 35.95] },
  { id: 'gad', name: 'גד', color: '#6E9A3A', poly: ring('YJ', 'EM2', 'GE', 'GS', 'DSN', 'J3', 'J2', 'J1'), label: [32.2, 35.8] },
  { id: 'reuben', name: 'ראובן', color: '#A8577E', poly: ring('DSN', 'GS', 'GE', 'RE', 'AR', 'DSM'), label: [31.62, 35.78] },
];
const simeon = TRIBES.find((t) => t.id === 'simeon').poly;
const tribeFeatures = TRIBES.map((t) => {
  let poly = t.id === 'judah' ? turf.difference(turf.featureCollection([t.poly, simeon])) : t.poly;
  poly = turf.intersect(turf.featureCollection([poly, land])); // cut at the coastline
  poly = turf.simplify(poly, { tolerance: 0.001, highQuality: true });
  return { type: 'Feature', properties: { id: t.id, name: t.name, color: t.color, label: t.label }, geometry: poly.geometry };
});
write('tribes.json', { type: 'FeatureCollection', features: tribeFeatures });

/* ---------------- 3. Streams ---------------- */
const streamsFile = path.join(CACHE, 'streams-raw.json');
if (fs.existsSync(streamsFile)) {
  const raw = JSON.parse(fs.readFileSync(streamsFile, 'utf8'));
  const features = Object.entries(raw).map(([name, v]) => {
    const lines = v.geojson.type === 'LineString' ? [v.geojson.coordinates] : v.geojson.coordinates;
    const simplified = lines
      .map((c) => turf.simplify(turf.lineString(c), { tolerance: 0.0012, highQuality: true }).geometry.coordinates)
      .filter((c) => c.length > 1);
    const geometry = { type: 'MultiLineString', coordinates: simplified };
    const big = name.startsWith('נהר') || turf.length(turf.feature(geometry)) > 60;
    return { type: 'Feature', properties: { name, major: big }, geometry };
  });
  write('streams.json', { type: 'FeatureCollection', features });
} else {
  console.log('streams: no cache – run scripts/fetch-streams.mjs first');
}
