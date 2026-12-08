import { Crosshair, Dumbbell, Infinity as InfinityIcon, ListChecks, Play, Trash2, Trophy } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { sfx } from '../lib/audio';
import { formatKm } from '../lib/geo';
import { CATEGORIES, CATEGORY_ORDER, REGION_ORDER, REGIONS } from '../lib/meta';
import { filterPool } from '../lib/questions';
import { bestScoreKey, type Stats } from '../lib/storage';
import type { Category, DifficultyFilter, RegionId, RoundLength, RoundSettings } from '../types';
import { Button, Chip, SectionTitle, Segmented } from './ui';

interface StartMenuProps {
  settings: RoundSettings;
  onChange: (s: RoundSettings) => void;
  stats: Stats;
  onStart: (review: boolean) => void;
  onResetStats: () => void;
  learned: ReadonlySet<string>;
}

function toggle<T>(list: T[], item: T, all: T[]): T[] {
  // Clicking the only selected chip selects everything again, so the selection is never empty.
  if (list.includes(item)) return list.length === 1 ? all : list.filter((x) => x !== item);
  return [...list, item];
}

export function StartMenu({ settings, onChange, stats, onStart, onResetStats, learned }: StartMenuProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const poolSize = useMemo(() => filterPool(settings, learned).length, [settings, learned]);
  const weakCount = Object.keys(stats.mistakes).length;
  const best = stats.bestScores[bestScoreKey(settings.mode, settings.length)];

  const update = (patch: Partial<RoundSettings>) => {
    sfx.tap();
    onChange({ ...settings, ...patch });
  };

  const allCats = settings.categories.length === CATEGORY_ORDER.length;
  const allRegions = settings.regions.length === REGION_ORDER.length;

  return (
    <div className="space-y-5">
      {/* Mode */}
      <div className="grid grid-cols-2 gap-2.5">
        <ModeCard
          active={settings.mode === 'pinpoint'}
          onClick={() => update({ mode: 'pinpoint' })}
          icon={<Crosshair size={22} />}
          title="דקירה על המפה"
          text="נעצו סיכה במקום הנכון"
        />
        <ModeCard
          active={settings.mode === 'identify'}
          onClick={() => update({ mode: 'identify' })}
          icon={<ListChecks size={22} />}
          title="זיהוי הפוך"
          text="מה המקום המסומן?"
        />
      </div>

      <div>
        <SectionTitle>אילו מקומות</SectionTitle>
        <Segmented<'learned' | 'all'>
          label="אילו מקומות"
          value={settings.learnedOnly ? 'learned' : 'all'}
          onChange={(v) => update({ learnedOnly: v === 'learned' })}
          options={[
            { value: 'learned', label: `מה שלמדתי (${learned.size})` },
            { value: 'all', label: 'כל הארץ' },
          ]}
        />
      </div>

      <div>
        <SectionTitle>קטגוריות</SectionTitle>
        <div className="flex flex-wrap gap-2">
          <Chip active={allCats} onClick={() => update({ categories: [...CATEGORY_ORDER] })}>
            הכל
          </Chip>
          {CATEGORY_ORDER.map((c: Category) => {
            const { Icon, plural, color } = CATEGORIES[c];
            const active = !allCats && settings.categories.includes(c);
            return (
              <Chip
                key={c}
                active={active}
                color={color}
                onClick={() =>
                  update({
                    categories: allCats ? [c] : toggle(settings.categories, c, [...CATEGORY_ORDER]),
                  })
                }
              >
                <Icon size={14} aria-hidden style={active ? undefined : { color }} />
                {plural}
              </Chip>
            );
          })}
        </div>
      </div>

      <div>
        <SectionTitle>אזורים</SectionTitle>
        <div className="flex flex-wrap gap-2">
          <Chip active={allRegions} onClick={() => update({ regions: [...REGION_ORDER] })}>
            כל הארץ
          </Chip>
          {REGION_ORDER.map((r: RegionId) => (
            <Chip
              key={r}
              active={!allRegions && settings.regions.includes(r)}
              color="#2B5B84"
              onClick={() =>
                update({ regions: allRegions ? [r] : toggle(settings.regions, r, [...REGION_ORDER]) })
              }
            >
              {REGIONS[r]}
            </Chip>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <SectionTitle>רמת קושי</SectionTitle>
          <Segmented<DifficultyFilter>
            label="רמת קושי"
            value={settings.difficulty}
            onChange={(difficulty) => update({ difficulty })}
            options={[
              { value: 'all', label: 'הכל' },
              { value: 1, label: 'קל' },
              { value: 2, label: 'בינוני' },
              { value: 3, label: 'מאתגר' },
            ]}
          />
        </div>
        <div>
          <SectionTitle>אורך סיבוב</SectionTitle>
          <Segmented<RoundLength>
            label="אורך סיבוב"
            value={settings.length}
            onChange={(length) => update({ length })}
            options={[
              { value: 5, label: '5' },
              { value: 10, label: '10' },
              { value: 20, label: '20' },
              {
                value: 'endless',
                label: (
                  <>
                    <InfinityIcon size={16} aria-hidden />
                    <span className="sr-only">אינסופי</span>
                  </>
                ),
              },
            ]}
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="text-center text-sm text-ink/60" aria-live="polite">
          {poolSize > 0 ? (
            <>
              <strong className="text-ink">{poolSize}</strong> מקומות מתאימים לבחירה שלך
            </>
          ) : (
            settings.learnedOnly && learned.size === 0
              ? 'עוד לא למדתם מקומות – התחילו בשיעור הראשון, או בחרו "כל הארץ"'
              : 'אין מקומות שמתאימים לסינון – נסו להרחיב את הבחירה'
          )}
        </p>
        <Button className="w-full text-lg" disabled={poolSize === 0} onClick={() => onStart(false)}>
          <Play size={20} fill="currentColor" aria-hidden />
          התחל סיבוב
        </Button>
        <Button
          variant="secondary"
          className="w-full"
          disabled={weakCount === 0}
          onClick={() => onStart(true)}
          title={weakCount === 0 ? 'עוד אין נקודות חלשות – שחקו קודם סיבוב רגיל' : undefined}
        >
          <Dumbbell size={18} className="text-terra" aria-hidden />
          חיזוק נקודות חלשות
          <span className="rounded-full bg-terra/15 px-2 py-0.5 text-sm text-terra">{weakCount}</span>
        </Button>
      </div>

      {/* Personal stats */}
      <div className="rounded-2xl bg-white/60 p-3 ring-1 ring-ink/5">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="סיבובים" value={stats.gamesPlayed.toLocaleString('he-IL')} />
          <Stat
            label="שיא במצב הזה"
            value={best ? best.toLocaleString('he-IL') : '—'}
            icon={<Trophy size={14} className="text-[#C9A227]" aria-hidden />}
          />
          <Stat label="מרחק ממוצע הכי טוב" value={stats.bestAvgKm !== null ? formatKm(stats.bestAvgKm) : '—'} />
        </div>
        {stats.questionsAnswered > 0 && (
          <div className="mt-2 flex justify-center">
            {confirmReset ? (
              <span className="flex items-center gap-2 text-xs">
                למחוק את כל הנתונים?
                <button
                  type="button"
                  className="rounded-lg bg-[#B03A2E] px-2 py-1 font-bold text-white"
                  onClick={() => {
                    onResetStats();
                    setConfirmReset(false);
                  }}
                >
                  כן, מחק
                </button>
                <button type="button" className="rounded-lg px-2 py-1 text-ink/60" onClick={() => setConfirmReset(false)}>
                  ביטול
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 text-xs text-ink/45 hover:text-ink/70"
              >
                <Trash2 size={12} aria-hidden /> איפוס נתונים
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ModeCard({
  active,
  onClick,
  icon,
  title,
  text,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex flex-col items-start gap-1 rounded-2xl p-3 text-right transition focus-visible:outline-2 focus-visible:outline-deep ${
        active ? 'bg-ink text-white shadow-md' : 'bg-white/70 text-ink ring-1 ring-ink/10 hover:bg-white'
      }`}
    >
      <span className={active ? 'text-[#E7C873]' : 'text-olive'}>{icon}</span>
      <span className="text-base font-extrabold leading-tight">{title}</span>
      <span className={`text-xs ${active ? 'text-white/75' : 'text-ink/55'}`}>{text}</span>
    </button>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-center gap-1 text-lg font-extrabold text-ink">
        {icon}
        {value}
      </div>
      <div className="text-[11px] leading-tight text-ink/55">{label}</div>
    </div>
  );
}
