import { ArrowRight, Compass, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { HudPortal } from '../stage';

/** Brand pill shown on the home screen. */
export function BrandHud() {
  return (
    <HudPortal>
      <div className="glass pointer-events-auto flex min-w-0 items-center gap-2 rounded-2xl px-2.5 py-1.5 sm:gap-2.5 sm:px-3 sm:py-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-olive text-white sm:h-9 sm:w-9">
          <Compass size={20} aria-hidden />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-base leading-tight font-black text-ink sm:text-lg">מסע בארץ ישראל</h1>
          <p className="hidden truncate text-xs text-ink/55 sm:block">לומדים את הארץ – ואז נבחנים</p>
        </div>
      </div>
    </HudPortal>
  );
}

interface FlowHudProps {
  title: ReactNode;
  /** 0..1 – omit for no progress bar. */
  progress?: number;
  /** Small text at the end of the title row, e.g. "3 / 10". */
  meta?: ReactNode;
  onClose: () => void;
  /** Ask before leaving (progress would be lost). */
  confirmClose?: boolean;
  /** "back" shows an arrow instead of an X. */
  closeKind?: 'close' | 'back';
  closeLabel?: string;
}

/** Top bar used by the lesson, review, test and atlas screens. */
export function FlowHud({
  title,
  progress,
  meta,
  onClose,
  confirmClose,
  closeKind = 'close',
  closeLabel = 'יציאה',
}: FlowHudProps) {
  const [confirm, setConfirm] = useState(false);
  return (
    <HudPortal>
      <div className="glass pointer-events-auto flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-2 py-1.5 sm:max-w-md sm:flex-none sm:px-3 sm:py-2">
        {closeKind === 'back' && (
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink/70 hover:bg-ink/5 hover:text-ink"
            aria-label={closeLabel}
          >
            <ArrowRight size={20} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <span className="truncate">{title}</span>
            {meta && <span className="ms-auto shrink-0 tabular-nums text-ink/60">{meta}</span>}
          </div>
          {progress !== undefined && (
            <div
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              <div
                className="h-full rounded-full bg-olive transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
              />
            </div>
          )}
        </div>
        {closeKind === 'close' &&
          (confirm ? (
            <div className="flex shrink-0 items-center gap-1 text-xs">
              <button type="button" onClick={onClose} className="rounded-lg bg-ink px-2 py-1.5 font-bold text-white">
                יציאה
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="rounded-lg px-2 py-1.5 text-ink/60">
                ביטול
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => (confirmClose ? setConfirm(true) : onClose())}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink/60 hover:bg-ink/5 hover:text-ink"
              aria-label={closeLabel}
            >
              <X size={20} />
            </button>
          ))}
      </div>
    </HudPortal>
  );
}
