import { AlertTriangle } from "lucide-react";
import { Component, ReactNode } from "react";
import { AirQualityLayer } from "./components/layers/AirQualityLayer";
import { EarthquakeLayer } from "./components/layers/EarthquakeLayer";
import { FireLayer } from "./components/layers/FireLayer";
import { FlightLayer } from "./components/layers/FlightLayer";
import { GlobalEventsLayer } from "./components/layers/GlobalEventsLayer";
import { NaturalEventLayer } from "./components/layers/NaturalEventLayer";
import { SatelliteLayer } from "./components/layers/SatelliteLayer";
import { ShipLayer } from "./components/layers/ShipLayer";
import { TrafficLayer } from "./components/layers/TrafficLayer";
import { WeatherVisualLayer } from "./components/layers/WeatherVisualLayer";
import { StatusBar } from "./components/layout/StatusBar";
import { TopBar } from "./components/layout/TopBar";
import { MapProvider } from "./components/map/MapProvider";
import { MapView } from "./components/map/MapView";
import { DataLegend } from "./components/map/DataLegend";
import { MapModeRail } from "./components/map/MapModeRail";
import { ContextPanel } from "./components/panels/ContextPanel";
import { LayerStatus, LayersPanel } from "./components/panels/LayersPanel";
import { useEarthquakes } from "./features/earthquakes/useEarthquakes";
import { useGlobalEvents, useNaturalEvents } from "./features/events/useEvents";
import { useFires } from "./features/fires/useFires";
import { useAirQualityGrid } from "./features/airQuality/useAirQualityGrid";
import { useSatellites } from "./features/space/useSatellites";
import { useFlights } from "./features/transport/useFlights";
import { useShips } from "./features/transport/useShips";
import { useTraffic } from "./features/transport/useTraffic";
import { useWeatherGrid } from "./features/weather/useWeatherGrid";
import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { useRetainedData } from "./hooks/useRetainedData";
import { LayerId, useLayerStore } from "./stores/layerStore";
import { useMapStore } from "./stores/mapStore";

export function App() {
  return (
    <ErrorBoundary>
      <MapProvider>
        <WorldMonitorShell />
      </MapProvider>
    </ErrorBoundary>
  );
}

