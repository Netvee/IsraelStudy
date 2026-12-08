import { ArrowLeft, ArrowRight, BookOpenCheck, Dumbbell, Home, PartyPopper, Play } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlowHud } from '../components/FlowHud';
import type { MapScene } from '../components/map/GameMap';
import { PlaceCard } from '../components/PlaceCard';
import { Sheet } from '../components/Sheet';
import { Button } from '../components/ui';
import { usePractice, type PracticeItem } from '../hooks/usePractice';
import { sfx } from '../lib/audio';
import {
  getLesson,
  isLessonUnlocked,
  lessonPlaces,
  lessonSpreadKm,
  nextLesson,
  orientationHint,
} from '../lib/curriculum';
import { haversineKm } from '../lib/geo';
import { CATEGORIES } from '../lib/meta';
import { shuffle } from '../lib/random';
import { useMapScene, useStage } from '../stage';
import type { Location } from '../types';
import { PracticeSession } from './PracticeSession';

interface LessonFlowProps {
  lessonId: string;
  lessonsDone: ReadonlySet<string>;
  onComplete: (lessonId: string, placeIds: string[]) => void;
  onOpenLesson: (lessonId: string) => void;
  onExit: () => void;
}

type Phase = { kind: 'intro'; step: number } | { kind: 'overview' } | { kind: 'practice' } | { kind: 'complete' };

export function LessonFlow({ lessonId, lessonsDone, onComplete, onOpenLesson, onExit }: LessonFlowProps) {
  const lesson = getLesson(lessonId)!;
  const places = useMemo(() => lessonPlaces(lesson), [lesson]);
  const [phase, setPhase] = useState<Phase>({ kind: 'intro', step: 0 });

  // Tolerance scales with the lesson's area: ~3 km inside Jerusalem, up to 20 km for country-wide lessons.
  const tolerance = useMemo(() => Math.min(20, Math.max(3, Math.round(lessonSpreadKm(places) * 0.15))), [places]);
  const practice = usePractice({ toleranceKm: () => tolerance });
  const saved = useRef(false);

  const startPractice = () => {
    sfx.tap();
    const picks: PracticeItem[] = shuffle(places).map((p) => ({
      key: `pick-${p.id}`,
      locationId: p.id,
      kind: 'pick',
      // Leave out places that sit practically on top of the target – their pins would overlap.
      options: shuffle(places.filter((o) => o.id === p.id || haversineKm(o, p) > 2.5)),
      tries: 0,
    }));
    const pins: PracticeItem[] = shuffle(places).map((p) => ({
      key: `pin-${p.id}`,
      locationId: p.id,
      kind: 'pinpoint',
      tries: 0,
    }));
    saved.current = false;
    practice.actions.start([...picks, ...pins]);
    setPhase({ kind: 'practice' });
  };

  // Practice finished → lesson complete (saved once).
  useEffect(() => {
    if (phase.kind === 'practice' && practice.state.done && !saved.current) {
      saved.current = true;
      onComplete(lesson.id, lesson.placeIds);
      sfx.finish();
      setPhase({ kind: 'complete' });
    }
  }, [phase.kind, practice.state.done, lesson, onComplete]);

  const n = places.length;
  const ps = practice.state;
  const progress =
    phase.kind === 'intro'
      ? ((phase.step + 1) / n) * 0.35
      : phase.kind === 'overview'
        ? 0.4
        : phase.kind === 'practice'
          ? 0.4 + 0.6 * (ps.total ? ps.solved / ps.total : 0)
          : 1;
  const meta =
    phase.kind === 'intro'
      ? `${phase.step + 1}/${n}`
      : phase.kind === 'practice'
        ? `${ps.solved}/${ps.total}`
        : undefined;

  return (
    <>
      <FlowHud
        title={lesson.title}
        progress={progress}
        meta={meta}
        onClose={onExit}
        confirmClose={phase.kind !== 'complete'}
        closeLabel="יציאה מהשיעור"
      />
      {phase.kind === 'intro' && (
        <IntroStep
          places={places}
          step={phase.step}
          onStep={(step) => {
            sfx.tap();
            setPhase(step >= n ? { kind: 'overview' } : { kind: 'intro', step });
          }}
        />
      )}
      {phase.kind === 'overview' && (
        <Overview places={places} onBack={() => setPhase({ kind: 'intro', step: n - 1 })} onStart={startPractice} />
      )}
      {phase.kind === 'practice' && (
        <PracticeSession
          practice={practice}
          toleranceKm={() => tolerance}
          pinpointView={() => ({ kind: 'bounds', points: places, maxZoom: 10 })}
        />
      )}
      {phase.kind === 'complete' && (
        <Complete
          places={places}
          firstTry={ps.firstTry}
          total={ps.total}
          lessonsDone={lessonsDone}
          onExit={onExit}
          onNext={onOpenLesson}
          onRepeat={() => {
            setPhase({ kind: 'intro', step: 0 });
          }}
        />
      )}
    </>
  );
}

/* ---------------- 1. Meet each place ---------------- */

