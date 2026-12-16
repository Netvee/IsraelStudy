import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameMap, type MapScene } from './components/map/GameMap';
import { DEFAULT_LAYER_ID, getBaseLayer } from './components/map/tileLayers';
import type { MapView, ViewSpec } from './components/map/viewport';
import { MapControls } from './components/MapControls';
import { AtlasFlow } from './flows/AtlasFlow';
import { ExamFlow } from './flows/ExamFlow';
import { HomeFlow } from './flows/HomeFlow';
import { LessonFlow } from './flows/LessonFlow';
import { ReviewFlow } from './flows/ReviewFlow';
import { setMusicEnabled, setMusicZone, setSfxEnabled, sfx, unlockAudio, type MusicZone } from './lib/audio';
import { getLesson } from './lib/curriculum';
import {
  completeLesson,
  demote,
  loadProgress,
  recordReview,
  resetProgress,
  saveProgress,
  type Progress,
} from './lib/progress';
import {
  loadAudioPrefs,
  loadMapLayer,
  loadOverlays,
  saveAudioPrefs,
  saveMapLayer,
  saveOverlays,
  type OverlayId,
} from './lib/storage';
import { StageContext, type StageApi, type StageHandlers } from './stage';
import type { LatLng } from './types';

type Route =
  | { kind: 'home' }
  | { kind: 'lesson'; lessonId: string }
  | { kind: 'review'; nonce: number }
  | { kind: 'exam' }
  | { kind: 'atlas' };

let viewNonce = 0;

const REGION_MUSIC: Record<string, MusicZone> = {
  'golan-galilee': 'hills',
  'coast-shephelah': 'hills',
  'jerusalem-judea-samaria': 'temple',
  'jordan-deadsea': 'temple',
  'negev-arava': 'temple',
};

function musicZoneFor(route: Route): MusicZone {
  if (route.kind === 'exam') return 'turbo';
  if (route.kind !== 'lesson') return 'home';
  const unitId = getLesson(route.lessonId)?.unitId ?? '';
  return REGION_MUSIC[unitId.replace(/^y-/, '')] ?? 'home';
}

