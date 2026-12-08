import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  Flame,
  GraduationCap,
  House,
  Lock,
  Map as MapIcon,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BrandHud } from '../components/FlowHud';
import { MapLegend } from '../components/MapLegend';
import type { MapScene } from '../components/map/GameMap';
import { Sheet } from '../components/Sheet';
import { Button, Ornament } from '../components/ui';
import { sfx } from '../lib/audio';
import {
  CORE_UNITS,
  getUnit,
  isLessonUnlocked,
  LESSONS,
  nextLesson,
  SETTLEMENT_UNITS,
  UNITS,
  type Lesson,
  type Unit,
} from '../lib/curriculum';
import { hebrewNumeral } from '../lib/meta';
import { currentStreak, dueIds, MASTERED_BOX, nextDue, type Progress } from '../lib/progress';
import { ALL_LOCATIONS, getLocation, SETTLEMENTS } from '../lib/questions';
import { useMapScene, useStage } from '../stage';

interface HomeFlowProps {
  progress: Progress;
  onOpenLesson: (id: string) => void;
  onReview: () => void;
  onExam: () => void;
  onAtlas: () => void;
  onReset: () => void;
}

const DAY = 24 * 60 * 60 * 1000;

function whenText(t: number): string {
  const days = Math.ceil((t - Date.now()) / DAY);
  if (days <= 1) return 'מחר';
  if (days === 2) return 'בעוד יומיים';
  return `בעוד ${days} ימים`;
}

