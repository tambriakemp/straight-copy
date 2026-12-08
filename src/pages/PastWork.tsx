import { useEffect, useMemo, useState } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

type Pointer = { url: string };
const mods = import.meta.glob<Pointer>("@/assets/past-work/*.asset.json", { eager: true, import: "default" });
// Newest first (file names start with the upload year-month).
// Each pair is a desktop spread; fresh captures start on spread four.
const FRONT = [
  "2020-01-digitalwatchbandz", "2021-03-dropshipplug",
  "2023-01-thespreadatl", "2023-01-thematchmakingduo",
  "2021-03-blukolladreams", "2022-10-atlanta-luxury-homes1",
  "2026-12-beautymark-full", "2026-12-menovia-full",
  "2026-12-blackberry-full", "2026-12-sims-full",
  "2026-12-flowkeep-full", "2026-12-moderncore-full", "2026-12-hausofluna-full",
  "2026-12-metroatlanta-full",
  "2023-01-chad-e-thompson", "2021-03-chadethompson", "2020-01-chadethompson2",
  "2026-02-nomore925", "2022-10-nomore925-community1",
  "2026-02-michigan-health", "2021-03-michighan-health-specialist",
  "2023-01-shopmoderncore", "2022-10-modern-core2",
];
const HIDDEN = [
  "2026-12-beautymark", "2026-12-menovia", "2026-12-blackberry", "2026-12-sims",
  "2026-12-flowkeep", "2026-12-moderncore", "2026-12-hausofluna",
  "2021-03-screencapture-wineandwins-devcre8visions-2021-01-20-00-13-47-edit",
  "2021-03-screencapture-cre8visions-2021-01-20-03-20-54",
];
const rank = (path: string) => {
  const i = FRONT.findIndex((n) => path.endsWith(`/${n}.png.asset.json`));
  return i === -1 ? FRONT.length : i;
};
const SHOTS = Object.entries(mods)
  .filter(([path]) => !HIDDEN.some((name) => path.endsWith(`/${name}.png.asset.json`)))
  .sort(([a], [b]) => rank(a) - rank(b) || b.localeCompare(a))
  .map(([, p]) => p.url);

