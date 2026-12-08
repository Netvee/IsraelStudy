import { ArrowLeft, Check, CheckCircle2, Lightbulb, MapPin, MousePointerClick, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { MapScene } from '../components/map/GameMap';
import type { ViewSpec } from '../components/map/viewport';
import { HintLine, PlaceCard } from '../components/PlaceCard';
import { IdentifyOptions } from '../components/QuestionCard';
import { Sheet } from '../components/Sheet';
import { Button, CategoryBadge } from '../components/ui';
import type { usePractice, PracticeItem } from '../hooks/usePractice';
import { sfx } from '../lib/audio';
import { orientationHint } from '../lib/curriculum';
import { formatKm } from '../lib/geo';
import { getLocation } from '../lib/questions';
import { useMapScene, useStage } from '../stage';
import type { Answer } from '../types';

type Practice = ReturnType<typeof usePractice>;

interface PracticeSessionProps {
  practice: Practice;
  toleranceKm: (item: PracticeItem) => number;
  /** Map framing for a "place the pin" question. */
  pinpointView: (item: PracticeItem) => ViewSpec;
  /** Zoom used when a single place is shown (identify questions). */
  identifyZoom?: number;
}

/**
 * Renders the current practice question (sheet + map) for lessons and reviews alike.
 */
export function PracticeSession({ practice, toleranceKm, pinpointView, identifyZoom = 9 }: PracticeSessionProps) {
  const { state, actions } = practice;
  const { setView } = useStage();
  const [hint, setHint] = useState(false);
  const item = state.current;
  const loc = item ? getLocation(item.locationId) : undefined;
  const outcome = state.outcome;

  useEffect(() => setHint(false), [item?.key]);

  /* ---------- map scene ---------- */
  const scene: MapScene = useMemo(() => {
    if (!item || !loc) return { kind: 'idle' };
    if (state.phase === 'question') {
      switch (item.kind) {
        case 'pick':
          return { kind: 'pick-question', options: item.options! };
        case 'identify':
          return { kind: 'identify-question', target: loc };
        case 'pinpoint':
          return { kind: 'pinpoint-question', pending: state.pending, anchor: hint ? orientationHint(loc).anchor : undefined };
      }
    }
    if (!outcome) return { kind: 'idle' };
    if (item.kind === 'pick') {
      return { kind: 'pick-result', options: item.options!, target: loc, chosenId: outcome.chosenId! };
    }
    if (item.kind === 'identify') {
      const answer: Answer = {
        location: loc,
        mode: 'identify',
        chosenId: outcome.chosenId,
        score: 0,
        quality: outcome.correct ? 'bullseye' : 'miss',
        correct: outcome.correct,
      };
      return { kind: 'identify-result', answer, chosen: getLocation(outcome.chosenId!) };
    }
    return { kind: 'pinpoint-result', answer: outcome.answer! };
  }, [item, loc, state.phase, state.pending, outcome, hint]);

  useMapScene(scene, { onMapClick: actions.setPending, onPendingMove: actions.setPending, onPinClick: actions.choose });

  /* ---------- camera ---------- */
  useEffect(() => {
    if (!item || !loc) return;
    if (state.phase === 'question') {
      if (item.kind === 'pick') setView({ kind: 'bounds', points: item.options!, maxZoom: 11 });
      else if (item.kind === 'identify') setView({ kind: 'point', point: loc, zoom: identifyZoom });
      else setView(pinpointView(item));
      return;
    }
    if (!outcome) return;
    // The feedback card is taller than the question card – re-frame so the answer stays visible.
    if (item.kind === 'pick') {
      setView({ kind: 'bounds', points: item.options!, maxZoom: 11 });
    } else if (item.kind === 'pinpoint' && outcome.answer?.guess) {
      setView({ kind: 'bounds', points: [outcome.answer.guess, loc], maxZoom: 11 });
    } else if (item.kind === 'identify') {
      const chosen = getLocation(outcome.chosenId!);
      if (chosen && !outcome.correct) setView({ kind: 'bounds', points: [loc, chosen], maxZoom: 10 });
      else setView({ kind: 'point', point: loc, zoom: 10 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.key, state.phase]);

  if (!item || !loc) return null;
  const sheetKey = `${item.key}-${state.phase}`;

  /* ---------- feedback ---------- */
  if (state.phase === 'feedback' && outcome) {
    const correct = outcome.correct;
    const km = outcome.answer?.distanceKm;
    const chosen = outcome.chosenId ? getLocation(outcome.chosenId) : undefined;
    const sub = correct
      ? km !== undefined
        ? `במרחק ${formatKm(km)} בלבד`
        : 'זיהית נכון'
      : km !== undefined
        ? `פספוס של ${formatKm(km)} – נחזור למקום הזה עוד מעט`
        : `בחרת ב${chosen?.name ?? 'מקום אחר'} – נחזור למקום הזה עוד מעט`;
    return (
      <Sheet
        resetKey={sheetKey}
        header={
          <div className="flex items-center gap-3">
            <span
              className={`eq-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${
                correct ? 'bg-olive' : 'bg-[#A4472F]'
              }`}
            >
              {correct ? <CheckCircle2 size={24} aria-hidden /> : <RotateCcw size={22} aria-hidden />}
            </span>
            <div className="min-w-0">
              <h2 className={`text-xl leading-tight font-extrabold ${correct ? 'text-olive' : 'text-[#A4472F]'}`}>
                {correct ? 'נכון!' : 'לא בדיוק'}
              </h2>
              <p className="text-sm text-ink/65">{sub}</p>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <PlaceCard loc={loc} />
          <Button
            className="w-full text-lg"
            autoFocus
            onClick={() => {
              sfx.tap();
              actions.next();
            }}
          >
            המשך
            <ArrowLeft size={20} aria-hidden />
          </Button>
        </div>
      </Sheet>
    );
  }

  /* ---------- questions ---------- */
  const hintBlock = hint ? (
    <div className="rounded-2xl bg-deep/10 px-3 py-2">
      <HintLine loc={loc} />
    </div>
  ) : (
    <Button
      variant="secondary"
      className="w-full !py-2 text-sm"
      onClick={() => {
        sfx.tap();
        setHint(true);
        // Make sure the reference city is in view.
        if (item.kind === 'pinpoint') {
          const v = pinpointView(item);
          const anchor = orientationHint(loc).anchor;
          if (v.kind === 'bounds') setView({ ...v, points: [...v.points, anchor] });
        }
      }}
    >
      <Lightbulb size={16} className="text-[#9A7B3C]" aria-hidden />
      רמז
    </Button>
  );

  if (item.kind === 'identify') {
    return (
      <Sheet
        resetKey={sheetKey}
        header={
          <div>
            <p className="text-sm font-medium text-ink/60">זוכרים?</p>
            <h2 className="text-2xl leading-tight font-extrabold text-ink">איזה מקום מסומן על המפה?</h2>
          </div>
        }
      >
        <IdentifyOptions
          question={{ location: loc, options: item.options }}
          onChoose={(id) => {
            sfx.tap();
            actions.choose(id);
          }}
        />
      </Sheet>
    );
  }

  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink/60">
          {item.kind === 'pick' ? 'איזו סיכה היא…' : 'נעצו על המפה את…'}
        </p>
        <h2 className="text-2xl leading-tight font-extrabold text-ink sm:text-3xl">{loc.name}</h2>
      </div>
      <div className="shrink-0 pt-1">
        <CategoryBadge category={loc.category} />
      </div>
    </div>
  );

  if (item.kind === 'pick') {
    return (
      <Sheet resetKey={sheetKey} header={header}>
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-ink/65">
            <MousePointerClick size={16} className="shrink-0 text-deep" aria-hidden />
            הקישו על הסיכה הנכונה במפה.
          </p>
          {hintBlock}
        </div>
      </Sheet>
    );
  }

  const tolerance = toleranceKm(item);
  return (
    <Sheet resetKey={sheetKey} header={header}>
      <div className="space-y-3">
        <p className="flex items-center gap-2 text-sm text-ink/65">
          {state.pending ? (
            <>
              <MapPin size={16} className="shrink-0 text-olive" aria-hidden />
              אפשר לגרור את הסיכה או להקיש במקום אחר, ואז לאשר.
            </>
          ) : (
            <>
              <MousePointerClick size={16} className="shrink-0 text-deep" aria-hidden />
              הקישו על המפה במקום הנכון (נחשב נכון עד {formatKm(tolerance)}).
            </>
          )}
        </p>
        {hintBlock}
        <Button className="w-full text-lg" disabled={!state.pending} onClick={actions.confirm}>
          <Check size={20} aria-hidden />
          אישור
        </Button>
      </div>
    </Sheet>
  );
}
