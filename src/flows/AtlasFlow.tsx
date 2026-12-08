import { CheckCircle2, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FlowHud } from '../components/FlowHud';
import type { MapScene } from '../components/map/GameMap';
import { PlaceCard } from '../components/PlaceCard';
import { Sheet } from '../components/Sheet';
import { Button, Chip } from '../components/ui';
import { sfx } from '../lib/audio';
import { CATEGORIES, CATEGORY_ORDER } from '../lib/meta';
import type { Progress } from '../lib/progress';
import { ALL_LOCATIONS, getLocation } from '../lib/questions';
import { useMapScene, useStage } from '../stage';
import type { Category } from '../types';

/** Free browsing: every place on the map, tap to read about it. */
export function AtlasFlow({ progress, onExit }: { progress: Progress; onExit: () => void }) {
  const [cats, setCats] = useState<Category[]>([...CATEGORY_ORDER]);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [query, setQuery] = useState('');
  const { setView } = useStage();

  const places = useMemo(() => ALL_LOCATIONS.filter((l) => cats.includes(l.category)), [cats]);
  const scene: MapScene = useMemo(
    () => ({ kind: 'places', places, style: 'dots', labels: false, selectedId, interactive: true }),
    [places, selectedId],
  );
  const select = (id: string) => {
    sfx.tap();
    setSelectedId(id);
  };
  useMapScene(scene, { onPinClick: select });

  useEffect(() => {
    const loc = selectedId ? getLocation(selectedId) : undefined;
    setView(loc ? { kind: 'point', point: loc, zoom: 10 } : { kind: 'country' });
  }, [selectedId, setView]);

  const selected = selectedId ? getLocation(selectedId) : undefined;
  const matches = useMemo(() => {
    const q = query.trim();
    return q ? ALL_LOCATIONS.filter((l) => l.name.includes(q)).slice(0, 8) : [];
  }, [query]);
  const learnedCount = Object.keys(progress.places).length;

  const toggleCat = (c: Category) => {
    sfx.tap();
    setCats((prev) => {
      if (prev.length === CATEGORY_ORDER.length) return [c];
      if (prev.includes(c)) return prev.length === 1 ? [...CATEGORY_ORDER] : prev.filter((x) => x !== c);
      return [...prev, c];
    });
  };

  return (
    <>
      <FlowHud title="אטלס" meta={`${places.length} מקומות`} onClose={onExit} closeKind="back" closeLabel="חזרה למסלול" />
      {selected ? (
        <Sheet
          resetKey={selected.id}
          header={
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink/60">
                {progress.places[selected.id] ? (
                  <span className="inline-flex items-center gap-1 text-olive">
                    <CheckCircle2 size={15} aria-hidden /> כבר למדתם את המקום הזה
                  </span>
                ) : (
                  'עוד לא למדתם את המקום הזה'
                )}
              </p>
            </div>
          }
        >
          <div className="space-y-3">
            <PlaceCard loc={selected} />
            <Button variant="secondary" className="w-full" onClick={() => setSelectedId(undefined)}>
              חזרה לכל המפה
            </Button>
          </div>
        </Sheet>
      ) : (
        <Sheet
          resetKey="atlas"
          header={
            <div>
              <h2 className="text-xl font-extrabold text-ink">עיון חופשי במפה</h2>
              <p className="text-sm text-ink/60">
                הקישו על נקודה כדי לקרוא עליה · למדתם {learnedCount} מתוך {ALL_LOCATIONS.length}
              </p>
            </div>
          }
        >
          <div className="space-y-3">
            <label className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 ring-1 ring-ink/10 focus-within:ring-deep">
              <Search size={16} className="text-ink/45" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="חיפוש מקום…"
                className="w-full bg-transparent text-base outline-none"
                aria-label="חיפוש מקום"
              />
            </label>
            {matches.length > 0 && (
              <ul className="space-y-1">
                {matches.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => select(m.id)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-right text-sm font-semibold hover:bg-white"
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CATEGORIES[m.category].color }} />
                      {m.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              {CATEGORY_ORDER.map((c) => {
                const { Icon, plural, color } = CATEGORIES[c];
                const active = cats.length < CATEGORY_ORDER.length && cats.includes(c);
                return (
                  <Chip key={c} active={active} color={color} onClick={() => toggleCat(c)}>
                    <Icon size={14} aria-hidden style={active ? undefined : { color }} />
                    {plural}
                  </Chip>
                );
              })}
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
}
