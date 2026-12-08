import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { formatKm, midpoint } from '../../lib/geo';
import { CATEGORIES, QUALITY_META } from '../../lib/meta';
import type { Answer, LatLng, Location } from '../../types';
import { badgeIcon, cachedPin, dotIcon, guessIcon, numberIcon, pinIcon } from './icons';
import { Overlays } from './Overlays';
import { ProgressLayer } from './ProgressLayer';
import { getBaseLayer } from './tileLayers';
import type { OverlayPrefs } from '../../lib/storage';
import {
  applyView,
  clampCenter,
  ISRAEL_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  type MapView,
} from './viewport';

/** A reference city drawn on the map to help orientation. */
export interface MapAnchor {
  name: string;
  lat: number;
  lng: number;
}

export type MapScene =
  | { kind: 'idle' }
  | { kind: 'pinpoint-question'; pending: LatLng | null; anchor?: MapAnchor }
  | { kind: 'identify-question'; target: Location }
  | { kind: 'pinpoint-result'; answer: Answer }
  | { kind: 'identify-result'; answer: Answer; chosen?: Location }
  | { kind: 'summary'; answers: Answer[] }
  /** Lesson: introduce one place, with the ones already met and a reference city. */
  | { kind: 'learn'; current: Location; others: Location[]; anchor?: MapAnchor }
  /** A set of places: tear-drop pins with names (lesson recap) or small dots (atlas, home). */
  | {
      kind: 'places';
      places: Location[];
      style: 'pins' | 'dots';
      labels: boolean;
      selectedId?: string;
      interactive?: boolean;
      /** Home screen: fade the world outside the land and wash the learned areas in colour. */
      progress?: boolean;
    }
  /** "Which pin is X?" – identical pins, tap one. */
  | { kind: 'pick-question'; options: Location[] }
  | { kind: 'pick-result'; options: Location[]; target: Location; chosenId: string };

interface GameMapProps {
  scene: MapScene;
  view: MapView;
  layerId: string;
  onMapClick?: (p: LatLng) => void;
  onPendingMove?: (p: LatLng) => void;
  onPinClick?: (id: string) => void;
  overlays: OverlayPrefs;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function GameMap({ scene, view, layerId, onMapClick, onPendingMove, onPinClick, overlays }: GameMapProps) {
  const layer = getBaseLayer(layerId);
  const clickable = scene.kind === 'pinpoint-question';
  const tapPins = scene.kind === 'pick-question' || (scene.kind === 'places' && !!scene.interactive);

  return (
    <MapContainer
      className={`h-full w-full ${clickable ? 'eq-map--clickable' : ''} ${layer.id === 'satellite' ? '' : 'eq-map--antique'}`}
      bounds={ISRAEL_BOUNDS}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      zoomSnap={0.25}
      zoomDelta={0.5}
      zoomControl={false}
      doubleClickZoom={!clickable && !tapPins}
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
      {scene.kind === 'places' && scene.progress && <ProgressLayer places={scene.places} />}
      <Overlays prefs={overlays} />
      <ViewController view={view} />
      {import.meta.env.DEV && <DevHook />}
      <ClickHandler enabled={clickable} onClick={onMapClick} />
      <SceneLayer scene={scene} onPendingMove={onPendingMove} onPinClick={onPinClick} />
    </MapContainer>
  );
}

/** Development only: lets automated tests reach the map (stripped from production builds). */
function DevHook() {
  const map = useMap();
  useEffect(() => {
    (window as unknown as { __eqMap?: L.Map }).__eqMap = map;
  }, [map]);
  return null;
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
  onPinClick,
}: {
  scene: MapScene;
  onPendingMove?: (p: LatLng) => void;
  onPinClick?: (id: string) => void;
}) {
  switch (scene.kind) {
    case 'idle':
      return null;
    case 'pinpoint-question':
      return (
        <>
          {scene.anchor && <AnchorMarker anchor={scene.anchor} />}
          {scene.pending && <PendingGuess point={scene.pending} onMove={onPendingMove} />}
        </>
      );
    case 'identify-question':
      return (
        <Marker
          position={[scene.target.lat, scene.target.lng]}
          icon={pinIcon({ color: '#2A2118', drop: true, size: 40 })}
          interactive={false}
        />
      );
    case 'pinpoint-result':
      return <PinpointResult key={scene.answer.location.id} answer={scene.answer} />;
    case 'identify-result':
      return <IdentifyResult answer={scene.answer} chosen={scene.chosen} />;
    case 'summary':
      return <SummaryLayer answers={scene.answers} />;
    case 'learn':
      return <LearnLayer current={scene.current} others={scene.others} anchor={scene.anchor} />;
    case 'places':
      // Remount when the label mode changes: Leaflet can't switch a tooltip between permanent and hover.
      return <PlacesLayer key={`${scene.style}-${scene.labels}`} scene={scene} onPinClick={onPinClick} />;
    case 'pick-question':
      return <PickLayer options={scene.options} onPinClick={onPinClick} />;
    case 'pick-result':
      return <PickResult options={scene.options} target={scene.target} chosenId={scene.chosenId} />;
  }
}

function AnchorMarker({ anchor }: { anchor: MapAnchor }) {
  return (
    <Marker position={[anchor.lat, anchor.lng]} icon={dotIcon('#4A3D2E', 9, 'anchor')} interactive={false}>
      <Tooltip permanent direction="bottom" offset={[0, 4]} className="eq-tooltip eq-tooltip--anchor">
        {anchor.name}
      </Tooltip>
    </Marker>
  );
}

