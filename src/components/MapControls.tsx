import { Layers, Music, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BASE_LAYERS } from './map/tileLayers';

interface MapControlsProps {
  sfxOn: boolean;
  musicOn: boolean;
  layerId: string;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onLayer: (id: string) => void;
}

const btn =
  'glass pointer-events-auto flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl text-ink transition hover:bg-white focus-visible:outline-2 focus-visible:outline-deep';

/** Small corner controls: sound effects, background music and base-map style. */
export function MapControls({ sfxOn, musicOn, layerId, onToggleSfx, onToggleMusic, onLayer }: MapControlsProps) {
  const [layersOpen, setLayersOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!layersOpen) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setLayersOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [layersOpen]);

  return (
    <div ref={ref} className="pointer-events-none flex shrink-0 gap-1.5 sm:gap-2">
      <button
        type="button"
        className={btn}
        onClick={onToggleSfx}
        aria-pressed={sfxOn}
        aria-label={sfxOn ? 'השתק אפקטים קוליים' : 'הפעל אפקטים קוליים'}
        title={sfxOn ? 'השתק אפקטים' : 'הפעל אפקטים'}
      >
        {sfxOn ? <Volume2 size={20} /> : <VolumeX size={20} className="text-ink/45" />}
      </button>
      <button
        type="button"
        className={`${btn} relative`}
        onClick={onToggleMusic}
        aria-pressed={musicOn}
        aria-label={musicOn ? 'כבה מוזיקת רקע' : 'הפעל מוזיקת רקע'}
        title={musicOn ? 'כבה מוזיקה' : 'הפעל מוזיקה'}
      >
        <Music size={19} className={musicOn ? 'text-olive' : 'text-ink/45'} />
        {!musicOn && <span className="absolute h-[2px] w-6 rotate-45 rounded bg-ink/45" aria-hidden />}
      </button>
      <div className="relative">
        <button
          type="button"
          className={btn}
          onClick={() => setLayersOpen((o) => !o)}
          aria-expanded={layersOpen}
          aria-label="סגנון מפה"
          title="סגנון מפה"
        >
          <Layers size={20} />
        </button>
        {layersOpen && (
          <div
            role="menu"
            className="glass pointer-events-auto absolute top-12 left-0 z-10 sm:top-13 w-40 overflow-hidden rounded-2xl p-1"
          >
            {BASE_LAYERS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="menuitemradio"
                aria-checked={l.id === layerId}
                onClick={() => {
                  onLayer(l.id);
                  setLayersOpen(false);
                }}
                className={`block w-full rounded-xl px-3 py-2 text-right text-sm font-semibold ${
                  l.id === layerId ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