const useIsDesktop = () => {
  const [d, setD] = useState(() => typeof window !== "undefined" && window.innerWidth >= 900);
  useEffect(() => {
    const on = () => setD(window.innerWidth >= 900);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return d;
};

const PastWork = () => {
  const desktop = useIsDesktop();
  const perSpread = desktop ? 2 : 1;
  const spreads = useMemo(() => {
    const out: string[][] = [];
    for (let i = 0; i < SHOTS.length; i += perSpread) out.push(SHOTS.slice(i, i + perSpread));
    return out;
  }, [perSpread]);
  const [spread, setSpread] = useState(0);
  const [turn, setTurn] = useState<"next" | "prev" | null>(null);
  const [zoomed, setZoomed] = useState<number | null>(null);

  useEffect(() => setSpread((s) => Math.min(s, spreads.length - 1)), [spreads.length]);

  const go = (dir: "next" | "prev", jump = false) => {
    const target = jump ? (dir === "next" ? spreads.length - 1 : 0) : dir === "next" ? spread + 1 : spread - 1;
    if (target === spread) return;
    if (target < 0 || target >= spreads.length || turn) return;
    setTurn(dir);
    setTimeout(() => { setSpread(target); setTurn(null); }, 450);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (zoomed !== null) {
        if (e.key === "Escape") setZoomed(null);
        if (e.key === "ArrowRight") setZoomed((z) => (z! + 1) % SHOTS.length);
        if (e.key === "ArrowLeft") setZoomed((z) => (z! - 1 + SHOTS.length) % SHOTS.length);
        return;
      }
      if (e.key === "ArrowRight") go("next");
      if (e.key === "ArrowLeft") go("prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const start = spread * perSpread;

  return (
    <div className="min-h-screen bg-ink">
      <Navbar />
      <section className="pt-[160px] pb-12 px-8 md:px-[52px]">
        <p className="text-[13px] tracking-[0.35em] uppercase text-taupe mb-6">Archive</p>
        <h1 className="font-serif text-[clamp(44px,6vw,84px)] font-light leading-[0.9] text-warm-white mb-6">
          Past <em className="italic text-stone">Work</em>
        </h1>
        <p className="text-[15px] font-light leading-[1.9] text-taupe max-w-[520px]">
          A selection of websites we've designed and built. Turn the pages, and tap any site to look closer.
        </p>
      </section>

      <section className="px-4 md:px-[52px] pb-24">
        <div className="mx-auto max-w-[1200px]" style={{ perspective: "2400px" }}>
          <div
            className="relative flex bg-charcoal shadow-2xl transition-transform duration-[450ms] ease-in-out"
            style={{
              transformOrigin: turn === "prev" ? "left center" : "right center",
              transform: turn === "next" ? "rotateY(-8deg) scale(0.98)" : turn === "prev" ? "rotateY(8deg) scale(0.98)" : "none",
              opacity: turn ? 0.4 : 1,
            }}
          >
            {spreads[spread]?.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setZoomed(start + i)}
                className={`group relative flex-1 aspect-[3/4] overflow-hidden bg-warm-white ${desktop && i === 0 ? "border-r border-taupe/30" : ""}`}
                aria-label={`Zoom into website ${start + i + 1}`}
              >
                <img src={src} alt={`Past website ${start + i + 1}`} loading="lazy" className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.02]" />
                <span className="absolute inset-0 bg-gradient-to-r from-ink/10 via-transparent to-transparent pointer-events-none" />
                <span className="absolute bottom-4 right-4 flex items-center gap-2 bg-ink/80 text-warm-white text-[11px] tracking-[0.25em] uppercase px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ZoomIn size={14} /> View
                </span>
              </button>
            ))}
            {desktop && spreads[spread]?.length === 1 && <div className="flex-1 aspect-[3/4] bg-warm-white/90" />}
          </div>

          <div className="mt-8 flex items-center justify-between text-taupe">
            <div className="flex gap-2">
            <button onClick={() => go("prev", true)} disabled={spread === 0} aria-label="Jump to beginning" className="flex items-center gap-2 text-[13px] tracking-[0.35em] uppercase border border-taupe/40 px-3 md:px-5 py-3 disabled:opacity-30 hover:text-warm-white transition-colors">
              <ChevronsLeft size={16} /> <span className="hidden md:inline">First</span>
            </button>
            <button onClick={() => go("prev")} disabled={spread === 0} className="flex items-center gap-2 text-[13px] tracking-[0.35em] uppercase border border-taupe/40 px-5 py-3 disabled:opacity-30 hover:text-warm-white transition-colors">
              <ChevronLeft size={16} /> Prev
            </button>
            </div>
            <span className="text-[13px] tracking-[0.2em]">
              {spread + 1} / {spreads.length}
            </span>
            <div className="flex gap-2">
            <button onClick={() => go("next")} disabled={spread >= spreads.length - 1} className="flex items-center gap-2 text-[13px] tracking-[0.35em] uppercase border border-taupe/40 px-5 py-3 disabled:opacity-30 hover:text-warm-white transition-colors">
              Next <ChevronRight size={16} />
            </button>
            <button onClick={() => go("next", true)} disabled={spread >= spreads.length - 1} aria-label="Jump to end" className="flex items-center gap-2 text-[13px] tracking-[0.35em] uppercase border border-taupe/40 px-3 md:px-5 py-3 disabled:opacity-30 hover:text-warm-white transition-colors">
              <span className="hidden md:inline">Last</span> <ChevronsRight size={16} />
            </button>
            </div>
          </div>
        </div>
      </section>

      {zoomed !== null && (
        <div className="fixed inset-0 z-[100] bg-ink/95 flex flex-col" role="dialog" aria-modal="true">
          <TransformWrapper key={zoomed} initialScale={1} minScale={0.5} maxScale={6} centerOnInit wheel={{ step: 0.15 }}>
            {({ zoomIn, zoomOut, resetTransform }) => (
              <>
                <div className="relative z-10 bg-ink flex items-center justify-between px-4 md:px-8 py-4 text-warm-white">
                  <span className="text-[13px] tracking-[0.2em]">{zoomed + 1} / {SHOTS.length}</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => zoomOut()} aria-label="Zoom out" className="p-2 border border-taupe/40"><ZoomOut size={18} /></button>
                    <button onClick={() => zoomIn()} aria-label="Zoom in" className="p-2 border border-taupe/40"><ZoomIn size={18} /></button>
                    <button onClick={() => resetTransform()} aria-label="Reset zoom" className="p-2 border border-taupe/40"><RotateCcw size={18} /></button>
                    <button onClick={() => setZoomed(null)} aria-label="Close" className="p-2 border border-taupe/40 ml-2"><X size={18} /></button>
                  </div>
                </div>
                <div className="relative flex-1 overflow-hidden">
                  <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }} contentStyle={{ width: "100%", justifyContent: "center" }}>
                    <img src={SHOTS[zoomed]} alt={`Past website ${zoomed + 1}`} className="max-w-[min(1100px,95vw)] w-full h-auto" />
                  </TransformComponent>
                  <button onClick={() => setZoomed((zoomed - 1 + SHOTS.length) % SHOTS.length)} aria-label="Previous website" className="absolute left-2 md:left-6 top-1/2 -translate-y-1/2 p-3 bg-ink/70 text-warm-white border border-taupe/40"><ChevronLeft size={20} /></button>
                  <button onClick={() => setZoomed((zoomed + 1) % SHOTS.length)} aria-label="Next website" className="absolute right-2 md:right-6 top-1/2 -translate-y-1/2 p-3 bg-ink/70 text-warm-white border border-taupe/40"><ChevronRight size={20} /></button>
                </div>
                <p className="relative z-10 bg-ink text-center text-taupe text-[12px] py-3">Scroll or pinch to zoom · drag to move</p>
              </>
            )}
          </TransformWrapper>
        </div>
      )}
      <Footer />
    </div>
  );
};

export default PastWork;