function WorldMonitorShell() {
  const bbox = useMapStore((state) => state.bbox);
  const zoom = useMapStore((state) => state.camera.zoom);
  const debouncedBBox = useDebouncedValue(bbox, 650);
  const enabledLayers = useLayerStore((state) => state.enabledLayers);
  const earthquakeMagnitude = useLayerStore((state) => state.earthquakeMagnitude);
  const earthquakePeriod = useLayerStore((state) => state.earthquakePeriod);

  const earthquakes = useEarthquakes(
    debouncedBBox,
    earthquakeMagnitude,
    earthquakePeriod,
    enabledLayers.earthquakes
  );
  const events = useGlobalEvents(debouncedBBox, enabledLayers.globalEvents);
  const weatherGrid = useWeatherGrid(
    debouncedBBox,
    enabledLayers.temperature || enabledLayers.rain || enabledLayers.wind
  );
  const airQuality = useAirQualityGrid(debouncedBBox, enabledLayers.airQuality);
  const flights = useFlights(debouncedBBox, enabledLayers.flights);
  const traffic = useTraffic(debouncedBBox, enabledLayers.traffic, zoom);
  const ships = useShips(debouncedBBox, enabledLayers.ships, zoom);
  const fires = useFires(debouncedBBox, enabledLayers.wildfires);
  const volcanoes = useNaturalEvents("volcanoes", debouncedBBox, enabledLayers.volcanoes);
  const floods = useNaturalEvents("floods", debouncedBBox, enabledLayers.floods);
  const satellites = useSatellites(enabledLayers.satellites || enabledLayers.iss);

  const weatherData = useRetainedData(weatherGrid.data);
  const earthquakeData = useRetainedData(earthquakes.data);
  const eventData = useRetainedData(events.data);
  const airQualityData = useRetainedData(airQuality.data);
  const trafficData = useRetainedData(traffic.data);
  const flightData = useRetainedData(flights.data);
  const shipData = useRetainedData(ships.data);
  const fireData = useRetainedData(fires.data);
  const volcanoData = useRetainedData(volcanoes.data);
  const floodData = useRetainedData(floods.data);
  const satelliteData = useRetainedData(satellites.data);

  const statuses: Partial<Record<LayerId, LayerStatus>> = {
    weather: {
      notice: enabledLayers.weather ? "Clique no mapa para ver as condições" : undefined
    },
    earthquakes: {
      loading: earthquakes.isFetching,
      error: earthquakes.isError ? "USGS indisponível" : undefined,
      count: earthquakeData.length
    },
    globalEvents: {
      loading: events.isFetching,
      error: events.isError ? "EONET indisponível" : undefined,
      count: eventData.length
    },
    countryInfo: {
      notice: enabledLayers.countryInfo ? "Clique no mapa para ver os dados do país" : undefined
    },
    temperature: {
      loading: weatherGrid.isFetching,
      error: weatherGrid.isError ? "Mapa de temperatura indisponível" : undefined,
      count: weatherData.length
    },
    rain: {
      loading: weatherGrid.isFetching,
      error: weatherGrid.isError ? "Dados de chuva indisponíveis" : undefined,
      count: weatherData.length
    },
    wind: {
      loading: weatherGrid.isFetching,
      error: weatherGrid.isError ? "Dados de vento indisponíveis" : undefined,
      count: weatherData.length
    },
    airQuality: {
      loading: airQuality.isFetching,
      error: airQuality.isError ? "OpenAQ indisponível" : undefined,
      count: airQualityData.length,
      notice: enabledLayers.airQuality && airQualityData.length === 0 ? "Nenhuma estação recente visível" : undefined
    },
    traffic: {
      loading: traffic.isFetching,
      error: traffic.isError ? "HERE indisponível" : undefined,
      count: trafficData.length,
      notice: enabledLayers.traffic && zoom < 4 ? "Aproxime o mapa para carregar o trânsito" : undefined
    },
    flights: {
      loading: flights.isFetching,
      error: flights.isError ? "OpenSky indisponível" : undefined,
      count: flightData.length
    },
    ships: {
      loading: ships.isFetching,
      error: ships.isError ? "AISStream indisponível" : undefined,
      count: shipData.length,
      notice: enabledLayers.ships && zoom < 3 ? "Aproxime o mapa para carregar os navios" : undefined
    },
    wildfires: {
      loading: fires.isFetching,
      error: fires.isError ? "NASA FIRMS indisponível" : undefined,
      count: fireData.length
    },
    volcanoes: {
      loading: volcanoes.isFetching,
      error: volcanoes.isError ? "NASA EONET indisponível" : undefined,
      count: volcanoData.length
    },
    floods: {
      loading: floods.isFetching,
      error: floods.isError ? "NASA EONET indisponível" : undefined,
      count: floodData.length
    },
    satellites: {
      loading: satellites.isFetching,
      error: satellites.isError ? "ISS indisponível" : undefined,
      count: satelliteData.length
    },
    iss: {
      loading: satellites.isFetching,
      error: satellites.isError ? "ISS indisponível" : undefined,
      count: satelliteData.length
    }
  };

  return (
    <main className="relative h-[100dvh] min-h-[100svh] w-screen overflow-hidden bg-command-950 text-slate-100">
      <MapView />
      <WeatherVisualLayer
        temperatureEnabled={enabledLayers.temperature}
        rainEnabled={enabledLayers.rain}
        windEnabled={enabledLayers.wind}
        data={weatherData}
      />
      <EarthquakeLayer enabled={enabledLayers.earthquakes} data={earthquakeData} />
      <GlobalEventsLayer enabled={enabledLayers.globalEvents} data={eventData} />
      <AirQualityLayer enabled={enabledLayers.airQuality} data={airQualityData} />
      <TrafficLayer enabled={enabledLayers.traffic} data={trafficData} />
      <FlightLayer enabled={enabledLayers.flights} data={flightData} />
      <ShipLayer enabled={enabledLayers.ships} data={shipData} />
      <FireLayer enabled={enabledLayers.wildfires} data={fireData} />
      <NaturalEventLayer category="volcanoes" enabled={enabledLayers.volcanoes} data={volcanoData} />
      <NaturalEventLayer category="floods" enabled={enabledLayers.floods} data={floodData} />
      <SatelliteLayer enabled={enabledLayers.satellites || enabledLayers.iss} data={satelliteData} />
      <TopBar />
      <MapModeRail />
      <LayersPanel statuses={statuses} />
      <ContextPanel />
      <DataLegend />
      <StatusBar />
    </main>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = {
    failed: false
  };

  static getDerivedStateFromError() {
    return {
      failed: true
    };
  }

  override componentDidCatch(error: Error) {
    console.error(error);
  }

  override render() {
    if (this.state.failed) {
      return (
        <main className="grid h-[100dvh] min-h-[100svh] place-items-center bg-command-950 p-6 text-slate-100">
          <div className="max-w-md border border-command-line bg-command-900 p-5 shadow-panel">
            <div className="mb-3 flex items-center gap-2 text-signal-red">
              <AlertTriangle size={18} aria-hidden="true" />
              <h1 className="text-lg font-semibold">O Terra Radar se recuperou de uma falha na interface</h1>
            </div>
            <p className="text-sm text-slate-400">
              O mapa é isolado de falhas nas fontes externas, mas esta sessão encontrou um problema de renderização.
            </p>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
