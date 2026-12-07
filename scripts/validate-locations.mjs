// Validates src/data/locations.json – run after editing the data: `npm run validate-data`
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'locations.json');
const CATEGORIES = ['city', 'settlement', 'historical', 'nature'];
const REGIONS = [
  'golan-galilee',
  'coast-shephelah',
  'jerusalem-judea-samaria',
  'jordan-deadsea',
  'negev-arava',
];
// Generous box around the Land of Israel (Eilat → Hermon, coast → Jordan)
const BOX = { south: 29.4, north: 33.45, west: 34.2, east: 35.95 };

let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error('✗ locations.json is not valid JSON:', e.message);
  process.exit(1);
}

const errors = [];
const ids = new Set();
const names = new Set();

data.forEach((loc, i) => {
  const where = `#${i} (${loc.id ?? loc.name ?? '?'})`;
  for (const key of ['id', 'name', 'category', 'region', 'difficulty', 'lat', 'lng', 'description']) {
    if (loc[key] === undefined || loc[key] === '') errors.push(`${where}: missing "${key}"`);
  }
  if (!/^[a-z0-9-]+$/.test(loc.id ?? '')) errors.push(`${where}: id must be lowercase-kebab-case`);
  if (ids.has(loc.id)) errors.push(`${where}: duplicate id`);
  if (names.has(loc.name)) errors.push(`${where}: duplicate name`);
  ids.add(loc.id);
  names.add(loc.name);
  if (!CATEGORIES.includes(loc.category)) errors.push(`${where}: unknown category "${loc.category}"`);
  if (!REGIONS.includes(loc.region)) errors.push(`${where}: unknown region "${loc.region}"`);
  if (![1, 2, 3].includes(loc.difficulty)) errors.push(`${where}: difficulty must be 1, 2 or 3`);
  if (typeof loc.lat !== 'number' || typeof loc.lng !== 'number') {
    errors.push(`${where}: lat/lng must be numbers`);
  } else if (loc.lat < BOX.south || loc.lat > BOX.north || loc.lng < BOX.west || loc.lng > BOX.east) {
    errors.push(`${where}: coordinates ${loc.lat},${loc.lng} are outside Israel (lat/lng swapped?)`);
  }
});

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}

const count = (key) =>
  Object.entries(data.reduce((acc, l) => ((acc[l[key]] = (acc[l[key]] ?? 0) + 1), acc), {}))
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');
console.log(`✓ ${data.length} locations OK`);
console.log(`  categories – ${count('category')}`);
console.log(`  regions    – ${count('region')}`);
console.log(`  difficulty – ${count('difficulty')}`);
