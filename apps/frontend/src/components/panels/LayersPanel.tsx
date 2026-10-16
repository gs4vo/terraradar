import {
  Activity,
  CloudRain,
  CloudSun,
  Flame,
  Gauge,
  Globe2,
  Info,
  Layers,
  Mountain,
  Plane,
  Radio,
  Satellite,
  Ship,
  Thermometer,
  Waves,
  Wind,
  type LucideIcon,
  X
} from "lucide-react";
import {
  EarthquakeMagnitudeFilter,
  EarthquakePeriod,
  LayerId,
  useLayerStore
} from "../../stores/layerStore";

export interface LayerStatus {
  loading?: boolean;
  error?: string;
  count?: number;
  notice?: string;
}

interface LayerDefinition {
  id: LayerId;
  label: string;
  icon: LucideIcon;
}

const categories: Array<{ label: string; layers: LayerDefinition[] }> = [
  {
    label: "Clima",
    layers: [
      { id: "weather", label: "Condições do tempo", icon: CloudSun },
      { id: "temperature", label: "Temperatura", icon: Thermometer },
      { id: "rain", label: "Chuva", icon: CloudRain },
      { id: "wind", label: "Vento", icon: Wind },
      { id: "airQuality", label: "Qualidade do ar", icon: Gauge }
    ]
  },
  {
    label: "Transportes",
    layers: [
      { id: "traffic", label: "Trânsito", icon: Activity },
      { id: "flights", label: "Voos", icon: Plane },
      { id: "ships", label: "Navios", icon: Ship }
    ]
  },
  {
    label: "Eventos naturais",
    layers: [
      { id: "earthquakes", label: "Terremotos", icon: Radio },
      { id: "wildfires", label: "Incêndios florestais", icon: Flame },
      { id: "volcanoes", label: "Vulcões", icon: Mountain },
      { id: "floods", label: "Enchentes", icon: Waves }
    ]
  },
  {
    label: "Espaço",
    layers: [
      { id: "satellites", label: "Satélites", icon: Satellite },
      { id: "iss", label: "ISS", icon: Satellite }
    ]
  },
  {
    label: "Informações",
    layers: [
      { id: "globalEvents", label: "Eventos globais", icon: Globe2 },
      { id: "countryInfo", label: "Informações do país", icon: Info }
    ]
  }
];

const magnitudeOptions: Array<{ label: string; value: EarthquakeMagnitudeFilter }> = [
  { label: "Todas", value: "all" },
  { label: "2+", value: "2" },
  { label: "4+", value: "4" },
  { label: "5+", value: "5" },
  { label: "6+", value: "6" }
];

const periodOptions: Array<{ label: string; value: EarthquakePeriod }> = [
  { label: "1h", value: "hour" },
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
  { label: "30d", value: "30d" }
];

