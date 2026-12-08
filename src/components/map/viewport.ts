import L from 'leaflet';
import type { LatLng } from '../../types';

/** Bounds of the whole Land of Israel (Hermon to Eilat, coast to the Jordan). */
export const ISRAEL_BOUNDS = L.latLngBounds([29.45, 34.22], [33.36, 35.92]);

/**
 * The map centre is kept inside this box, so the player can't drift off to the rest of the world.
 * We clamp the *centre* rather than using Leaflet's maxBounds: on a narrow phone with the bottom
 * sheet open, the whole country only fits at zoom ≈ 5.5, and maxBounds would re-centre such a wide
 * view – pushing the points behind the sheet.
 */
export const CENTER_BOUNDS = L.latLngBounds([24.5, 31], [36, 39]);

/** Extra room above a point for the tear-drop pin and its label. */
const PIN_HEADROOM = 58;

export const MIN_ZOOM = 5.5;
export const MAX_ZOOM = 14;

/** What part of the map to show. */
export type ViewSpec =
  | { kind: 'country' }
  | { kind: 'point'; point: LatLng; zoom: number }
  | { kind: 'bounds'; points: LatLng[]; maxZoom?: number };

/** A view request; `nonce` makes every request a new instruction, even with identical coordinates. */
export type MapView = ViewSpec & { nonce: number };

interface Padding {
  topLeft: L.Point;
  bottomRight: L.Point;
}

/**
 * Space covered by floating UI (top bar + bottom sheet on mobile, side panel on desktop),
 * so fitBounds/flyTo frame things in the part of the map that is actually visible.
 */
export function overlayPadding(map: L.Map): Padding {
  const size = map.getSize();
  const rect = map.getContainer().getBoundingClientRect();
  const hud = document.getElementById('hud');
  const sheet = document.getElementById('sheet');
  const top = Math.max(16, hud ? hud.getBoundingClientRect().bottom - rect.top + 12 : 16);

  if (!sheet) return { topLeft: L.point(16, top), bottomRight: L.point(16, 16) };
  const s = sheet.getBoundingClientRect();
  const isSidePanel = s.top - rect.top > 40 && s.width < size.x * 0.6;

  if (isSidePanel) {
    const right = Math.max(16, rect.right - s.left + 16);
    return { topLeft: L.point(16, top), bottomRight: L.point(Math.min(right, size.x * 0.6), 16) };
  }
  const bottom = Math.max(16, rect.bottom - s.top + 12);
  return {
    topLeft: L.point(12, top),
    bottomRight: L.point(12, Math.min(bottom, size.y * 0.7)),
  };
}

export function clampCenter(map: L.Map) {
  const c = map.getCenter();
  const lat = Math.min(CENTER_BOUNDS.getNorth(), Math.max(CENTER_BOUNDS.getSouth(), c.lat));
  const lng = Math.min(CENTER_BOUNDS.getEast(), Math.max(CENTER_BOUNDS.getWest(), c.lng));
  if (lat !== c.lat || lng !== c.lng) map.panTo([lat, lng], { animate: true, duration: 0.4 });
}

export function applyView(map: L.Map, view: MapView, animate: boolean) {
  const raw = overlayPadding(map);
  // Points are pin anchors – the pins (and labels) rise above them, so reserve room on top.
  const pad = {
    topLeft: raw.topLeft.add(L.point(18, view.kind === 'country' ? 0 : PIN_HEADROOM)),
    bottomRight: raw.bottomRight.add(L.point(18, 8)),
  };
  const opts = { paddingTopLeft: pad.topLeft, paddingBottomRight: pad.bottomRight, animate };

  switch (view.kind) {
    case 'country':
      map.flyToBounds(ISRAEL_BOUNDS, { ...opts, duration: animate ? 0.8 : 0 });
      break;
    case 'bounds': {
      if (view.points.length === 0) return;
      const b = L.latLngBounds(view.points.map((p) => [p.lat, p.lng] as [number, number]));
      map.flyToBounds(b, { ...opts, maxZoom: view.maxZoom ?? 11, duration: animate ? 0.9 : 0 });
      break;
    }
    case 'point': {
      // Centre the point inside the visible (un-covered) part of the map.
      const size = map.getSize();
      const cx = (pad.topLeft.x + (size.x - pad.bottomRight.x)) / 2;
      const cy = (pad.topLeft.y + (size.y - pad.bottomRight.y)) / 2;
      const offset = L.point(size.x / 2 - cx, size.y / 2 - cy);
      const px = map.project([view.point.lat, view.point.lng], view.zoom).add(offset);
      const center = map.unproject(px, view.zoom);
      if (animate) map.flyTo(center, view.zoom, { duration: 0.9 });
      else map.setView(center, view.zoom, { animate: false });
      break;
    }
  }
}
