import { Check, MapPin, MousePointerClick } from 'lucide-react';
import type { Question } from '../types';
import { Button, CategoryBadge } from './ui';

export function PinpointQuestionHeader({ question }: { question: Question }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink/60">איפה נמצא/ת…</p>
        <h2 className="text-2xl leading-tight font-extrabold text-ink sm:text-3xl">{question.location.name}</h2>
      </div>
      <div className="shrink-0 pt-1">
        <CategoryBadge category={question.location.category} />
      </div>
    </div>
  );
}

export function PinpointQuestionBody({
  hasGuess,
  onConfirm,
}: {
  hasGuess: boolean;
  onConfirm: () => void;
}) {
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm text-ink/65">
        {hasGuess ? (
          <>
            <MapPin size={16} className="shrink-0 text-olive" aria-hidden />
            אפשר לגרור את הסיכה או להקיש במקום אחר, ואז לאשר.
          </>
        ) : (
          <>
            <MousePointerClick size={16} className="shrink-0 text-deep" aria-hidden />
            הקישו על המפה כדי לנעוץ סיכה.
          </>
        )}
      </p>
      <Button className="w-full text-lg" disabled={!hasGuess} onClick={onConfirm}>
        <Check size={20} aria-hidden />
        אשר ניחוש
      </Button>
    </div>
  );
}

export function IdentifyQuestionHeader() {
  return (
    <div>
      <p className="text-sm font-medium text-ink/60">זיהוי הפוך</p>
      <h2 className="text-2xl leading-tight font-extrabold text-ink">איזה מקום מסומן על המפה?</h2>
    </div>
  );
}

export function IdentifyOptions({
  question,
  onChoose,
}: {
  question: Question;
  onChoose: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {question.options!.map((o, i) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChoose(o.id)}
          className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 py-3 text-right text-base font-bold text-ink shadow-sm ring-1 ring-ink/10 transition hover:bg-sand/50 hover:ring-ink/20 focus-visible:outline-2 focus-visible:outline-deep active:scale-[0.98]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand text-sm text-ink/70">
            {i + 1}
          </span>
          <span className="leading-tight">{o.name}</span>
        </button>
      ))}
    </div>
  );
}
