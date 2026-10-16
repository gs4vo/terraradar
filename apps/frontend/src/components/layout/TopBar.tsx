import { Check, Layers, LocateFixed, Share2 } from "lucide-react";
import { useState } from "react";
import { useLayerStore } from "../../stores/layerStore";
import { useMapStore } from "../../stores/mapStore";
import { createShareUrl } from "../../utils/shareView";
import { useMapInstance } from "../map/useMapInstance";
import { SearchBox } from "../search/SearchBox";

export function TopBar() {
  const togglePanel = useLayerStore((state) => state.togglePanel);
  const enabledLayers = useLayerStore((state) => state.enabledLayers);
  const earthquakeMagnitude = useLayerStore((state) => state.earthquakeMagnitude);
  const earthquakePeriod = useLayerStore((state) => state.earthquakePeriod);
  const camera = useMapStore((state) => state.camera);
  const { map } = useMapInstance();
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = createShareUrl({
      camera,
      enabledLayers,
      earthquakeMagnitude,
      earthquakePeriod
    });

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = shareUrl;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copiedWithFallback = document.execCommand("copy");
      textarea.remove();
      setCopied(copiedWithFallback);
      if (copiedWithFallback) {
        window.setTimeout(() => setCopied(false), 2200);
      }
    }
  };

  return (
    <header className="pointer-events-none absolute left-0 right-0 top-0 z-30 flex items-start justify-between gap-3 px-4 py-4 text-slate-100 sm:px-5">
      <div className="pointer-events-auto flex min-w-0 items-center gap-3">
        <div className="flex h-14 w-36 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#050a10]/82 shadow-2xl shadow-black/20 backdrop-blur-xl sm:h-16 sm:w-40">
          <img
            src="/terraradar.png"
            alt="Terra Radar"
            className="h-full w-full scale-125 object-contain drop-shadow-[0_0_12px_rgba(52,211,153,.22)]"
          />
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-emerald-300/15 bg-[#0a111d]/65 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200 shadow-xl shadow-black/10 backdrop-blur-xl md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_9px_rgba(110,231,183,.9)]" aria-hidden="true" />
          AO VIVO
        </div>
      </div>

      <div className="pointer-events-auto mx-auto hidden flex-1 justify-center md:flex">
        <SearchBox />
      </div>

      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          aria-label="Centralizar mapa"
          title="Centralizar mapa"
          onClick={() => map?.flyTo({ center: [0, 15], zoom: 1.15, duration: 900, essential: true })}
          className="hidden h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-[#0a111d]/78 text-slate-300 shadow-2xl shadow-black/20 backdrop-blur-xl transition hover:border-cyan-300/40 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-300 sm:grid"
        >
          <LocateFixed size={17} aria-hidden="true" />
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Compartilhar visualização"
            title="Compartilhar visualização"
            className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-[#0a111d]/78 text-slate-200 shadow-2xl shadow-black/20 backdrop-blur-xl transition hover:border-cyan-300/40 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-300"
          >
            {copied ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
          </button>
          {copied ? (
            <span className="absolute right-0 top-14 whitespace-nowrap rounded-lg border border-emerald-300/20 bg-[#0a111d]/95 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-200 shadow-xl">
              Link copiado
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={togglePanel}
          aria-label="Abrir ou fechar camadas"
          title="Camadas"
          className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-[#0a111d]/78 text-slate-200 shadow-2xl shadow-black/20 backdrop-blur-xl transition hover:border-cyan-300/40 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <Layers size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="pointer-events-auto absolute left-4 right-4 top-[5.5rem] md:hidden">
        <SearchBox />
      </div>
    </header>
  );
}
