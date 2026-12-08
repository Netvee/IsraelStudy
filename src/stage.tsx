import { createContext, useContext, useEffect, useLayoutEffect, type MutableRefObject, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { MapScene } from './components/map/GameMap';
import type { ViewSpec } from './components/map/viewport';
import type { LatLng } from './types';

/**
 * The map is one shared, always-mounted component (no tile reloads between screens).
 * Each screen ("flow") tells it what to draw through this context.
 */

export interface StageHandlers {
  onMapClick?: (p: LatLng) => void;
  onPendingMove?: (p: LatLng) => void;
  onPinClick?: (id: string) => void;
}

export interface StageApi {
  setScene: (scene: MapScene) => void;
  setView: (view: ViewSpec) => void;
  handlers: MutableRefObject<StageHandlers>;
  hudSlot: HTMLElement | null;
}

export const StageContext = createContext<StageApi | null>(null);

export function useStage(): StageApi {
  const ctx = useContext(StageContext);
  if (!ctx) throw new Error('useStage must be used inside <StageContext>');
  return ctx;
}

/**
 * Publish this screen's map scene and handlers. `scene` must be memoised by the caller
 * (a new object every render would re-render the app in a loop).
 */
export function useMapScene(scene: MapScene, handlers: StageHandlers = {}) {
  const { setScene, handlers: ref } = useStage();
  useEffect(() => setScene(scene), [scene, setScene]);
  useLayoutEffect(() => {
    ref.current = handlers;
  });
}

/** Render the screen's top-bar content into the shared header (next to the map controls). */
export function HudPortal({ children }: { children: ReactNode }) {
  const { hudSlot } = useStage();
  return hudSlot ? createPortal(children, hudSlot) : null;
}
