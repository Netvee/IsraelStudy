import { Dumbbell, X } from 'lucide-react';
import { useState } from 'react';

interface HudProps {
  current: number;
  total: number | null;
  score: number;
  review: boolean;
  onQuit: () => void;
}

/** Top bar during a round: progress, running score and exit. */
export function Hud({ current, total, score, review, onQuit }: HudProps) {
  const [confirm, setConfirm] = useState(false);
  const pct = total ? Math.min(100, (current / total) * 100) : 0;

  return (
    <div className="glass pointer-events-auto flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-2 sm:max-w-md sm:flex-none">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm font-bold whitespace-nowrap text-ink">
          {review && <Dumbbell size={14} className="text-terra" aria-label="סיבוב חיזוק" />}
          <span className="tabular-nums">
            שאלה {current}
            {total ? ` / ${total}` : ''}
          </span>
          <span className="text-ink/30">·</span>
          <span className="tabular-nums text-olive">{score.toLocaleString('he-IL')} נק׳</span>
        </div>
        {total && (
          <div
            className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={current}
          >
            <div className="h-full rounded-full bg-olive transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
      {confirm ? (
        <div className="flex shrink-0 items-center gap-1 text-xs">
          <button type="button" onClick={onQuit} className="rounded-lg bg-ink px-2 py-1.5 font-bold text-white">
            יציאה
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="rounded-lg px-2 py-1.5 text-ink/60">
            ביטול
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink/60 hover:bg-ink/5 hover:text-ink"
          aria-label="יציאה מהסיבוב"
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
}
