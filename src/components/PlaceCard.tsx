import { Navigation } from 'lucide-react';
import { orientationHint } from '../lib/curriculum';
import type { Location } from '../types';
import { CategoryBadge, DifficultyDots, RegionTag } from './ui';

/** Name, tags, the story of a place (with a drop cap) and a footnote on where it is. */
export function PlaceCard({
  loc,
  showHint = true,
  showName = true,
  className = '',
}: {
  loc: Location;
  showHint?: boolean;
  /** Off when the sheet header already shows the name in large type. */
  showName?: boolean;
  className?: string;
}) {
  return (
    <article className={`eq-fade-up rounded-2xl bg-white/80 p-4 ring-1 ring-ink/15 ${className}`}>
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        {showName && <h3 className="ml-1 text-xl font-bold text-ink">{loc.name}</h3>}
        <CategoryBadge category={loc.category} size="sm" />
        {loc.kind && loc.kind !== 'עיר' && (
          <span className="rounded-full px-2 py-0.5 text-xs font-semibold text-ink/75 ring-1 ring-ink/25">{loc.kind}</span>
        )}
        <RegionTag region={loc.region} />
        <DifficultyDots level={loc.difficulty} />
      </div>
      <p className="eq-dropcap text-[16px] leading-relaxed text-ink/90">{loc.description}</p>
      {showHint && <HintLine loc={loc} footnote />}
    </article>
  );
}

/** "Where is it" sentence. As a footnote it sits under a short printed rule. */
export function HintLine({ loc, footnote = false }: { loc: Location; footnote?: boolean }) {
  return (
    <div className={footnote ? 'mt-3' : 'mb-2'}>
      {footnote && <div className="mb-1.5 h-px w-16 bg-ink/60" aria-hidden />}
      <p className="flex items-center gap-1.5 text-sm font-bold text-deep">
        <Navigation size={14} className="shrink-0" aria-hidden />
        {orientationHint(loc).text}
      </p>
    </div>
  );
}
