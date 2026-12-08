import { useEffect, useMemo, useState } from 'react';
import { Circle, Pane, Polygon, Polyline } from 'react-leaflet';
import type { Location } from '../../types';

/**
 * Home-screen "explorer's map": everything outside the land is faded like blank paper,
 * the land gets an ink outline, and a soft green wash spreads around every place already learned,
 * so the country fills with colour as the player studies.
 */

type Ring = [number, number][]; // [lng, lat]

/** A watercolour blob around each learned place. Overlapping blobs merge into regions. */
export const WASH_RADIUS_M = 13000;
export const WASH_COLOR = '#5E7A3E';

const WORLD: [number, number][] = [
  [-85, -180],
  [-85, 180],
  [85, 180],
  [85, -180],
];

let landCache: [number, number][] | null = null;
function useLand() {
  const [land, setLand] = useState(landCache);
  useEffect(() => {
    if (land) return;
    let alive = true;
    import('../../data/overlays/land.json').then((m) => {
      landCache = (m.default as { ring: Ring }).ring.map(([lng, lat]) => [lat, lng]);
      if (alive) setLand(landCache);
    });
    return () => {
      alive = false;
    };
  }, [land]);
  return land;
}

/** One wash blob per ~5 km cell is enough – hundreds of overlapping blobs only cost frames. */
function thin(places: Location[]): Location[] {
  const seen = new Set<string>();
  return places.filter((p) => {
    const key = `${Math.round(p.lat / 0.045)}:${Math.round(p.lng / 0.054)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function ProgressLayer({ places }: { places: Location[] }) {
  const land = useLand();
  const blobs = useMemo(() => thin(places), [places]);
  return (
    <>
      {/* Soft edges: the pane is blurred and multiplied onto the relief, like a wash of paint. */}
      <Pane name="eq-wash" style={{ zIndex: 340, filter: 'blur(5px)', mixBlendMode: 'multiply' }}>
        {blobs.map((p) => (
          <Circle
            key={p.id}
            center={[p.lat, p.lng]}
            radius={WASH_RADIUS_M}
            interactive={false}
            pathOptions={{ stroke: false, fillColor: WASH_COLOR, fillOpacity: 0.42 }}
          />
        ))}
      </Pane>
      {land && (
        <Pane name="eq-fog" style={{ zIndex: 350 }}>
          <Polygon
            positions={[WORLD, land]}
            interactive={false}
            pathOptions={{ stroke: false, fillColor: '#F1E8D3', fillOpacity: 0.62 }}
          />
          <Polyline
            positions={[...land, land[0]]}
            interactive={false}
            pathOptions={{ color: '#2A2118', weight: 1.6, opacity: 0.75, lineJoin: 'round' }}
          />
        </Pane>
      )}
    </>
  );
}
