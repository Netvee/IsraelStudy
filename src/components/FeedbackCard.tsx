import { ArrowLeft, CheckCircle2, Flag, Ruler, Target, XCircle } from 'lucide-react';
import { formatKm } from '../lib/geo';
import { QUALITY_META } from '../lib/meta';
import { getLocation } from '../lib/questions';
import type { Answer } from '../types';
import { Button, CategoryBadge, DifficultyDots, RegionTag } from './ui';

export function FeedbackHeader({ answer }: { answer: Answer }) {
  const meta = QUALITY_META[answer.quality];
  const isPinpoint = answer.mode === 'pinpoint';
  const chosen = answer.chosenId ? getLocation(answer.chosenId) : undefined;

  const title = isPinpoint ? meta.title : answer.correct ? 'נכון!' : 'לא הפעם';
  const Icon = isPinpoint
    ? answer.quality === 'bullseye'
      ? Target
      : Ruler
    : answer.correct
      ? CheckCircle2
      : XCircle;

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="eq-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
          style={{ backgroundColor: meta.color }}
        >
          <Icon size={24} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl leading-tight font-extrabold" style={{ color: meta.color }}>
            {title}
          </h2>
          <p className="truncate text-sm text-ink/65">
            {isPinpoint
              ? `הניחוש שלך במרחק ${formatKm(answer.distanceKm ?? 0)}`
              : answer.correct
                ? 'זיהית נכון את המקום'
                : `בחרת: ${chosen?.name ?? ''}`}
          </p>
        </div>
      </div>
      <div className="shrink-0 text-left" aria-label={`${answer.score} נקודות`}>
        <div className="eq-pop text-2xl font-black text-ink tabular-nums" dir="ltr">
          +{answer.score.toLocaleString('he-IL')}
        </div>
        <div className="text-[11px] text-ink/50">נקודות</div>
      </div>
    </div>
  );
}

export function FeedbackBody({
  answer,
  isLast,
  endless,
  onNext,
  onFinish,
}: {
  answer: Answer;
  isLast: boolean;
  endless: boolean;
  onNext: () => void;
  onFinish: () => void;
}) {
  const loc = answer.location;
  return (
    <div className="space-y-4">
      <article className="eq-fade-up rounded-2xl bg-white/75 p-4 ring-1 ring-ink/5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="ml-1 text-lg font-extrabold text-ink">{loc.name}</h3>
          <CategoryBadge category={loc.category} size="sm" />
          <RegionTag region={loc.region} />
          <DifficultyDots level={loc.difficulty} />
        </div>
        <p className="text-[15px] leading-relaxed text-ink/85">{loc.description}</p>
      </article>
      <div className="flex gap-2">
        <Button className="flex-1 text-lg" onClick={onNext} autoFocus>
          {isLast ? (
            <>
              לסיכום הסיבוב
              <Flag size={18} aria-hidden />
            </>
          ) : (
            <>
              הבא
              <ArrowLeft size={20} aria-hidden />
            </>
          )}
        </Button>
        {endless && (
          <Button variant="secondary" onClick={onFinish}>
            סיים
          </Button>
        )}
      </div>
    </div>
  );
}
