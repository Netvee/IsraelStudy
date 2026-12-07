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
  city: { id: 'city', label: 'עיר', plural: 'ערים', color: '#9A7B3F', Icon: Building2 },
  settlement: {
    id: 'settlement',
    label: 'יישוב',
    plural: 'יישובים',
    color: '#4A6B4E',
    Icon: House,
  },
  historical: {
    id: 'historical',
    label: 'אתר היסטורי',
    plural: 'היסטוריה ותנ״ך',
    color: '#C26D4A',
    Icon: Landmark,
  },
  nature: { id: 'nature', label: 'טבע ונחלים', plural: 'טבע ונחלים', color: '#2B5B84', Icon: Waves },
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
  bullseye: { color: '#4A6B4E', title: 'בול פגיעה!' },
  close: { color: '#D98A2B', title: 'קרוב מאוד!' },
  far: { color: '#C2543A', title: 'לא רחוק…' },
  miss: { color: '#B03A2E', title: 'פספוס' },
};
