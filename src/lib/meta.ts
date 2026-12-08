import { Building2, House, Landmark, Waves, type LucideIcon } from 'lucide-react';
import type { Category, Difficulty, Quality, RegionId } from '../types';

export interface CategoryMeta {
  id: Category;
  label: string;
  plural: string;
  color: string;
  Icon: LucideIcon;
}

export const CATEGORIES: Record<Category, CategoryMeta> = {
  city: { id: 'city', label: 'עיר', plural: 'ערים', color: '#7A5A2E', Icon: Building2 },
  settlement: {
    id: 'settlement',
    label: 'יישוב',
    plural: 'יישובים',
    color: '#4F6B3A',
    Icon: House,
  },
  historical: {
    id: 'historical',
    label: 'אתר היסטורי',
    plural: 'היסטוריה ותנ״ך',
    color: '#8C2A1E',
    Icon: Landmark,
  },
  nature: { id: 'nature', label: 'טבע ונחלים', plural: 'טבע ונחלים', color: '#2F5470', Icon: Waves },
};

export const CATEGORY_ORDER: Category[] = ['city', 'settlement', 'historical', 'nature'];

export const REGIONS: Record<RegionId, string> = {
  'golan-galilee': 'גולן וגליל',
  'coast-shephelah': 'מישור החוף והשפלה',
  'jerusalem-judea-samaria': 'ירושלים ויהודה ושומרון',
  'jordan-deadsea': 'בקעת הירדן וים המלח',
  'negev-arava': 'נגב וערבה',
};

export const REGION_ORDER: RegionId[] = [
  'golan-galilee',
  'coast-shephelah',
  'jerusalem-judea-samaria',
  'jordan-deadsea',
  'negev-arava',
];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  1: 'קל',
  2: 'בינוני',
  3: 'מאתגר',
};

export const QUALITY_META: Record<Quality, { color: string; title: string }> = {
  bullseye: { color: '#4F6B3A', title: 'בול פגיעה!' },
  close: { color: '#B07A2A', title: 'קרוב מאוד!' },
  far: { color: '#A4472F', title: 'לא רחוק…' },
  miss: { color: '#8C2A1E', title: 'פספוס' },
};

const HEB_ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const HEB_TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];

/** 1 → א׳, 15 → ט״ו, 21 → כ״א (1–99, as chapters are numbered in Hebrew books). */
export function hebrewNumeral(n: number): string {
  if (n < 1 || n > 99 || !Number.isInteger(n)) return String(n);
  let s: string;
  if (n === 15) s = 'טו';
  else if (n === 16) s = 'טז';
  else s = HEB_TENS[Math.floor(n / 10)] + HEB_ONES[n % 10];
  return s.length === 1 ? `${s}׳` : `${s.slice(0, -1)}״${s.slice(-1)}`;
}
