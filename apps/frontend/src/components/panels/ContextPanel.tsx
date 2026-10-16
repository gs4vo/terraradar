import { AlertTriangle, CloudSun, Gauge, Globe2, Radio, X } from "lucide-react";
import { useMapContext } from "../../features/map/useMapContext";
import { useLayerStore } from "../../stores/layerStore";
import { useMapStore } from "../../stores/mapStore";
import { Aircraft, EarthquakeEvent, FireDetection, GlobalEvent, MapContext, NowEvent, SatellitePosition } from "../../types/api";
import {
  formatCoordinates,
  formatDateTime,
  formatNumber,
  formatPercent,
  formatSpeedKmh,
  formatTemperature,
  translateEventCategory
} from "../../utils/format";

export function ContextPanel() {
  const selectedLocation = useMapStore((state) => state.selectedLocation);
  const selectedFeature = useMapStore((state) => state.selectedFeature);
  const clearSelection = useMapStore((state) => state.clearSelection);
  const enabledLayers = useLayerStore((state) => state.enabledLayers);
  const context = useMapContext(
    selectedLocation,
    enabledLayers.weather,
    enabledLayers.countryInfo,
    enabledLayers.airQuality
  );

  if (!selectedLocation && !selectedFeature) {
    return null;
  }

  return (
    <aside className="safe-area-bottom absolute bottom-0 right-0 top-auto z-40 max-h-[min(78vh,640px)] w-full touch-pan-y overflow-y-auto rounded-t-[26px] border border-white/10 bg-[#0a111d]/94 p-4 text-slate-100 shadow-2xl shadow-black/30 backdrop-blur-2xl md:bottom-24 md:right-4 md:top-24 md:w-[368px] md:rounded-[26px]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Contexto</p>
          <h2 className="text-lg font-semibold">
            {selectedFeature ? featureTitle(selectedFeature.data) : contextTitle(context.data)}
          </h2>
        </div>
        <button
          type="button"
          aria-label="Fechar painel de contexto"
          onClick={clearSelection}
          className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-slate-300 transition hover:border-slate-500 hover:bg-white/5 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      {selectedFeature ? <FeatureDetails feature={selectedFeature.data} /> : null}

      {selectedLocation ? (
        <>
          {context.isLoading ? <p className="text-sm text-slate-400">Carregando dados reais do local...</p> : null}
          {context.isError ? (
            <div className="flex items-center gap-2 text-sm text-signal-red">
              <AlertTriangle size={16} aria-hidden="true" />
              O contexto do local está temporariamente indisponível.
            </div>
          ) : null}
          {context.data ? <LocationContextDetails context={context.data} /> : null}
        </>
      ) : null}
    </aside>
  );
}