function LearnLayer({ current, others, anchor }: { current: Location; others: Location[]; anchor?: MapAnchor }) {
  const icon = useMemo(
    () => pinIcon({ color: CATEGORIES[current.category].color, category: current.category, drop: true, size: 42 }),
    [current],
  );
  return (
    <>
      {anchor && <AnchorMarker anchor={anchor} />}
      {others.map((o) => (
        <Marker
          key={o.id}
          position={[o.lat, o.lng]}
          icon={cachedPin(CATEGORIES[o.category].color, o.category, 26)}
          interactive={false}
          opacity={0.8}
        >
          <Tooltip permanent direction="top" className="eq-tooltip eq-tooltip--muted">
            {o.name}
          </Tooltip>
        </Marker>
      ))}
      <Marker key={current.id} position={[current.lat, current.lng]} icon={icon} interactive={false} zIndexOffset={800}>
        <Tooltip permanent direction="top" className="eq-tooltip">
          {current.name}
        </Tooltip>
      </Marker>
    </>
  );
}

/** Above this many dots a scene is drawn on canvas. */
const MANY_DOTS = 250;

function PlacesLayer({
  scene,
  onPinClick,
}: {
  scene: Extract<MapScene, { kind: 'places' }>;
  onPinClick?: (id: string) => void;
}) {
  const { places, style, labels, selectedId, interactive } = scene;
  // Hundreds of localities: plain DOM markers get sluggish on phones, so draw them on one canvas.
  const many = style === 'dots' && !labels && places.length > MANY_DOTS;
  const renderer = useMemo(() => (many ? L.canvas({ padding: 0.3 }) : undefined), [many]);
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  // Pinheads at country scale, real dots once zoomed in.
  const dotR = zoom <= 8 ? 2.2 : zoom <= 9 ? 3 : zoom <= 10 ? 4 : 5;
  return (
    <>
      {places.map((p) => {
        const color = CATEGORIES[p.category].color;
        const selected = p.id === selectedId;
        const handlers = interactive && onPinClick ? { click: () => onPinClick(p.id) } : undefined;
        if (many && !selected) {
          return (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lng]}
              radius={p.yishuv ? dotR : dotR + 1.5}
              renderer={renderer}
              interactive={!!handlers}
              eventHandlers={handlers}
              pathOptions={{ color: '#F7F0DE', weight: zoom <= 8 ? 0.6 : 1.2, fillColor: color, fillOpacity: 0.95 }}
            >
              {interactive && (
                <Tooltip direction="top" offset={[0, -4]} className="eq-tooltip eq-tooltip--muted">
                  {p.name}
                </Tooltip>
              )}
            </CircleMarker>
          );
        }
        if (selected) {
          return (
            <Marker
              key={`${p.id}-sel`}
              position={[p.lat, p.lng]}
              icon={pinIcon({ color, category: p.category, drop: true, size: 40 })}
              zIndexOffset={1000}
              eventHandlers={handlers}
              interactive={!!handlers}
            >
              <Tooltip permanent direction="top" className="eq-tooltip">
                {p.name}
              </Tooltip>
            </Marker>
          );
        }
        return (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={style === 'pins' ? cachedPin(color, p.category, 30) : dotIcon(color)}
            eventHandlers={handlers}
            interactive={!!handlers}
            keyboard={false}
          >
            {(labels || interactive) && (
              <Tooltip
                permanent={labels}
                direction="top"
                className={`eq-tooltip ${style === 'dots' || places.length > 3 ? 'eq-tooltip--muted' : ''}`}
              >
                {p.name}
              </Tooltip>
            )}
          </Marker>
        );
      })}
    </>
  );
}

function PickLayer({ options, onPinClick }: { options: Location[]; onPinClick?: (id: string) => void }) {
  return (
    <>
      {options.map((o, i) => (
        <Marker
          key={o.id}
          position={[o.lat, o.lng]}
          icon={cachedPin('#2A2118', undefined, 38)}
          zIndexOffset={i}
          eventHandlers={{ click: () => onPinClick?.(o.id) }}
          title="בחרו את הסיכה הזאת"
        />
      ))}
    </>
  );
}

function PickResult({ options, target, chosenId }: { options: Location[]; target: Location; chosenId: string }) {
  const wrong = chosenId !== target.id ? options.find((o) => o.id === chosenId) : undefined;
  return (
    <>
      {options
        .filter((o) => o.id !== target.id && o.id !== chosenId)
        .map((o) => (
          <Marker key={o.id} position={[o.lat, o.lng]} icon={cachedPin('#A39478', undefined, 28)} interactive={false} opacity={0.55} />
        ))}
      {wrong && (
        <Marker position={[wrong.lat, wrong.lng]} icon={cachedPin('#8C2A1E', wrong.category, 32)} interactive={false}>
          <Tooltip permanent direction="top" className="eq-tooltip eq-tooltip--muted">
            {wrong.name}
          </Tooltip>
        </Marker>
      )}
      <Marker
        key={`t-${target.id}`}
        position={[target.lat, target.lng]}
        icon={pinIcon({ color: CATEGORIES[target.category].color, category: target.category, drop: true, size: 42 })}
        interactive={false}
        zIndexOffset={1000}
      >
        <Tooltip permanent direction="top" className="eq-tooltip eq-tooltip--good">
          {target.name}
        </Tooltip>
      </Marker>
    </>
  );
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
          icon={pinIcon({ color: '#A39478', category: chosen.category, size: 28 })}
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
