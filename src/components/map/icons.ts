import L from 'leaflet';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { CATEGORIES, CATEGORY_ORDER } from '../../lib/meta';
import type { Category } from '../../types';

const iconSvgCache = new Map<Category, string>();

function categorySvg(category: Category): string {
  let svg = iconSvgCache.get(category);
  if (!svg) {
    // Render the lucide icon once into a detached node and reuse its SVG markup
    // (much lighter than pulling react-dom/server into the bundle).
    const host = document.createElement('div');
    const root = createRoot(host);
    flushSync(() =>
      root.render(createElement(CATEGORIES[category].Icon, { size: 16, strokeWidth: 2.4, color: '#fff' })),
    );
    svg = host.innerHTML;
    root.unmount();
    iconSvgCache.set(category, svg);
  }
  return svg;
}

// Warm the cache at module load, so no React render ever happens inside another render.
if (typeof document !== 'undefined') CATEGORY_ORDER.forEach(categorySvg);

const QUESTION_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>';

/**
 * Tear-drop pin. The outer element is positioned by Leaflet; the inner one carries the
 * drop animation so the two transforms never fight.
 */
export function pinIcon(opts: { color: string; category?: Category; drop?: boolean; size?: number }) {
  const size = opts.size ?? 34;
  const inner = opts.category ? categorySvg(opts.category) : QUESTION_SVG;
  return L.divIcon({
    className: 'eq-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    tooltipAnchor: [0, -size],
    popupAnchor: [0, -size],
    html: `<div class="eq-pin ${opts.drop ? 'eq-pin--drop' : ''}" style="--pin:${opts.color};--size:${size}px"><div class="eq-pin__head"><span class="eq-pin__icon">${inner}</span></div><div class="eq-pin__shadow"></div></div>`,
  });
}

/** The player's own guess: a dark target dot with a soft pulse. */
export function guessIcon(pending = false) {
  return L.divIcon({
    className: 'eq-marker',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div class="eq-guess ${pending ? 'eq-guess--pending' : ''}"><span></span></div>`,
  });
}

/** Numbered dot used on the summary map. */
export function numberIcon(n: number, color: string) {
  return L.divIcon({
    className: 'eq-marker',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    tooltipAnchor: [0, -14],
    html: `<div class="eq-num" style="--pin:${color}">${n}</div>`,
  });
}

/** Floating distance badge (zero-size anchor, the badge centres itself with CSS). */
export function badgeIcon(text: string, color: string) {
  return L.divIcon({
    className: 'eq-marker eq-marker--badge',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div class="eq-badge" style="--badge:${color}">${text}</div>`,
  });
}

const dotCache = new Map<string, L.DivIcon>();

/**
 * Small coloured dot with a generous invisible hit area (good for fingers), used for the atlas,
 * the "places you've learned" map and the reference cities.
 */
export function dotIcon(color: string, size = 12, variant: 'place' | 'anchor' = 'place') {
  const key = `${color}-${size}-${variant}`;
  let icon = dotCache.get(key);
  if (!icon) {
    icon = L.divIcon({
      className: 'eq-marker',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      tooltipAnchor: [0, -8],
      html: `<div class="eq-dot eq-dot--${variant}" style="--pin:${color};--dot:${size}px"></div>`,
    });
    dotCache.set(key, icon);
  }
  return icon;
}

const pinCache = new Map<string, L.DivIcon>();

/** Cached variant of pinIcon for lists of markers, so React-Leaflet doesn't reset icons on every render. */
export function cachedPin(color: string, category?: Category, size = 34) {
  const key = `${color}-${category ?? 'q'}-${size}`;
  let icon = pinCache.get(key);
  if (!icon) {
    icon = pinIcon({ color, category, size });
    pinCache.set(key, icon);
  }
  return icon;
}
