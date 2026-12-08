import { CalendarCheck, Home, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlowHud } from '../components/FlowHud';
import type { MapScene } from '../components/map/GameMap';
import { Sheet } from '../components/Sheet';
import { Button } from '../components/ui';
import { usePractice, type PracticeItem } from '../hooks/usePractice';
import { sfx } from '../lib/audio';
import { dueIds, type Progress } from '../lib/progress';
import { ALL_LOCATIONS, buildOptions, getLocation } from '../lib/questions';
import { shuffle } from '../lib/random';
import { useMapScene, useStage } from '../stage';
import type { Location } from '../types';
import { PracticeSession } from './PracticeSession';

const SESSION_SIZE = 12;
const TOLERANCE_KM = 12;

interface ReviewFlowProps {
  progress: Progress;
  onResult: (id: string, correct: boolean, ahead: boolean) => void;
  onExit: () => void;
}

/** Picks today's review: due places first; if none are due, the weakest learned ones ("practice ahead"). */
function buildSession(progress: Progress): { items: PracticeItem[]; ahead: boolean } {
  let ids = dueIds(progress).slice(0, SESSION_SIZE);
  let ahead = false;
  if (ids.length === 0) {
    ahead = true;
    ids = Object.entries(progress.places)
      .sort((a, b) => a[1].box - b[1].box || a[1].due - b[1].due)
      .slice(0, 8)
      .map(([id]) => id);
  }
  const items = shuffle(ids)
    .filter((id) => getLocation(id))
    .map((id): PracticeItem => {
      const box = progress.places[id]?.box ?? 1;
      // Young memories: recognise the place. Older ones: recall it on an empty map.
      return box <= 2
        ? { key: `id-${id}`, locationId: id, kind: 'identify', options: buildOptions(getLocation(id)!), tries: 0 }
        : { key: `pin-${id}`, locationId: id, kind: 'pinpoint', tries: 0 };
    });
  return { items, ahead };
}

export function ReviewFlow({ progress, onResult, onExit }: ReviewFlowProps) {
  const [session] = useState(() => buildSession(progress));
  const practice = usePractice({
    toleranceKm: () => TOLERANCE_KM,
    // Only the first answer about a place moves it between boxes.
    onResult: (item, correct) => {
      if (item.tries === 0) onResult(item.locationId, correct, session.ahead);
    },
  });

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    practice.actions.start(session.items);
  }, [practice.actions, session.items]);

  const sessionPlaces = useMemo(() => session.items.map((i) => getLocation(i.locationId)!), [session.items]);
  const ps = practice.state;
  const finished = started.current && ps.done;
  useEffect(() => {
    if (finished) sfx.finish();
  }, [finished]);

  return (
    <>
      <FlowHud
        title={session.ahead ? 'תרגול נוסף' : 'חזרה יומית'}
        progress={ps.total ? ps.solved / ps.total : 0}
        meta={ps.total ? `${ps.solved}/${ps.total}` : undefined}
        onClose={onExit}
        confirmClose={!finished}
        closeLabel="יציאה מהחזרה"
      />
      {finished ? (
        <ReviewSummary
          places={sessionPlaces}
          firstTry={ps.firstTry}
          mistakes={ps.mistakes}
          onExit={onExit}
        />
      ) : (
        <PracticeSession
          practice={practice}
          toleranceKm={() => TOLERANCE_KM}
          pinpointView={(item) => {
            const loc = getLocation(item.locationId)!;
            // Frame the whole region, so the player recalls the place without the answer being centred.
            return { kind: 'bounds', points: ALL_LOCATIONS.filter((l) => l.region === loc.region), maxZoom: 9 };
          }}
        />
      )}
    </>
  );
}

function ReviewSummary({
  places,
  firstTry,
  mistakes,
  onExit,
}: {
  places: Location[];
  firstTry: number;
  mistakes: string[];
  onExit: () => void;
}) {
  const scene: MapScene = useMemo(() => ({ kind: 'places', places, style: 'pins', labels: true }), [places]);
  useMapScene(scene);
  const { setView } = useStage();
  useEffect(() => setView({ kind: 'bounds', points: places, maxZoom: 10 }), [places, setView]);

  return (
    <Sheet
      resetKey="review-summary"
      header={
        <div className="flex items-center gap-3">
          <span className="eq-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-deep text-white">
            <CalendarCheck size={24} aria-hidden />
          </span>
          <div>
            <h2 className="text-xl leading-tight font-extrabold text-ink">החזרה הושלמה</h2>
            <p className="text-sm text-ink/65">
              {firstTry} מתוך {places.length} נזכרתם כבר בפעם הראשונה
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {mistakes.length > 0 ? (
          <div className="rounded-2xl bg-white/70 p-3 ring-1 ring-ink/5">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-ink">
              <RotateCcw size={15} className="text-terra" aria-hidden />
              יחזרו אליכם מחר:
            </p>
            <p className="text-sm text-ink/75">{mistakes.map((id) => getLocation(id)?.name).join(' · ')}</p>
          </div>
        ) : (
          <p className="text-sm text-ink/70">מצוין! כל המקומות עברו לשלב הבא – הם יחזרו בעוד כמה ימים.</p>
        )}
        <Button className="w-full text-lg" autoFocus onClick={onExit}>
          <Home size={18} aria-hidden />
          חזרה למסלול
        </Button>
      </div>
    </Sheet>
  );
}