export function LayersPanel({ statuses }: { statuses: Partial<Record<LayerId, LayerStatus>> }) {
  const panelOpen = useLayerStore((state) => state.panelOpen);
  const togglePanel = useLayerStore((state) => state.togglePanel);
  const setPanelOpen = useLayerStore((state) => state.setPanelOpen);
  const enabledLayers = useLayerStore((state) => state.enabledLayers);
  const toggleLayer = useLayerStore((state) => state.toggleLayer);
  const setLayerEnabled = useLayerStore((state) => state.setLayerEnabled);
  const earthquakeMagnitude = useLayerStore((state) => state.earthquakeMagnitude);
  const earthquakePeriod = useLayerStore((state) => state.earthquakePeriod);
  const setEarthquakeMagnitude = useLayerStore((state) => state.setEarthquakeMagnitude);
  const setEarthquakePeriod = useLayerStore((state) => state.setEarthquakePeriod);

  const activeCount = Object.values(enabledLayers).filter(Boolean).length;

  const applyPreset = (ids: LayerId[]) => {
    const preset = new Set(ids);
    categories.flatMap((category) => category.layers).forEach((layer) => {
      setLayerEnabled(layer.id, preset.has(layer.id));
    });
  };

  if (!panelOpen) {
    return (
      <button
        type="button"
        aria-label="Abrir painel de camadas"
        onClick={togglePanel}
        className="absolute left-4 top-24 z-30 hidden h-11 items-center gap-2 rounded-2xl border border-white/10 bg-[#0a111d]/78 px-3 text-sm font-medium text-slate-100 shadow-2xl shadow-black/20 backdrop-blur-xl transition hover:border-cyan-300/40 focus:outline-none focus:ring-2 focus:ring-cyan-300 md:flex"
      >
        <Layers size={18} aria-hidden="true" />
        Camadas
      </button>
    );
  }

  return (
    <aside
      aria-label="Camadas"
      className="safe-area-bottom absolute bottom-0 left-0 right-0 z-30 max-h-[min(78vh,640px)] touch-pan-y overflow-y-auto rounded-t-[26px] border border-white/10 bg-[#0a111d]/94 p-3 text-slate-100 shadow-2xl shadow-black/30 backdrop-blur-2xl md:bottom-24 md:left-4 md:right-auto md:top-24 md:w-[328px] md:rounded-[26px]"
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Camadas</p>
            <span className="rounded-full bg-cyan-300/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">{activeCount} ativas</span>
          </div>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">Sinais globais</h2>
        </div>
        <button
          type="button"
          aria-label="Fechar painel de camadas"
          onClick={() => setPanelOpen(false)}
          className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-slate-300 transition hover:border-slate-500 hover:bg-white/5 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-black/10 p-1">
        <PresetButton label="Clima" onClick={() => applyPreset(["weather", "temperature", "rain", "wind"])} />
        <PresetButton label="Eventos" onClick={() => applyPreset(["earthquakes", "globalEvents", "wildfires"])} />
        <PresetButton label="Limpar" onClick={() => applyPreset([])} />
      </div>

      <div className="space-y-4">
        {categories.map((category) => (
          <section key={category.label} aria-labelledby={`category-${category.label}`}>
            <h3
              id={`category-${category.label}`}
              className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500"
            >
              {category.label}
            </h3>
            <div className="space-y-1 rounded-2xl border border-white/[0.06] bg-black/10 p-1">
              {category.layers.map((layer) => (
                <LayerToggle
                  key={layer.id}
                  layer={layer}
                  enabled={enabledLayers[layer.id]}
                  status={statuses[layer.id]}
                  onToggle={() => toggleLayer(layer.id)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      {enabledLayers.earthquakes ? (
        <section className="mt-4 rounded-2xl border border-white/10 bg-white/[0.025] p-3">
          <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Filtros de terremotos
          </h3>
          <SegmentedControl
            label="Magnitude"
            options={magnitudeOptions}
            value={earthquakeMagnitude}
            onChange={setEarthquakeMagnitude}
          />
          <SegmentedControl
            label="Período"
            options={periodOptions}
            value={earthquakePeriod}
            onChange={setEarthquakePeriod}
          />
          <EarthquakeLegend />
        </section>
      ) : null}

      {enabledLayers.globalEvents ? <EventsLegend /> : null}
    </aside>
  );
}

function LayerToggle({
  layer,
  enabled,
  status,
  onToggle
}: {
  layer: LayerDefinition;
  enabled: boolean;
  status?: LayerStatus;
  onToggle: () => void;
}) {
  const Icon = layer.icon;
  const statusText = getStatusText(layer, enabled, status);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      className={`group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition focus:outline-none focus:ring-2 focus:ring-cyan-300 ${
        enabled ? "bg-white/[0.06]" : "hover:bg-white/[0.05]"
      }`}
    >
      <span className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-command-950/80 text-slate-300 group-hover:text-white">
        <Icon size={16} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-100">{layer.label}</span>
        <span className="block truncate text-xs text-slate-500">{statusText}</span>
      </span>
      <span
        className={`relative h-5 w-9 rounded-full border transition ${
          enabled ? "border-cyan-300/70 bg-cyan-300/20" : "border-slate-700 bg-command-950/70"
        }`}
      >
        <span
          className={`absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-slate-200 transition ${
            enabled ? "left-5 bg-cyan-200 shadow-[0_0_8px_rgba(103,232,249,.7)]" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}

function PresetButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 transition hover:bg-white/[0.08] hover:text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-300"
    >
      {label}
    </button>
  );
}

function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange
}: {
  label: string;
  options: Array<{ label: string; value: T }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="mb-3">
      <p className="mb-1 text-xs text-slate-400">{label}</p>
      <div className="grid grid-cols-5 border border-command-line">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`min-h-8 px-2 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-signal-cyan ${
              option.value === value
                ? "bg-signal-cyan text-command-950"
                : "bg-command-950/70 text-slate-300 hover:bg-white/5"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function EarthquakeLegend() {
  const levels = [
    { label: "Leve · abaixo de 4", size: 8 },
    { label: "Significativo · 4–6", size: 12 },
    { label: "Forte · 6+", size: 16 }
  ];

  return (
    <div className="mt-4 space-y-2 text-xs text-slate-300">
      <p className="font-semibold uppercase tracking-[0.16em] text-slate-500">Magnitude dos terremotos</p>
      {levels.map(({ label, size }) => (
        <div key={label} className="flex items-center gap-2">
          <span className="grid h-5 w-5 place-items-center" aria-hidden="true">
            <span
              className="rotate-45 border border-red-300 bg-red-400/25 shadow-[0_0_7px_rgba(248,113,113,.28)]"
              style={{ width: size, height: size }}
            />
          </span>
          <span>{label}</span>
        </div>
      ))}
      <p className="pt-1 text-[11px] text-slate-500">Um anel sísmico destaca magnitudes 5 ou maiores.</p>
    </div>
  );
}

function EventsLegend() {
  return (
    <section className="mt-4 rounded-2xl border border-white/10 bg-white/[0.025] p-3 text-xs text-slate-300">
      <p className="mb-2 font-semibold uppercase tracking-[0.16em] text-slate-500">Eventos globais</p>
      <div className="flex flex-wrap gap-2">
        <LegendChip color="#40d9ff" label="Outro evento" icon={Globe2} />
        <LegendChip color="#ff6b6b" label="Incêndio florestal" icon={Flame} />
        <LegendChip color="#6ea8ff" label="Tempestade" icon={CloudRain} />
        <LegendChip color="#f4c15d" label="Vulcão" icon={Mountain} />
        <LegendChip color="#69d9ff" label="Enchente" icon={Waves} />
      </div>
    </section>
  );
}

function LegendChip({ color, label, icon: Icon }: { color: string; label: string; icon: LucideIcon }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-command-line px-2 py-1">
      <Icon size={12} style={{ color }} aria-hidden="true" />
      {label}
    </span>
  );
}

function getStatusText(layer: LayerDefinition, enabled: boolean, status?: LayerStatus) {
  if (status?.loading && typeof status.count === "number" && status.count > 0) {
    return `${status.count.toLocaleString("pt-BR")} visíveis · atualizando`;
  }
  if (status?.loading) {
    return "Carregando...";
  }
  if (status?.error) {
    return status.error;
  }
  if (status?.notice) {
    return status.notice;
  }
  if (enabled && typeof status?.count === "number") {
    return `${status.count.toLocaleString("pt-BR")} visíveis`;
  }
  return enabled ? "Ativa" : "Desativada";
}
