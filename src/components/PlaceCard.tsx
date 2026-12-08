import { Navigation } from 'lucide-react';
import { orientationHint } from '../lib/curriculum';
import type { Location } from '../types';
import { CategoryBadge, DifficultyDots, RegionTag } from './ui';

/** Name, tags, "where is it" sentence and the story of a place. */
export function PlaceCard({ loc, showHint = true, className = '' }: { loc: Location; showHint?: boolean; className?: string }) {
  return (
    <article className={`eq-fade-up rounded-2xl bg-white/75 p-4 ring-1 ring-ink/5 ${className}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="ml-1 text-lg font-extrabold text-ink">{loc.name}</h3>
        <CategoryBadge category={loc.category} size="sm" />
        <RegionTag region={loc.region} />
        <DifficultyDots level={loc.difficulty} />
      </div>
      {showHint && <HintLine loc={loc} />}
      <p className="text-[15px] leading-relaxed text-ink/85">{loc.description}</p>
    </article>
  );
}

export function HintLine({ loc }: { loc: Location }) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-deep">
      <Navigation size={14} className="shrink-0" aria-hidden />
      {orientationHint(loc).text}
    </p>
  );
}
