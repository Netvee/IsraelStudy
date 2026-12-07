import { useEffect, useState, type ReactNode } from 'react';

interface SheetProps {
  /** Always visible, even when the sheet is collapsed. */
  header?: ReactNode;
  children: ReactNode;
  /** Change this to re-open the sheet (e.g. on every new question). */
  resetKey?: string | number;
  wide?: boolean;
}

/**
 * Bottom sheet on phones/tablets (thumb-friendly, keeps the map open above it);
 * floating side card on desktop. The handle lets the player collapse it to see more map.
 */
export function Sheet({ header, children, resetKey, wide }: SheetProps) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setCollapsed(false), [resetKey]);

  return (
    <section
      id="sheet"
      className={`glass pointer-events-auto fixed inset-x-0 bottom-0 z-[1000] flex max-h-[62dvh] flex-col rounded-t-3xl pb-[env(safe-area-inset-bottom)] lg:inset-x-auto lg:right-5 lg:bottom-5 lg:max-h-[calc(100dvh-7.5rem)] lg:rounded-3xl ${
        wide ? 'lg:w-[460px]' : 'lg:w-[420px]'
      } eq-sheet-in`}
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="group flex w-full shrink-0 flex-col items-center pt-2 pb-1 lg:hidden"
        aria-label={collapsed ? 'הרחב כרטיסייה' : 'כווץ כרטיסייה'}
        aria-expanded={!collapsed}
      >
        <span className="h-1.5 w-11 rounded-full bg-ink/20 group-hover:bg-ink/35" />
      </button>
      {header && <div className="shrink-0 px-5 pt-1 lg:pt-5">{header}</div>}
      <div
        className={`eq-scroll min-h-0 overflow-y-auto px-5 pb-5 ${collapsed ? 'hidden lg:block' : ''} ${
          header ? 'pt-3' : 'pt-1 lg:pt-5'
        }`}
      >
        {children}
      </div>
    </section>
  );
}
