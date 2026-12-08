import { Layers, Mountain, Music, Shield, Volume2, VolumeX, Waves } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { OverlayId, OverlayPrefs } from '../lib/storage';
import { BASE_LAYERS } from './map/tileLayers';

interface MapControlsProps {
  sfxOn: boolean;
  musicOn: boolean;
  layerId: string;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onLayer: (id: string) => void;
  overlays: OverlayPrefs;
  onToggleOverlay: (id: OverlayId) => void;
}

const btn =
  'glass pointer-events-auto flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl text-ink transition hover:bg-white focus-visible:outline-2 focus-visible:outline-deep';

const OVERLAYS: { id: OverlayId; label: string; hint: string; icon: ReactNode }[] = [
  { id: 'borders', label: 'גבולות הארץ', hint: 'הגבולות עם השכנות', icon: <Shield size={17} className="text-[#7A2E52]" /> },
  { id: 'tribes', label: 'נחלות השבטים', hint: 'לפי ספר יהושע (בקירוב)', icon: <Mountain size={17} className="text-[#B08D3C]" /> },
  { id: 'streams', label: 'נחלים', hint: 'הקישו על נחל לשמו', icon: <Waves size={17} className="text-deep" /> },
];

/** Small corner controls: sound effects, background music, base-map style and optional layers. */
export function MapControls({
  sfxOn,
  musicOn,
  layerId,
  onToggleSfx,
  onToggleMusic,
  onLayer,
  overlays,
  onToggleOverlay,
}: MapControlsProps) {
  const [layersOpen, setLayersOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const activeCount = Object.values(overlays).filter(Boolean).length;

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
          className={`${btn} relative`}
          onClick={() => setLayersOpen((o) => !o)}
          aria-expanded={layersOpen}
          aria-label="שכבות וסגנון מפה"
          title="שכבות וסגנון מפה"
        >
          <Layers size={20} />
          {activeCount > 0 && (
            <span className="absolute -top-1 -left-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-olive px-1 text-[10px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>
        {layersOpen && (
          <div className="glass eq-slide-down pointer-events-auto absolute top-12 left-0 z-10 w-64 rounded-2xl p-2 sm:top-13">
            <p className="px-2 pt-1 pb-1.5 text-xs font-bold text-ink/55">שכבות על המפה</p>
            <div className="space-y-1">
              {OVERLAYS.map((o) => {
                const on = overlays[o.id];
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() => onToggleOverlay(o.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-right transition ${
                      on ? 'bg-white shadow-sm ring-1 ring-ink/10' : 'hover:bg-ink/5'
                    }`}
                  >
                    <span className="shrink-0">{o.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-tight font-bold text-ink">{o.label}</span>
                      <span className="block text-[11px] leading-tight text-ink/55">{o.hint}</span>
                    </span>
                    <span
                      className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? 'bg-olive' : 'bg-ink/20'}`}
                      aria-hidden
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-0.5' : 'left-[18px]'}`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="px-2 pt-3 pb-1.5 text-xs font-bold text-ink/55">סגנון מפה</p>
            <div role="radiogroup" aria-label="סגנון מפה" className="flex gap-1 rounded-xl bg-sand/70 p-1">
              {BASE_LAYERS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={l.id === layerId}
                  onClick={() => onLayer(l.id)}
                  className={`flex-1 rounded-lg px-1.5 py-1.5 text-xs font-semibold ${
                    l.id === layerId ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