export function HomeFlow({ progress, onOpenLesson, onReview, onExam, onAtlas, onReset }: HomeFlowProps) {
  const done = useMemo(() => new Set(progress.lessonsDone), [progress.lessonsDone]);
  const learnedIds = Object.keys(progress.places);
  const learnedCount = learnedIds.length;
  const mastered = Object.values(progress.places).filter((p) => p.box >= MASTERED_BOX).length;
  const due = dueIds(progress).length;
  const upcoming = nextDue(progress);
  const streak = currentStreak(progress);
  const next = nextLesson(done);
  const firstTime = progress.lessonsDone.length === 0;

  /* map: the places you've learned so far */
  const learnedPlaces = useMemo(
    () => ALL_LOCATIONS.filter((l) => progress.places[l.id]),
    [progress.places],
  );
  const scene: MapScene = useMemo(
    () => ({ kind: 'places', places: learnedPlaces, style: 'dots', labels: false, interactive: true, progress: true }),
    [learnedPlaces],
  );
  useMapScene(scene, { onPinClick: () => {} });
  const { setView } = useStage();
  useEffect(() => setView({ kind: 'country' }), [setView]);

  const [openUnit, setOpenUnit] = useState<string | null>(() => (next ? next.unitId : null));
  const [confirmReset, setConfirmReset] = useState(false);

  const go = (fn: () => void) => () => {
    sfx.tap();
    fn();
  };

  return (
    <>
      <BrandHud />
      <MapLegend />
      <Sheet
        wide
        header={
          <div>
            <h2 className="text-2xl font-bold text-ink">{firstTime ? 'ברוכים הבאים למסע' : 'יומן המסע שלכם'}</h2>
            <Ornament className="my-1" />
            <p className="text-sm text-ink/65">
              {firstTime
                ? 'לומדים את הארץ בשיעורים קצרים, מתרגלים, חוזרים – ורק אז נבחנים'
                : `למדתם ${learnedCount.toLocaleString('he-IL')} מתוך ${ALL_LOCATIONS.length.toLocaleString('he-IL')} מקומות`}
            </p>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Stats */}
          {!firstTime && (
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat icon={<BookOpen size={15} className="text-olive" />} value={learnedCount} label="נלמדו" />
              <Stat icon={<Trophy size={15} className="text-[#9A7B3C]" />} value={mastered} label="בשליטה מלאה" />
              <Stat icon={<Flame size={15} className="text-terra" />} value={streak} label="ימים ברצף" />
            </div>
          )}

          {/* Review comes first when due – that's what keeps the memory alive. */}
          {due > 0 && (
            <button
              type="button"
              onClick={go(onReview)}
              className="flex w-full items-center gap-3 rounded-2xl bg-terra p-4 text-right text-white shadow-md shadow-terra/25 transition active:scale-[0.99]"
            >
              <RotateCcw size={26} className="shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-tight font-bold">חזרה יומית</span>
                <span className="block text-sm text-white/85">{due} מקומות מחכים לחזרה – כמה דקות בלבד</span>
              </span>
              <ArrowLeft size={22} className="shrink-0" aria-hidden />
            </button>
          )}

          {/* Next lesson */}
          {next ? (
            <div className="rounded-2xl bg-white/80 p-4 ring-1 ring-ink/5">
              <p className="eq-caps mb-1 flex items-center gap-1.5 text-xs font-bold text-terra">
                <Sparkles size={13} aria-hidden />
                {firstTime ? 'מתחילים כאן' : 'השיעור הבא'}
              </p>
              <h3 className="text-xl leading-tight font-bold text-ink">
                {getUnit(next.unitId)!.title} · {next.title}
              </h3>
              <p className="mt-1 text-sm text-ink/60">
                {next.placeIds.map((id) => getLocation(id)?.name).join(' · ')}
              </p>
              <Button className="mt-3 w-full text-lg" onClick={go(() => onOpenLesson(next.id))}>
                <Play size={18} fill="currentColor" aria-hidden />
                {firstTime ? 'התחילו את השיעור הראשון' : 'המשיכו ללמוד'}
              </Button>
            </div>
          ) : (
            <div className="rounded-2xl bg-olive/10 p-4 text-center">
              <p className="text-lg font-bold text-olive">סיימתם את כל מסלול הלימוד!</p>
              <p className="text-sm text-ink/65">המשיכו בחזרות ובמבחנים כדי לשמור על הידע.</p>
            </div>
          )}

          {due === 0 && learnedCount > 0 && (
            <div className="flex items-center gap-3 rounded-2xl bg-white/60 px-4 py-3 ring-1 ring-ink/5">
              <CalendarClock size={20} className="shrink-0 text-deep" aria-hidden />
              <p className="min-w-0 flex-1 text-sm text-ink/70">
                אין חזרות להיום{upcoming ? ` · הבאה ${whenText(upcoming)}` : ''}
              </p>
              <button type="button" onClick={go(onReview)} className="shrink-0 text-sm font-bold text-deep">
                תרגול נוסף
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={go(onExam)}>
              <GraduationCap size={18} className="text-deep" aria-hidden />
              מבחן
            </Button>
            <Button variant="secondary" onClick={go(onAtlas)}>
              <MapIcon size={18} className="text-olive" aria-hidden />
              עיון במפה
            </Button>
          </div>

          {/* The path */}
          <div>
            <h3 className="eq-caps mb-2 text-xs font-bold text-terra">מסלול הלימוד</h3>
            <div className="space-y-2">
              {CORE_UNITS.map((u, i) => (
                <UnitCard
                  key={u.id}
                  unit={u}
                  number={i + 1}
                  done={done}
                  open={openUnit === u.id}
                  onToggle={() => setOpenUnit((cur) => (cur === u.id ? null : u.id))}
                  onOpenLesson={(id) => {
                    sfx.tap();
                    onOpenLesson(id);
                  }}
                />
              ))}
            </div>
          </div>

          {/* Every locality in the country – a second, free-order track */}
          <div>
            <h3 className="eq-caps mb-0.5 text-xs font-bold text-terra">כל יישובי הארץ</h3>
            <p className="mb-2 text-xs text-ink/60">
              {SETTLEMENTS.length.toLocaleString('he-IL')} יישובים נוספים – קיבוצים, מושבים, יישובים וערים – מסודרים לפי
              מועצות אזוריות. אפשר להתחיל מכל מועצה.
            </p>
            <div className="space-y-2">
              {SETTLEMENT_UNITS.map((u) => (
                <UnitCard
                  key={u.id}
                  unit={u}
                  done={done}
                  open={openUnit === u.id}
                  onToggle={() => setOpenUnit((cur) => (cur === u.id ? null : u.id))}
                  onOpenLesson={(id) => {
                    sfx.tap();
                    onOpenLesson(id);
                  }}
                />
              ))}
            </div>
          </div>

          {!firstTime && (
            <div className="flex justify-center pt-1">
              {confirmReset ? (
                <span className="flex items-center gap-2 text-xs">
                  למחוק את כל ההתקדמות?
                  <button
                    type="button"
                    className="rounded-lg bg-[#8C2A1E] px-2 py-1 font-bold text-white"
                    onClick={() => {
                      onReset();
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
                  <Trash2 size={12} aria-hidden /> איפוס התקדמות
                </button>
              )}
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}

function Stat({ icon, value, label }: { icon: ReactNode; value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/70 px-2 py-2 ring-1 ring-ink/5">
      <div className="flex items-center justify-center gap-1 text-lg font-extrabold text-ink tabular-nums">
        {icon}
        {value}
      </div>
      <div className="text-[11px] leading-tight text-ink/55">{label}</div>
    </div>
  );
}

function UnitCard({
  unit,
  number,
  done,
  open,
  onToggle,
  onOpenLesson,
}: {
  unit: Unit;
  /** Position in the main path; the settlement units have none. */
  number?: number;
  done: ReadonlySet<string>;
  open: boolean;
  onToggle: () => void;
  onOpenLesson: (id: string) => void;
}) {
  const completed = unit.lessons.filter((l) => done.has(l.id)).length;
  const all = completed === unit.lessons.length;
  const locked = !isLessonUnlocked(unit.lessons[0], done);
  return (
    <div className={`overflow-hidden rounded-2xl ring-1 ring-ink/8 ${locked ? 'bg-white/40' : 'bg-white/75'}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-3 text-right"
      >
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black ${
            all ? 'bg-olive text-white' : locked ? 'bg-ink/10 text-ink/40' : 'bg-sand text-ink'
          }`}
        >
          {all ? (
            <Check size={18} aria-hidden />
          ) : locked ? (
            <Lock size={15} aria-hidden />
          ) : number ? (
            hebrewNumeral(number)
          ) : (
            <House size={16} aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block leading-tight font-extrabold ${locked ? 'text-ink/50' : 'text-ink'}`}>{unit.title}</span>
          <span className="block truncate text-xs text-ink/55">{unit.subtitle}</span>
          <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-ink/10">
            <span
              className="block h-full rounded-full bg-olive"
              style={{ width: `${(completed / unit.lessons.length) * 100}%` }}
            />
          </span>
        </span>
        <span className="shrink-0 text-xs font-bold text-ink/50 tabular-nums">
          {completed}/{unit.lessons.length}
        </span>
        <ChevronDown size={18} className={`shrink-0 text-ink/40 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <ol className="space-y-1 px-2 pb-2">
          {locked && (
            <li className="px-2 pb-1 text-xs text-ink/55">נפתח אחרי שמסיימים את „{UNITS[0].title}”.</li>
          )}
          {unit.lessons.map((l, i) => (
            <Fragment key={l.id}>
              {l.group && l.group !== unit.lessons[i - 1]?.group && (
                <li className="eq-caps px-2 pt-2 text-[11px] font-bold text-ink/50">{l.group}</li>
              )}
              <LessonRow lesson={l} done={done} onOpen={onOpenLesson} />
            </Fragment>
          ))}
        </ol>
      )}
    </div>
  );
}

function LessonRow({
  lesson,
  done,
  onOpen,
}: {
  lesson: Lesson;
  done: ReadonlySet<string>;
  onOpen: (id: string) => void;
}) {
  const isDone = done.has(lesson.id);
  const unlocked = isLessonUnlocked(lesson, done);
  const globalIndex = LESSONS.indexOf(lesson) + 1;
  return (
    <li>
      <button
        type="button"
        disabled={!unlocked}
        onClick={() => onOpen(lesson.id)}
        className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-right transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            isDone ? 'bg-olive text-white' : unlocked ? 'bg-ink text-white' : 'bg-ink/10 text-ink/50'
          }`}
        >
          {isDone ? <Check size={14} aria-hidden /> : unlocked ? <Play size={11} fill="currentColor" aria-hidden /> : <Lock size={12} aria-hidden />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-tight font-bold text-ink">
            <span className="sr-only">שיעור {globalIndex}: </span>
            {lesson.group && lesson.title.includes(' · ') ? lesson.title.split(' · ').pop() : lesson.title}
          </span>
          <span className="block truncate text-xs text-ink/55">
            {lesson.placeIds.map((id) => getLocation(id)?.name).join(' · ')}
          </span>
        </span>
      </button>
    </li>
  );
}
