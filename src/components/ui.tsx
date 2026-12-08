import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { CATEGORIES, DIFFICULTY_LABELS, REGIONS } from '../lib/meta';
import type { Category, Difficulty, RegionId } from '../types';

export function CategoryBadge({ category, size = 'md' }: { category: Category; size?: 'sm' | 'md' }) {
  const meta = CATEGORIES[category];
  const { Icon } = meta;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold text-white ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
      }`}
      style={{ backgroundColor: meta.color }}
    >
      <Icon size={size === 'sm' ? 12 : 14} strokeWidth={2.4} aria-hidden />
      {meta.label}
    </span>
  );
}

export function RegionTag({ region }: { region: RegionId }) {
  return (
    <span className="inline-flex items-center rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-ink/80">
      {REGIONS[region]}
    </span>
  );
}

export function DifficultyDots({ level }: { level: Difficulty }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink/60" title={`רמת קושי: ${DIFFICULTY_LABELS[level]}`}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={`h-1.5 w-1.5 rounded-full ${i <= level ? 'bg-ink/70' : 'bg-ink/15'}`}
          aria-hidden
        />
      ))}
      <span className="sr-only">רמת קושי {DIFFICULTY_LABELS[level]}</span>
    </span>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost';

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children: ReactNode }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold tracking-wide transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep';
  const styles: Record<Variant, string> = {
    primary: 'bg-ink text-cream shadow-sm shadow-ink/30 hover:bg-ink/90',
    secondary: 'bg-white text-ink ring-1 ring-ink/30 hover:bg-sand/60',
    ghost: 'text-ink/70 hover:bg-ink/5',
  };
  return (
    <button type="button" className={`${base} ${styles[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

/** Small selectable pill used in the settings menu. */
export function Chip({
  active,
  onClick,
  children,
  color,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-deep ${
        active ? 'text-white shadow-sm' : 'bg-white/70 text-ink/70 ring-1 ring-ink/10 hover:bg-white'
      }`}
      style={active ? { backgroundColor: color ?? '#2A2118' } : undefined}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl bg-sand/70 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`flex flex-1 items-center justify-center gap-1 rounded-xl px-2 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-deep ${
              active ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="eq-caps mb-2 text-xs font-bold text-terra">{children}</h3>;
}

/** A printed rule with a diamond in the middle. */
export function Ornament({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden width="120" height="10" viewBox="0 0 120 10" className={`block text-ink ${className}`}>
      <path d="M0 5H50M70 5H120" stroke="currentColor" strokeWidth="0.8" />
      <rect x="56" y="1" width="8" height="8" transform="rotate(45 60 5)" fill="currentColor" />
    </svg>
  );
}