export default function App() {
  const [route, setRoute] = useState<Route>({ kind: 'home' });
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [audio, setAudio] = useState(loadAudioPrefs);
  const [layerId, setLayerId] = useState(() => getBaseLayer(loadMapLayer() ?? DEFAULT_LAYER_ID).id);
  const [overlays, setOverlays] = useState(loadOverlays);
  const [scene, setScene] = useState<MapScene>({ kind: 'idle' });
  const [view, setViewState] = useState<MapView>({ kind: 'country', nonce: 0 });
  const [hudSlot, setHudSlot] = useState<HTMLElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const handlers = useRef<StageHandlers>({});

  /* ---------- stage (shared map) ---------- */
  const setView = useCallback((v: ViewSpec) => setViewState({ ...v, nonce: ++viewNonce } as MapView), []);
  const stage: StageApi = useMemo(() => ({ setScene, setView, handlers, hudSlot }), [setView, hudSlot]);
  const onMapClick = useCallback((p: LatLng) => handlers.current.onMapClick?.(p), []);
  const onPendingMove = useCallback((p: LatLng) => handlers.current.onPendingMove?.(p), []);
  const onPinClick = useCallback((id: string) => handlers.current.onPinClick?.(id), []);

  /* ---------- progress ---------- */
  const updateProgress = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((prev) => {
      const next = fn(prev);
      saveProgress(next);
      return next;
    });
  }, []);
  const learned = useMemo(() => new Set(Object.keys(progress.places)), [progress.places]);
  const lessonsDone = useMemo(() => new Set(progress.lessonsDone), [progress.lessonsDone]);

  const onLessonComplete = useCallback(
    (lessonId: string, placeIds: string[]) => updateProgress((p) => completeLesson(p, lessonId, placeIds)),
    [updateProgress],
  );
  const onReviewResult = useCallback(
    (id: string, correct: boolean, ahead: boolean) => {
      // Practising ahead of schedule never promotes a place, but a slip still sends it back.
      if (ahead && correct) return;
      updateProgress((p) => recordReview(p, id, correct));
    },
    [updateProgress],
  );
  const onExamWrong = useCallback((id: string) => updateProgress((p) => demote(p, id)), [updateProgress]);

  const goHome = useCallback(() => setRoute({ kind: 'home' }), []);
  const openLesson = useCallback((lessonId: string) => {
    unlockAudio();
    setRoute({ kind: 'lesson', lessonId });
  }, []);

  /* ---------- audio ---------- */
  useEffect(() => setSfxEnabled(audio.sfx), [audio.sfx]);
  useEffect(() => {
    // Browsers only allow audio after a user gesture – unlock on the first tap/click.
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Each part of the app has its own theme: the main theme at home, a regional one in lessons,
  // and the fast one in the exam. Changing area crossfades between them.
  useEffect(() => setMusicZone(musicZoneFor(route)), [route]);

  const toggleSfx = () => {
    const next = { ...audio, sfx: !audio.sfx };
    setAudio(next);
    saveAudioPrefs(next);
    setSfxEnabled(next.sfx);
    if (next.sfx) sfx.tap();
  };

  const toggleMusic = async () => {
    const want = !audio.music;
    const result = await setMusicEnabled(want);
    if (result === 'blocked') {
      setToast('הדפדפן חסם את הניגון. נסו שוב.');
      return;
    }
    const next = { ...audio, music: want };
    setAudio(next);
    saveAudioPrefs(next);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const changeLayer = (id: string) => {
    setLayerId(id);
    saveMapLayer(id);
  };

  const toggleOverlay = (id: OverlayId) => {
    const next = { ...overlays, [id]: !overlays[id] };
    setOverlays(next);
    saveOverlays(next);
  };

  /* ---------- screens ---------- */
  let screen;
  switch (route.kind) {
    case 'home':
      screen = (
        <HomeFlow
          progress={progress}
          onOpenLesson={openLesson}
          onReview={() => setRoute({ kind: 'review', nonce: Date.now() })}
          onExam={() => setRoute({ kind: 'exam' })}
          onAtlas={() => setRoute({ kind: 'atlas' })}
          onReset={() => setProgress(resetProgress())}
        />
      );
      break;
    case 'lesson':
      screen = (
        <LessonFlow
          key={route.lessonId}
          lessonId={route.lessonId}
          lessonsDone={lessonsDone}
          onComplete={onLessonComplete}
          onOpenLesson={openLesson}
          onExit={goHome}
        />
      );
      break;
    case 'review':
      screen = <ReviewFlow key={route.nonce} progress={progress} onResult={onReviewResult} onExit={goHome} />;
      break;
    case 'exam':
      screen = <ExamFlow learned={learned} onWrong={onExamWrong} onExit={goHome} />;
      break;
    case 'atlas':
      screen = <AtlasFlow progress={progress} onExit={goHome} />;
      break;
  }

  return (
    <StageContext.Provider value={stage}>
      <div className="fixed inset-0 overflow-hidden bg-paper">
        <div className="absolute inset-0 z-0" dir="ltr">
          <GameMap
            scene={scene}
            view={view}
            layerId={layerId}
            onMapClick={onMapClick}
            onPendingMove={onPendingMove}
            onPinClick={onPinClick}
            overlays={overlays}
          />
        </div>

        <header
          id="hud"
          className="pointer-events-none fixed inset-x-0 top-0 z-[1050] flex items-start gap-2 p-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:p-3"
        >
          <div ref={setHudSlot} className="flex min-w-0 flex-1 items-start" />
          <div className="shrink-0">
            <MapControls
              sfxOn={audio.sfx}
              musicOn={audio.music}
              layerId={layerId}
              onToggleSfx={toggleSfx}
              onToggleMusic={toggleMusic}
              onLayer={changeLayer}
              overlays={overlays}
              onToggleOverlay={toggleOverlay}
            />
          </div>
        </header>

        {screen}

        {toast && (
          <div
            role="status"
            className="eq-fade-up fixed inset-x-3 top-20 z-[1100] mx-auto max-w-md rounded-2xl bg-ink/90 px-4 py-3 text-center text-sm text-white shadow-lg"
          >
            {toast}
          </div>
        )}
      </div>
    </StageContext.Provider>
  );
}
