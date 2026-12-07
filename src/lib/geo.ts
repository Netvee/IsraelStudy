import type { LatLng, Quality } from '../types';

const EARTH_RADIUS_KM = 6371.0088;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres (Haversine formula). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* ---------------- Scoring ---------------- */

export const MAX_SCORE = 1000;
/** Anything within this radius counts as a perfect hit. */
export const BULLSEYE_KM = 5;
/** Up to this distance the guess is "close" (orange). */
export const CLOSE_KM = 25;
/** Beyond this distance the place is recorded as a mistake for review rounds. */
export const WEAK_THRESHOLD_KM = 25;

/**
 * Graded score: full 1000 points within 5 km, then an exponential decay.
 * 10 km ≈ 850, 25 km ≈ 515, 50 km ≈ 220, 100 km ≈ 40.
 */
export function scoreForDistance(km: number): number {
  if (km <= BULLSEYE_KM) return MAX_SCORE;
  const score = MAX_SCORE * Math.exp(-(km - BULLSEYE_KM) / 30);
  return Math.max(0, Math.round(score));
}

export function qualityForDistance(km: number): Quality {
  if (km <= BULLSEYE_KM) return 'bullseye';
  if (km <= CLOSE_KM) return 'close';
  if (km <= 60) return 'far';
  return 'miss';
}

export function formatKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} מ'`;
  if (km < 10) return `${km.toFixed(1)} ק״מ`;
  return `${Math.round(km)} ק״מ`;
}

/** Geographic midpoint (good enough for the short distances in this game). */
export function midpoint(a: LatLng, b: LatLng): LatLng {
  return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
}
