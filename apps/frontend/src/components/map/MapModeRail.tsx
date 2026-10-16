import {
  Activity,
  CloudRain,
  Gauge,
  Globe2,
  Layers,
  Plane,
  Radio,
  Thermometer,
  Wind,
  type LucideIcon
} from "lucide-react";
import { LayerId, useLayerStore } from "../../stores/layerStore";
import { useMapStore } from "../../stores/mapStore";

interface QuickLayer {
  id: LayerId;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  color: string;
}

const quickLayers: QuickLayer[] = [
  { id: "temperature", label: "Temperatura", shortLabel: "Temp.", icon: Thermometer, color: "#ff8a65" },
  { id: "rain", label: "Chuva e tempestades", shortLabel: "Chuva", icon: CloudRain, color: "#58c7ff" },
  { id: "wind", label: "Vento", shortLabel: "Vento", icon: Wind, color: "#a7e7d2" },
  { id: "globalEvents", label: "Eventos globais", shortLabel: "Eventos", icon: Globe2, color: "#67e8c3" },
  { id: "airQuality", label: "Qualidade do ar", shortLabel: "Ar", icon: Gauge, color: "#c59bff" },
  { id: "traffic", label: "Trânsito", shortLabel: "Trânsito", icon: Activity, color: "#f2c96b" },
  { id: "flights", label: "Voos", shortLabel: "Voos", icon: Plane, color: "#a8bfff" },
  { id: "earthquakes", label: "Terremotos", shortLabel: "Abalos", icon: Radio, color: "#ff7777" }
];

export function MapModeRail() {
  const enabledLayers = useLayerStore((state) => state.enabledLayers);
  const toggleLayer = useLayerStore((state) => state.toggleLayer);
  const setPanelOpen = useLayerStore((state) => state.setPanelOpen);
  const panelOpen = useLayerStore((state) => state.panelOpen);
  const selectedLocation = useMapStore((state) => state.selectedLocation);
  const selectedFeature = useMapStore((state) => state.selectedFeature);

  if (panelOpen || selectedLocation || selectedFeature) {
    return null;
  }

  const visibleLayers = [
    ...quickLayers.slice(0, 4),
    ...quickLayers.slice(4).filter((layer) => enabledLayers[layer.id])
  ];

  return (
    <aside className="pointer-events-auto absolute right-4 top-24 z-20 hidden w-[196px] rounded-[22px] border border-white/10 bg-[#0a111d]/78 p-2 text-slate-100 shadow-2xl shadow-black/20 backdrop-blur-xl lg:block">
      <div className="flex items-center justify-between px-2 pb-2 pt-1">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Modos do mapa</p>
          <p className="mt-0.5 text-xs text-slate-300">Camadas visuais</p>
        </div>
        <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.12em] text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.9)]" />
          Ao vivo
        </span>
      </div>

      <div className="space-y-1">
        {visibleLayers.map((layer) => {
          const Icon = layer.icon;
          const active = enabledLayers[layer.id];
          return (
            <button
              key={layer.id}
              type="button"
              aria-pressed={active}
              onClick={() => toggleLayer(layer.id)}
              className={`group flex w-full items-center gap-2 rounded-2xl px-2 py-2 text-left transition focus:outline-none focus:ring-2 focus:ring-cyan-300/70 ${
                active ? "bg-white/[0.1]" : "hover:bg-white/[0.06]"
              }`}
            >
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border"
                style={{
                  color: layer.color,
                  borderColor: active ? `${layer.color}66` : "rgba(148,163,184,.12)",
                  backgroundColor: active ? `${layer.color}18` : "rgba(7,9,13,.34)"
                }}
              >
                <Icon size={15} strokeWidth={2.1} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-slate-100">{layer.label}</span>
                <span className={`mt-0.5 block text-[10px] ${active ? "text-slate-400" : "text-slate-600"}`}>
                  {active ? "Visível no mapa" : "Desativado"}
                </span>
              </span>
              <span
                className={`h-1.5 w-1.5 rounded-full transition ${active ? "opacity-100" : "opacity-0 group-hover:opacity-40"}`}
                style={{ backgroundColor: layer.color, boxShadow: active ? `0 0 9px ${layer.color}` : undefined }}
              />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setPanelOpen(true)}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-300/30 hover:bg-cyan-300/[0.08] hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-300/70"
      >
        <Layers size={14} aria-hidden="true" />
        Todas as camadas
      </button>
    </aside>
  );
}

