import { WASH_COLOR } from './map/ProgressLayer';

/** The key of the home-screen map, framed like the legend box of an old atlas. */
export function MapLegend() {
  return (
    <aside
      aria-label="מקרא המפה"
      className="eq-fade-up pointer-events-none fixed top-[calc(max(0.625rem,env(safe-area-inset-top))+3.5rem)] left-2.5 z-[900] w-[7.25rem] border-[3px] border-double border-ink bg-cream/95 px-2 pt-0.5 pb-1 text-[11px] leading-[1.6] text-ink shadow-sm sm:left-3 sm:w-[8.5rem] sm:px-2.5 sm:pt-1 sm:pb-1.5 sm:text-[12px] sm:leading-[1.75]"
    >
      <h2 className="eq-caps mb-0.5 border-b border-ink text-center text-[12px] font-bold sm:text-[13px]">מקרא</h2>
      <ul>
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-4 shrink-0 border border-ink/70" style={{ background: `${WASH_COLOR}AA` }} aria-hidden />
          נחקר
        </li>
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-4 shrink-0 border border-ink/70 bg-[#E2D1AC]" aria-hidden />
          טרם נחקר
        </li>
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-4 shrink-0 border border-dashed border-ink/50 bg-paper" aria-hidden />
          מחוץ לארץ
        </li>
        <li className="flex items-center gap-2">
          <span className="flex w-4 shrink-0 justify-center" aria-hidden>
            <span className="h-2 w-2 rounded-full border border-cream bg-ink outline outline-1 outline-ink/60" />
          </span>
          מקום שלמדתם
        </li>
      </ul>
    </aside>
  );
}
