import { Award, Dumbbell, Home, RotateCcw, Trophy } from 'lucide-react';
import { formatKm } from '../lib/geo';
import { CATEGORIES, QUALITY_META } from '../lib/meta';
import type { RoundSummary } from '../hooks/useGame';
import type { Answer, GameMode } from '../types';
import { Button } from './ui';

export function SummaryHeader({ summary }: { summary: RoundSummary }) {
  const pct = summary.maxScore ? Math.round((summary.totalScore / summary.maxScore) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="eq-pop flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#C9A227] text-white shadow-md">
        <Trophy size={26} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-xl leading-tight font-extrabold text-ink">סיכום הסיבוב</h2>
        <p className="text-sm text-ink/60">
          {pct >= 85 ? 'מדהים! אתם מכירים את הארץ' : pct >= 60 ? 'יפה מאוד! עוד קצת תרגול' : 'כל סיבוב מלמד משהו חדש'}
        </p>
      </div>
      {summary.isNewBest && (
        <span className="eq-pop inline-flex items-center gap-1 rounded-full bg-olive px-3 py-1 text-sm font-bold text-white">
          <Award size={16} aria-hidden /> שיא חדש!
        </span>
      )}
    </div>
  );
}

export function SummaryBody({
  summary,
  answers,
  mode,
  weakCount,
  onAgain,
  onReview,
  onMenu,
  onFocus,
}: {
  summary: RoundSummary;
  answers: Answer[];
  mode: GameMode;
  weakCount: number;
  onAgain: () => void;
  onReview: () => void;
  onMenu: () => void;
  onFocus: (a: Answer) => void;
}) {
  const best = Math.max(summary.totalScore, summary.previousBest ?? 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        <Tile label="ניקוד כולל" value={summary.totalScore.toLocaleString('he-IL')} sub={`מתוך ${summary.maxScore.toLocaleString('he-IL')}`} />
        {mode === 'pinpoint' ? (
          <Tile label="דיוק ממוצע" value={summary.avgKm !== null ? formatKm(summary.avgKm) : '—'} sub={`${summary.bullseyes} פגיעות בול`} />
        ) : (
          <Tile label="תשובות נכונות" value={`${summary.correctCount}/${answers.length}`} sub={`${Math.round((summary.correctCount / answers.length) * 100)}%`} />
        )}
        <Tile label="שיא אישי" value={best.toLocaleString('he-IL')} sub={summary.isNewBest ? 'נשבר עכשיו!' : 'במצב ובאורך הזה'} highlight={summary.isNewBest} />
        <Tile label="לחיזוק" value={String(weakCount)} sub="נקודות חלשות" />
      </div>

      <ol className="divide-y divide-ink/5 overflow-hidden rounded-2xl bg-white/70 ring-1 ring-ink/5">
        {answers.map((a, i) => {
          const color = QUALITY_META[a.quality].color;
          const { Icon } = CATEGORIES[a.location.category];
          return (
            <li key={`${a.location.id}-${i}`}>
              <button
                type="button"
                onClick={() => onFocus(a)}
                className="flex w-full items-center gap-3 px-3 py-2 text-right hover:bg-sand/40 focus-visible:bg-sand/40 focus-visible:outline-none"
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: color }}
                >
                  {i + 1}
                </span>
                <Icon size={15} className="shrink-0" style={{ color: CATEGORIES[a.location.category].color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">{a.location.name}</span>
                <span className="shrink-0 text-sm text-ink/60 tabular-nums">
                  {a.distanceKm !== undefined ? formatKm(a.distanceKm) : a.correct ? '✓' : '✗'}
                </span>
                <span className="w-12 shrink-0 text-left text-sm font-bold tabular-nums" style={{ color }}>
                  {a.score}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-2">
        <Button onClick={onAgain} className="w-full text-lg">
          <RotateCcw size={18} aria-hidden /> סיבוב נוסף
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onReview} disabled={weakCount === 0}>
            <Dumbbell size={18} className="text-terra" aria-hidden /> חיזוק
          </Button>
          <Button variant="secondary" onClick={onMenu}>
            <Home size={18} aria-hidden /> תפריט
          </Button>
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl p-3 text-center ring-1 ${highlight ? 'bg-olive/10 ring-olive/30' : 'bg-white/70 ring-ink/5'}`}>
      <div className="text-xs text-ink/55">{label}</div>
      <div className="text-xl font-black text-ink tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-ink/50">{sub}</div>}
    </div>
  );
}
