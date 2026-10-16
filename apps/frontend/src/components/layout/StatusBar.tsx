import { useEffect, useState } from "react";
import { useMapStore } from "../../stores/mapStore";
import { useLayerStore } from "../../stores/layerStore";
import { formatCoordinates } from "../../utils/format";

export function StatusBar() {
  const cursor = useMapStore((state) => state.cursor);
  const camera = useMapStore((state) => state.camera);
  const panelOpen = useLayerStore((state) => state.panelOpen);
  const [utcTime, setUtcTime] = useState(() => formatUtcTime());

  useEffect(() => {
    const interval = window.setInterval(() => setUtcTime(formatUtcTime()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  if (panelOpen) {
    return null;
  }

  return (
    <footer className="pointer-events-none absolute bottom-3 left-4 right-4 z-30 hidden flex-wrap items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-[0.13em] text-slate-300 md:flex">
      <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#0a111d]/72 px-3 py-2 shadow-xl shadow-black/20 backdrop-blur-xl">
        <span>UTC {utcTime}</span>
        <span className="text-slate-600">/</span>
        <span>{cursor ? formatCoordinates(cursor.lat, cursor.lon) : "Ponteiro fora do mapa"}</span>
      </div>
      <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0a111d]/72 px-3 py-2 shadow-xl shadow-black/20 backdrop-blur-xl">
        <span>Zoom {camera.zoom.toFixed(2)}</span>
        <span className="text-slate-600">/</span>
        <span>Inclinação {Math.round(camera.pitch)}°</span>
      </div>
    </footer>
  );
}

function formatUtcTime() {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC",
    hour12: false
  }).format(new Date());
}
