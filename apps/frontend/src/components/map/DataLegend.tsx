import { CloudRain, Gauge, Thermometer, Wind } from "lucide-react";
import { useLayerStore } from "../../stores/layerStore";

const legends = [
  {
    id: "temperature" as const,
    label: "Temperatura",
    unit: "°C",
    icon: Thermometer,
    stops: ["#4f8cff", "#54c8ff", "#80e0a2", "#f4cc62", "#ff6d6d"],
    values: ["-10", "0", "15", "28", "40+"]
  },
  {
    id: "rain" as const,
    label: "Precipitação",
    unit: "mm",
    icon: CloudRain,
    stops: ["#1d416c", "#3288c4", "#59d5e7", "#b0f0cd", "#f4e58b"],
    values: ["0", "1", "5", "15", "40+"]
  },
  {
    id: "wind" as const,
    label: "Velocidade do vento",
    unit: "km/h",
    icon: Wind,
    stops: ["#75c8ff", "#7de0ca", "#f0e47b", "#ffb15e", "#ff6d6d"],
    values: ["0", "10", "25", "50", "80+"]
  },
  {
    id: "airQuality" as const,
    label: "Qualidade do ar",
    unit: "AQI",
    icon: Gauge,
    stops: ["#65d69c", "#d4e76c", "#f4c15d", "#ff914d", "#ef5b6f"],
    values: ["Boa", "Razoável", "Ruim", "Muito ruim", "Severa"]
  }
];

export function DataLegend() {
  const enabledLayers = useLayerStore((state) => state.enabledLayers);
  const panelOpen = useLayerStore((state) => state.panelOpen);
  const activeLegend = legends.find((legend) => enabledLayers[legend.id]);

  if (panelOpen) {
    return null;
  }

  if (!activeLegend) {
    return (
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-[#0a111d]/72 px-3 py-2 text-[11px] text-slate-400 shadow-xl shadow-black/20 backdrop-blur-xl md:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
        Selecione um modo do mapa para ver a escala
      </div>
    );
  }

  const Icon = activeLegend.icon;
  return (
    <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/10 bg-[#0a111d]/78 px-3 py-2.5 text-[10px] text-slate-300 shadow-xl shadow-black/20 backdrop-blur-xl sm:flex">
      <span className="flex items-center gap-1.5 whitespace-nowrap font-medium text-slate-100">
        <Icon size={14} className="text-cyan-200" aria-hidden="true" />
        {activeLegend.label}
      </span>
      <span className="h-4 w-px bg-white/10" />
      <div className="min-w-[180px]">
        <div className="h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${activeLegend.stops.join(", ")})` }} />
        <div className="mt-1 flex justify-between gap-3 text-[9px] text-slate-500">
          {activeLegend.values.map((value) => (
            <span key={value}>{value}</span>
          ))}
        </div>
      </div>
      <span className="text-[9px] uppercase tracking-[0.12em] text-slate-500">{activeLegend.unit}</span>
    </div>
  );
}