function IntroStep({ places, step, onStep }: { places: Location[]; step: number; onStep: (s: number) => void }) {
  const current = places[step];
  const hint = orientationHint(current);
  const others = useMemo(() => places.slice(0, step), [places, step]);
  const scene: MapScene = useMemo(
    // If the reference city is itself one of the lesson's places, its pin already carries the name.
    () => ({ kind: 'learn', current, others, anchor: others.some((o) => o.id === hint.anchor.id) ? undefined : hint.anchor }),
    [current, others, hint.anchor],
  );
  useMapScene(scene);

  const { setView } = useStage();
  useEffect(() => {
    setView({ kind: 'bounds', points: [current, hint.anchor], maxZoom: 10.5 });
  }, [current, hint.anchor, setView]);

  const last = step === places.length - 1;
  return (
    <Sheet
      resetKey={current.id}
      header={
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: CATEGORIES[current.category].color }}
          >
            <BookOpenCheck size={20} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink/60">
              מקום {step + 1} מתוך {places.length} · הכירו את
            </p>
            <h2 className="truncate text-2xl leading-tight font-extrabold text-ink">{current.name}</h2>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <PlaceCard loc={current} />
        <div className="flex gap-2">
          {step > 0 && (
            <Button variant="secondary" onClick={() => onStep(step - 1)} aria-label="המקום הקודם">
              <ArrowRight size={20} aria-hidden />
            </Button>
          )}
          <Button className="flex-1 text-lg" autoFocus onClick={() => onStep(step + 1)}>
            {last ? 'סיכום השיעור' : 'הבא'}
            <ArrowLeft size={20} aria-hidden />
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- 2. All the places together ---------------- */

function Overview({ places, onBack, onStart }: { places: Location[]; onBack: () => void; onStart: () => void }) {
  const [selected, setSelected] = useState<string | undefined>();
  const scene: MapScene = useMemo(
    () => ({ kind: 'places', places, style: 'pins', labels: true, selectedId: selected, interactive: true }),
    [places, selected],
  );
  useMapScene(scene, { onPinClick: setSelected });
  const { setView } = useStage();
  useEffect(() => setView({ kind: 'bounds', points: places, maxZoom: 11 }), [places, setView]);

  const focus = useCallback(
    (p: Location) => {
      sfx.tap();
      setSelected(p.id);
    },
    [],
  );

  return (
    <Sheet
      resetKey="overview"
      header={
        <div>
          <p className="text-sm font-medium text-ink/60">כל המקומות של השיעור</p>
          <h2 className="text-2xl leading-tight font-extrabold text-ink">הסתכלו על המפה ונסו לזכור</h2>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-ink/80">
          שימו לב איפה כל מקום נמצא ביחס לאחרים – מי צפוני יותר, מי קרוב לים ומי בהר. מיד נתרגל: קודם תזהו את הסיכה הנכונה,
          ואחר כך תנעצו כל מקום בעצמכם.
        </p>
        <div className="flex flex-wrap gap-2">
          {places.map((p) => {
            const { Icon, color } = CATEGORIES[p.category];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => focus(p)}
                aria-pressed={selected === p.id}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${
                  selected === p.id ? 'bg-ink text-white ring-ink' : 'bg-white/80 text-ink ring-ink/10 hover:bg-white'
                }`}
              >
                <Icon size={14} style={{ color: selected === p.id ? undefined : color }} aria-hidden />
                {p.name}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onBack} aria-label="חזרה למקומות">
            <ArrowRight size={20} aria-hidden />
          </Button>
          <Button className="flex-1 text-lg" autoFocus onClick={onStart}>
            <Play size={18} fill="currentColor" aria-hidden />
            התחילו לתרגל
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- 3. Done ---------------- */

function Complete({
  places,
  firstTry,
  total,
  lessonsDone,
  onExit,
  onNext,
  onRepeat,
}: {
  places: Location[];
  firstTry: number;
  total: number;
  lessonsDone: ReadonlySet<string>;
  onExit: () => void;
  onNext: (id: string) => void;
  onRepeat: () => void;
}) {
  const scene: MapScene = useMemo(() => ({ kind: 'places', places, style: 'pins', labels: true }), [places]);
  useMapScene(scene);
  const { setView } = useStage();
  useEffect(() => setView({ kind: 'bounds', points: places, maxZoom: 11 }), [places, setView]);

  const next = nextLesson(lessonsDone);
  const pct = total ? Math.round((firstTry / total) * 100) : 100;

  return (
    <Sheet
      resetKey="complete"
      header={
        <div className="flex items-center gap-3">
          <span className="eq-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#C9A227] text-white">
            <PartyPopper size={24} aria-hidden />
          </span>
          <div>
            <h2 className="text-xl leading-tight font-extrabold text-ink">כל הכבוד! השיעור הושלם</h2>
            <p className="text-sm text-ink/65">למדתם {places.length} מקומות חדשים</p>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-white/70 p-3 ring-1 ring-ink/5">
            <div className="text-2xl font-black text-olive">{pct}%</div>
            <div className="text-xs text-ink/60">הצלחה בניסיון ראשון</div>
          </div>
          <div className="rounded-2xl bg-white/70 p-3 ring-1 ring-ink/5">
            <div className="text-2xl font-black text-deep">מחר</div>
            <div className="text-xs text-ink/60">חזרה ראשונה על המקומות</div>
          </div>
        </div>
        <p className="flex items-start gap-2 text-sm leading-relaxed text-ink/70">
          <Dumbbell size={16} className="mt-0.5 shrink-0 text-terra" aria-hidden />
          המקומות נכנסו לחזרה המרווחת: נשאל עליהם שוב מחר, ואז אחרי 3 ימים, שבוע וכן הלאה – כך הם נשמרים בזיכרון לטווח ארוך.
        </p>
        <div className="space-y-2">
          {next && isLessonUnlocked(next, lessonsDone) && (
            <Button className="w-full text-lg" autoFocus onClick={() => onNext(next.id)}>
              לשיעור הבא: {next.title}
              <ArrowLeft size={20} aria-hidden />
            </Button>
          )}
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={onExit}>
              <Home size={18} aria-hidden />
              למסלול
            </Button>
            <Button variant="secondary" className="flex-1" onClick={onRepeat}>
              חזרה על השיעור
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
