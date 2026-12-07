import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import type L from 'leaflet';
import { formatKm, midpoint } from '../../lib/geo';
import { CATEGORIES, QUALITY_META } from '../../lib/meta';
import type { Answer, LatLng, Location } from '../../types';
import { badgeIcon, guessIcon, numberIcon, pinIcon } from './icons';
import { getBaseLayer } from './tileLayers';
import {
  applyView,
  clampCenter,
  ISRAEL_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  type MapView,
} from './viewport';

export type MapScene =
  | { kind: 'idle' }
  | { kind: 'pinpoint-question'; pending: LatLng | null }
  | { kind: 'identify-question'; target: Location }
  | { kind: 'pinpoint-result'; answer: Answer }
  | { kind: 'identify-result'; answer: Answer; chosen?: Location }
  | { kind: 'summary'; answers: Answer[] };

interface GameMapProps {
  scene: MapScene;
  view: MapView;
  layerId: string;
  onMapClick?: (p: LatLng) => void;
  onPendingMove?: (p: LatLng) => void;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function GameMap({ scene, view, layerId, onMapClick, onPendingMove }: GameMapProps) {
  const layer = getBaseLayer(layerId);
  const clickable = scene.kind === 'pinpoint-question';

  return (
    <MapContainer
      className={`h-full w-full ${clickable ? 'eq-map--clickable' : ''}`}
      bounds={ISRAEL_BOUNDS}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      zoomSnap={0.25}
      zoomDelta={0.5}
      zoomControl={false}
      doubleClickZoom={!clickable}
      worldCopyJump={false}
      attributionControl
    >
      <TileLayer
        key={layer.id}
        url={layer.url}
        attribution={layer.attribution}
        maxNativeZoom={layer.maxNativeZoom}
        maxZoom={MAX_ZOOM}
      />
      <ViewController view={view} />
      <ClickHandler enabled={clickable} onClick={onMapClick} />
      <SceneLayer scene={scene} onPendingMove={onPendingMove} />
    </MapContainer>
  );
}

function ViewController({ view }: { view: MapView }) {
  const map = useMap();
  useEffect(() => {
    // Wait a frame or two so the floating cards have their final size before we measure them.
    const t = window.setTimeout(() => applyView(map, view, !prefersReducedMotion()), 60);
    return () => window.clearTimeout(t);
    // `nonce` makes every requested view a new instruction, even with identical coordinates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, view.nonce]);
  return null;
}

function ClickHandler({ enabled, onClick }: { enabled: boolean; onClick?: (p: LatLng) => void }) {
  const map = useMapEvents({
    click(e) {
      if (enabled && onClick) onClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
    dragend() {
      clampCenter(map);
    },
    zoomend() {
      clampCenter(map);
    },
  });
  return null;
}

function SceneLayer({
  scene,
  onPendingMove,
}: {
  scene: MapScene;
  onPendingMove?: (p: LatLng) => void;
}) {
  switch (scene.kind) {
    case 'idle':
      return null;
    case 'pinpoint-question':
      return scene.pending ? <PendingGuess point={scene.pending} onMove={onPendingMove} /> : null;
    case 'identify-question':
      return (
        <Marker
          position={[scene.target.lat, scene.target.lng]}
          icon={pinIcon({ color: '#1F2937', drop: true, size: 40 })}
          interactive={false}
        />
      );
    case 'pinpoint-result':
      return <PinpointResult key={scene.answer.location.id} answer={scene.answer} />;
    case 'identify-result':
      return <IdentifyResult answer={scene.answer} chosen={scene.chosen} />;
    case 'summary':
      return <SummaryLayer answers={scene.answers} />;
  }
}

function PendingGuess({ point, onMove }: { point: LatLng; onMove?: (p: LatLng) => void }) {
  const icon = useMemo(() => guessIcon(true), []);
  const ref = useRef<L.Marker>(null);
  return (
    <Marker
      ref={ref}
      position={[point.lat, point.lng]}
      icon={icon}
      draggable
      autoPan
      eventHandlers={{
        dragend: () => {
          const ll = ref.current?.getLatLng();
          if (ll && onMove) onMove({ lat: ll.lat, lng: ll.lng });
        },
      }}
    />
  );
}

/** Dashed line that "draws" itself from the guess to the real location, then the true pin drops. */
function PinpointResult({ answer }: { answer: Answer }) {
  const guess = answer.guess!;
  const target = answer.location;
  const color = QUALITY_META[answer.quality].color;
  const [progress, setProgress] = useState(prefersReducedMotion() ? 1 : 0);

  useEffect(() => {
    if (progress >= 1) return;
    const duration = 750;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setProgress(1 - (1 - t) ** 3); // ease-out
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // run once per answer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const end: LatLng = {
    lat: guess.lat + (target.lat - guess.lat) * progress,
    lng: guess.lng + (target.lng - guess.lng) * progress,
  };
  const done = progress >= 1;
  const km = answer.distanceKm ?? 0;
  const badgeAt = km < 3 ? { lat: target.lat + 0.03, lng: target.lng } : midpoint(guess, target);

  return (
    <>
      <Marker position={[guess.lat, guess.lng]} icon={guessIcon(false)} interactive={false} />
      {km >= 0.3 && (
        <Polyline
          positions={[
            [guess.lat, guess.lng],
            [end.lat, end.lng],
          ]}
          pathOptions={{
            color,
            weight: 3.5,
            opacity: 0.95,
            dashArray: '2 9',
            lineCap: 'round',
            className: 'eq-line',
          }}
          interactive={false}
        />
      )}
      {done && (
        <>
          <Marker
            position={[target.lat, target.lng]}
            icon={pinIcon({ color: CATEGORIES[target.category].color, category: target.category, drop: true })}
            interactive={false}
          />
          <Marker
            position={[badgeAt.lat, badgeAt.lng]}
            icon={badgeIcon(formatKm(km), color)}
            interactive={false}
            zIndexOffset={1000}
          />
        </>
      )}
    </>
  );
}

function IdentifyResult({ answer, chosen }: { answer: Answer; chosen?: Location }) {
  const target = answer.location;
  return (
    <>
      {chosen && !answer.correct && (
        <Marker
          position={[chosen.lat, chosen.lng]}
          icon={pinIcon({ color: '#9CA3AF', category: chosen.category, size: 28 })}
          interactive={false}
        >
          <Tooltip permanent direction="top" className="eq-tooltip eq-tooltip--muted">
            {chosen.name}
          </Tooltip>
        </Marker>
      )}
      <Marker
        position={[target.lat, target.lng]}
        icon={pinIcon({ color: CATEGORIES[target.category].color, category: target.category, size: 40 })}
        interactive={false}
        zIndexOffset={500}
      >
        <Tooltip permanent direction="top" className="eq-tooltip">
          {target.name}
        </Tooltip>
      </Marker>
    </>
  );
}

function SummaryLayer({ answers }: { answers: Answer[] }) {
  return (
    <>
      {answers.map((a, i) => {
        const color = QUALITY_META[a.quality].color;
        const t = a.location;
        return (
          <Fragment key={`${t.id}-${i}`}>
            {a.guess && (
              <>
                <Polyline
                  positions={[
                    [a.guess.lat, a.guess.lng],
                    [t.lat, t.lng],
                  ]}
                  pathOptions={{ color, weight: 2, opacity: 0.7, dashArray: '2 7' }}
                  interactive={false}
                />
                <Marker position={[a.guess.lat, a.guess.lng]} icon={guessIcon(false)} interactive={false} opacity={0.6} />
              </>
            )}
            <Marker position={[t.lat, t.lng]} icon={numberIcon(i + 1, color)}>
              <Tooltip direction="top" className="eq-tooltip">
                {t.name}
                {a.distanceKm !== undefined ? ` · ${formatKm(a.distanceKm)}` : ''}
              </Tooltip>
            </Marker>
          </Fragment>
        );
      })}
    </>
  );
}