function LocationContextDetails({ context }: { context: MapContext }) {
  const place = context.place;
  const weather = context.weather;
  const country = context.country;
  const airQuality = context.airQuality;

  return (
    <div className="space-y-5">
      <section>
        <p className="text-sm text-slate-400">
          {[place?.city, place?.state, place?.country].filter(Boolean).join(", ") || place?.displayName || "Oceano aberto ou área sem nome"}
        </p>
        <p className="mt-2 font-mono text-xs text-slate-500">
          {formatCoordinates(context.latitude, context.longitude)}
        </p>
      </section>

      {weather ? (
        <section className="border-t border-command-line pt-4">
          <div className="mb-3 flex items-center gap-2">
            <CloudSun size={16} className="text-signal-cyan" aria-hidden="true" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">Clima</h3>
          </div>
          <div className="mb-3">
            <p className="text-4xl font-semibold">{formatTemperature(weather.current.temperatureC)}</p>
            <p className="text-sm text-slate-400">
              {weather.current.summary ?? "Condições indisponíveis"} / sensação de{" "}
              {formatTemperature(weather.current.feelsLikeC)}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Metric label="Umidade" value={formatPercent(weather.current.humidityPercent)} />
            <Metric label="Vento" value={formatSpeedKmh(weather.current.windKmh)} />
            <Metric label="Chuva" value={formatUnit(weather.current.rainMm, " mm", { maximumFractionDigits: 1 })} />
            <Metric label="Pressão" value={formatUnit(weather.current.pressureHpa, " hPa", { maximumFractionDigits: 0 })} />
          </dl>
          <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-slate-500">
            Fonte {weather.source} / atualizado em {formatDateTime(weather.current.observedAt ?? weather.fetchedAt)}
          </p>
        </section>
      ) : null}

      {country ? (
        <section className="border-t border-command-line pt-4">
          <div className="mb-3 flex items-center gap-2">
            <Globe2 size={16} className="text-signal-green" aria-hidden="true" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">País</h3>
          </div>
          <h4 className="text-lg font-semibold">
            {country.name} {country.flag}
          </h4>
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="Capital" value={country.capital} />
            <Row label="População" value={formatNumber(country.population)} />
            <Row label="Área" value={formatUnit(country.areaKm2, " km²")} />
            <Row label="Moeda" value={country.currencies.join(", ")} />
            <Row label="Idiomas" value={country.languages.join(", ")} />
            <Row label="Região" value={[country.region, country.subregion].filter(Boolean).join(" / ")} />
          </dl>
          <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-slate-500">Fonte {country.source}</p>
        </section>
      ) : null}

      {airQuality ? (
        <section className="border-t border-command-line pt-4">
          <div className="mb-3 flex items-center gap-2">
            <Gauge size={16} className="text-signal-amber" aria-hidden="true" />
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">Qualidade do ar</h3>
          </div>
          <div className="mb-3">
            <p className="text-3xl font-semibold">{translateAirQualityCategory(airQuality.category) ?? "Medições mais recentes"}</p>
            <p className="text-sm text-slate-400">
              {airQuality.locationName ?? airQuality.locality ?? "Estação OpenAQ mais próxima"}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Metric label="PM2.5" value={formatMeasurement(airQuality.pm25, "µg/m³")} />
            <Metric label="PM10" value={formatMeasurement(airQuality.pm10, "µg/m³")} />
            <Metric label="CO" value={formatMeasurement(airQuality.carbonMonoxide)} />
            <Metric label="NO2" value={formatMeasurement(airQuality.nitrogenDioxide)} />
            <Metric label="SO2" value={formatMeasurement(airQuality.sulfurDioxide)} />
            <Metric label="O3" value={formatMeasurement(airQuality.ozone)} />
          </dl>
          <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-slate-500">
            Fonte {airQuality.source} / atualizado em {formatDateTime(airQuality.observedAt ?? airQuality.fetchedAt)}
          </p>
        </section>
      ) : null}

      <section className="border-t border-command-line pt-4">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">Nas proximidades</h3>
        <dl className="grid grid-cols-3 gap-2 text-center text-xs">
          <Metric label="Aeronaves" value="Indisponível" />
          <Metric label="Incêndios" value="Indisponível" />
          <Metric label="Terremotos" value={String(context.nearby?.recentEarthquakes ?? 0)} />
        </dl>
      </section>

      {context.unavailable.length > 0 ? (
        <section className="border-t border-command-line pt-4 text-sm text-slate-400">
          {context.unavailable.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function FeatureDetails({ feature }: { feature: EarthquakeEvent | GlobalEvent | NowEvent | Aircraft | FireDetection | SatellitePosition }) {
  if ("layer" in feature) {
    return (
      <section className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">{translateFeatureLayer(feature.layer)}</p>
        <p className="text-2xl font-semibold">{feature.title}</p>
        <p className="text-sm text-slate-400">{feature.subtitle ?? "Sem informação adicional do local"}</p>
        <dl className="space-y-2 text-sm">
          <Row label="Horário" value={formatDateTime(feature.occurredAt)} />
          <Row label="Fonte" value={feature.source} />
          <Row label="Coordenadas" value={formatCoordinates(feature.latitude, feature.longitude)} />
        </dl>
      </section>
    );
  }

  if ("magnitude" in feature || feature.source === "USGS") {
    const earthquake = feature as EarthquakeEvent;
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Radio size={17} className="text-signal-red" aria-hidden="true" />
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">Terremoto</p>
        </div>
        <div>
          <p className="text-3xl font-semibold">
            {typeof earthquake.magnitude === "number" ? `M${earthquake.magnitude.toFixed(1)}` : "Magnitude indisponível"}
          </p>
          <p className="text-sm text-slate-400">{earthquake.place ?? "Local indisponível"}</p>
        </div>
        <dl className="space-y-2 text-sm">
          <Row label="Profundidade" value={typeof earthquake.depthKm === "number" ? `${earthquake.depthKm.toFixed(1)} km` : undefined} />
          <Row label="Horário" value={formatDateTime(earthquake.time)} />
          <Row label="Atualizado" value={formatDateTime(earthquake.updatedAt)} />
          <Row label="Coordenadas" value={formatCoordinates(earthquake.latitude, earthquake.longitude)} />
          <Row label="Fonte" value={earthquake.source} />
        </dl>
      </section>
    );
  }

  if (feature.source === "OpenSky Network") {
    const aircraft = feature as Aircraft;
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Radio size={17} className="text-signal-cyan" aria-hidden="true" />
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">Voo / Aeronave</p>
        </div>
        <p className="text-2xl font-semibold">{aircraft.callsign ?? aircraft.icao24}</p>
        <dl className="space-y-2 text-sm">
          <Row label="ICAO24" value={aircraft.icao24} />
          <Row label="País" value={aircraft.country} />
          <Row label="Altitude" value={formatUnit(aircraft.altitudeMeters, " m", { maximumFractionDigits: 0 })} />
          <Row label="Velocidade" value={formatUnit(aircraft.groundSpeedMetersPerSecond, " m/s", { maximumFractionDigits: 1 })} />
          <Row label="Direção" value={formatUnit(aircraft.headingDegrees, "°", { maximumFractionDigits: 0 })} />
          <Row label="Atualizado" value={formatDateTime(aircraft.updatedAt)} />
          <Row label="Fonte" value={aircraft.source} />
        </dl>
      </section>
    );
  }

  if (feature.source === "CelesTrak") {
    const satellite = feature as SatellitePosition;
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Globe2 size={17} className="text-signal-amber" aria-hidden="true" />
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">Satélite</p>
        </div>
        <p className="text-2xl font-semibold">{satellite.name}</p>
        <dl className="space-y-2 text-sm">
          <Row label="NORAD" value={satellite.noradId} />
          <Row label="Altitude" value={formatUnit(satellite.altitudeKm, " km", { maximumFractionDigits: 1 })} />
          <Row label="Velocidade" value={formatUnit(satellite.velocityKmh, " km/h", { maximumFractionDigits: 0 })} />
          <Row label="Coordenadas" value={formatCoordinates(satellite.latitude, satellite.longitude)} />
          <Row label="Atualizado" value={formatDateTime(satellite.updatedAt)} />
          <Row label="Fonte" value={satellite.source} />
        </dl>
      </section>
    );
  }

  const event = feature as GlobalEvent;
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Globe2 size={17} className="text-signal-cyan" aria-hidden="true" />
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-300">Evento global</p>
      </div>
      <div>
        <p className="text-2xl font-semibold">{event.title}</p>
        <p className="text-sm text-slate-400">
          {event.categories.map(translateEventCategory).join(", ") || "Categoria indisponível"}
        </p>
      </div>
      <dl className="space-y-2 text-sm">
        <Row label="Horário" value={formatDateTime(event.occurredAt)} />
        <Row label="Geometria" value={translateGeometryType(event.geometryType)} />
        <Row label="Magnitude" value={event.magnitudeValue ? `${event.magnitudeValue} ${event.magnitudeUnit ?? ""}` : undefined} />
        <Row label="Coordenadas" value={formatCoordinates(event.latitude, event.longitude)} />
        <Row label="Fonte" value={event.source} />
      </dl>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-command-line bg-command-950/60 px-2 py-2">
      <dt className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-slate-100">{value || "Indisponível"}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-slate-200">{value && value.length > 0 ? value : "Indisponível"}</dd>
    </div>
  );
}

function featureTitle(feature: EarthquakeEvent | GlobalEvent | NowEvent | Aircraft | FireDetection | SatellitePosition) {
  if ("layer" in feature) {
    return "Sinal ao vivo";
  }
  if ("magnitude" in feature || feature.source === "USGS") {
    return "Terremoto";
  }
  if (feature.source === "OpenSky Network") {
    return "Aeronave";
  }
  if (feature.source === "CelesTrak") {
    return "Satélite";
  }
  return "Evento global";
}

function contextTitle(context?: MapContext) {
  const place = context?.place;
  return place?.city ?? place?.state ?? place?.country ?? "Local selecionado";
}

function formatUnit(value: number | undefined, unit: string, options: Intl.NumberFormatOptions = {}) {
  return typeof value === "number" && Number.isFinite(value) ? `${formatNumber(value, options)}${unit}` : "Indisponível";
}

function formatMeasurement(value: number | undefined, fallbackUnit?: string) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${formatNumber(value, { maximumFractionDigits: 2 })}${fallbackUnit ? ` ${fallbackUnit}` : ""}`
    : "Indisponível";
}

function translateFeatureLayer(layer: NowEvent["layer"]) {
  return layer === "earthquakes" ? "Terremotos" : "Eventos globais";
}

function translateGeometryType(value?: string) {
  if (value === "Point") return "Ponto";
  if (value === "Polygon") return "Polígono";
  return value;
}

function translateAirQualityCategory(value?: string) {
  const categories: Record<string, string> = {
    Good: "Boa",
    Fair: "Razoável",
    Moderate: "Moderada",
    "Unhealthy for sensitive groups": "Ruim para grupos sensíveis",
    Unhealthy: "Ruim",
    "Very unhealthy": "Muito ruim",
    Poor: "Ruim",
    Bad: "Muito ruim",
    Severe: "Severa",
    Hazardous: "Perigosa"
  };
  return value ? categories[value] ?? value : undefined;
}
