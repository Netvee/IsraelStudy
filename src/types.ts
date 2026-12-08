export type Category = 'city' | 'settlement' | 'historical' | 'nature';

export type RegionId =
  | 'golan-galilee'
  | 'coast-shephelah'
  | 'jerusalem-judea-samaria'
  | 'jordan-deadsea'
  | 'negev-arava';

export type Difficulty = 1 | 2 | 3;

export interface Location {
  id: string;
  name: string;
  category: Category;
  region: RegionId;
  difficulty: Difficulty;
  lat: number;
  lng: number;
  description: string;
  /** Set on the ~1,200 localities of settlements.json (not on the hand-written places). */
  yishuv?: boolean;
  /** Type of locality in Hebrew: קיבוץ, מושב, יישוב קהילתי, עיר… */
  kind?: string;
  /** Regional council (name without the "מועצה אזורית" prefix) and its Wikidata id. */
  council?: string;
  councilId?: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export type GameMode = 'pinpoint' | 'identify';
export type DifficultyFilter = 'all' | Difficulty;
export type RoundLength = 5 | 10 | 20 | 'endless';

export interface RoundSettings {
  mode: GameMode;
  categories: Category[];
  regions: RegionId[];
  difficulty: DifficultyFilter;
  length: RoundLength;
  /** Only places already learned in the lessons. */
  learnedOnly?: boolean;
}

/** Outcome tier of a single answer – drives colours, sounds and copy. */
export type Quality = 'bullseye' | 'close' | 'far' | 'miss';

export interface Answer {
  location: Location;
  mode: GameMode;
  score: number;
  quality: Quality;
  /** Pinpoint mode only. */
  guess?: LatLng;
  distanceKm?: number;
  /** Identify mode only. */
  chosenId?: string;
  correct: boolean;
}

export interface Question {
  location: Location;
  /** Identify mode: four shuffled options (including the correct one). */
  options?: Location[];
}
