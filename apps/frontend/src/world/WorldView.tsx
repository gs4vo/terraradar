import { useQuery } from "@tanstack/react-query";
import { ShareDialog } from "../ShareDialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchCameras, fetchPasses, fetchSky, fetchWorld, roundCoordinate } from "../lib/api";
import { bestFirst, Camera, CameraFilter, CAMERA_FILTERS, CAMERAS, matches, STATION_CAMERA, surprise } from "../lib/cameras";
import { defaultCity } from "../lib/cities";
import { fetchRadar } from "../lib/radar";
import { fetchSatellite } from "../lib/satellite";
import { storiesOf, Story } from "../lib/today";
import { readStored, writeStored } from "../lib/storage";
import { City, Forecast, WorldEventKind, WorldSnapshot } from "../lib/types";
import { useSlot } from "../lib/useSlot";
import { ago, EventFilter, isInPeriod, KINDS, Period, sortEvents, stamp, subtitle } from "../lib/worldEvents";
import { CameraDetail, CameraList, WindyCredit } from "./Cameras";
import { EventBadge } from "./EventBadge";
import { EventDetail } from "./EventDetail";
import { FilmBar, FilmKind } from "./FilmBar";
import { HALF_FRACTION, isWide, PANEL_WIDTH, PEEK_HEIGHT, SheetState } from "./panel";
import { Sheet } from "./Sheet";
import { StationDetail } from "./StationDetail";
import { Stories } from "./Stories";
import { storyImage } from "./storyImage";
import { LayerId, Padding, Projection, STATION_ID, WorldMap } from "./WorldMap";

const MINUTE = 60_000;
const FILTERS = ["all", ...(Object.keys(KINDS) as WorldEventKind[])] as const;
const SOLAR_STORMS = ["", "fraca", "moderada", "forte", "severa", "extrema"];
const LAYER_LABELS: Array<[LayerId, string]> = [
  ["night", "Dia e noite agora"],
  ["aurora", "Aurora"],
  ["station", "Estação Espacial"],
  ["plates", "Placas tectônicas"],
  ["tracks", "Rota dos ciclones"]
];

const padding = (state: SheetState): Padding =>
  isWide()
    ? { left: PANEL_WIDTH, top: 60, bottom: 0, right: 0 }
    : { left: 0, right: 0, top: 70, bottom: state === "peek" ? PEEK_HEIGHT : innerHeight * HALF_FRACTION };

function storedWorld(): WorldSnapshot | undefined {
  const stored = readStored<WorldSnapshot>("world");
  return Array.isArray(stored?.events) ? stored : undefined;
}

export default function WorldView({ hidden }: { hidden: boolean }) {
  const now = useSlot(MINUTE);
  const { data, isError } = useQuery({
    queryKey: ["world"],
    queryFn: async ({ signal }) => {
      const world = await fetchWorld(signal);
      if (world.events.length > 0) writeStored("world", world);
      return world;
    },
    initialData: storedWorld,
    initialDataUpdatedAt: 0,
    staleTime: MINUTE,
    // Logo que o servidor liga, a primeira coleta ainda está em andamento.
    refetchInterval: (query) => (query.state.data?.updatedAt ? 2 * MINUTE : 4_000),
    enabled: !hidden
  });

  const { data: sky } = useQuery({
    queryKey: ["sky"],
    queryFn: ({ signal }) => fetchSky(signal),
    staleTime: 5 * MINUTE,
    refetchInterval: 10 * MINUTE,
    enabled: !hidden
  });

  const [filmKind, setFilmKind] = useState<FilmKind>();
  const { data: film, isError: filmFailed } = useQuery({
    queryKey: ["film", filmKind],
    queryFn: ({ signal }) => (filmKind === "radar" ? fetchRadar(signal) : fetchSatellite(signal)),
    staleTime: 5 * MINUTE,
    refetchInterval: 5 * MINUTE,
    enabled: filmKind !== undefined && !hidden
  });

  // Undefined fora do modo câmeras.
  const [cameraFilter, setCameraFilter] = useState<CameraFilter>();
  const [tiles, setTiles] = useState("");
  const { data: windy } = useQuery({
    queryKey: ["cameras", tiles],
    queryFn: ({ signal }) => fetchCameras(tiles, signal),
    staleTime: 10 * MINUTE,
    placeholderData: (previous) => previous,
    enabled: cameraFilter !== undefined && tiles !== "" && !hidden
  });

  const [tour, setTour] = useState<{ stories: Story[]; index: number }>();
  const [sharing, setSharing] = useState<Story>();
  const story = tour?.stories[tour.index];

  const [filter, setFilter] = useState<EventFilter>("all");
  const [period, setPeriod] = useState<Period>(7);
  const [selectedId, setSelectedId] = useState<string>();
  const [sheet, setSheet] = useState<SheetState>("peek");
  const [projection, setProjection] = useState<Projection>("globe");
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({ night: true, aurora: true, station: true, plates: false, tracks: true });
  const [layersOpen, setLayersOpen] = useState(false);
  const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "failed">("loading");

  const containerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<WorldMap>(null);

  const events = useMemo(() => sortEvents(data?.events ?? [], now), [data, now]);
  const current = useMemo(() => events.filter((event) => isInPeriod(event, period, now)), [events, period, now]);
  const shown = useMemo(
    () => (filter === "all" ? current : current.filter((event) => event.kind === filter)),
    [current, filter]
  );
  const told = story && typeof story.place === "object" && "event" in story.place ? story.place.event : undefined;
  const selected = told ?? (selectedId ? events.find((event) => event.id === selectedId) : undefined);

  const cameras = useMemo(() => {
    if (!cameraFilter) return undefined;
    const chosen = CAMERAS.filter((camera) => matches(camera, cameraFilter));
    // O catálogo da Windy não separa por assunto do nosso jeito: só entra sem filtro ou no Brasil.
    return tiles === "" ? chosen : [...chosen, ...(windy ?? []).filter((camera) => matches(camera, cameraFilter))];
  }, [cameraFilter, tiles, windy]);
  const [openCamera, setOpenCamera] = useState<Camera>();
  const camera = cameras && openCamera;

  const camerasRef = useRef(cameras);
  useEffect(() => {
    camerasRef.current = cameras;
  }, [cameras]);
  const pick = useCallback((id: string) => {
    setTour(undefined);
    const chosen = camerasRef.current?.find((camera) => camera.id === id);
    // O vídeo da Estação Espacial fica na ficha dela, junto com a posição ao vivo.
    setOpenCamera(chosen?.id === STATION_CAMERA ? undefined : chosen);
    setSelectedId(chosen?.id === STATION_CAMERA ? STATION_ID : chosen ? undefined : id);
    setSheet("half");
    bodyRef.current?.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let map: WorldMap;
    try {
      map = new WorldMap(containerRef.current!, "globe", {
        onReady: () => {
          setMapStatus("ready");
          map.home(padding("peek"));
        },
        onPick: pick,
        onTap: () => setLayersOpen(false),
        onMove: setTiles
      });
    } catch {
      // Sem WebGL não há mapa, mas a lista continua útil.
      queueMicrotask(() => setMapStatus("failed"));
      return;
    }
    mapRef.current = map;
    return () => {
      mapRef.current = null;
      map.destroy();
    };
  }, [pick]);

  useEffect(() => mapRef.current?.setEvents(shown, selected), [shown, selected]);
  useEffect(() => {
    const map = mapRef.current;
    map?.setCameras(cameras?.filter(({ id }) => id !== STATION_CAMERA), camera);
  }, [cameras, camera]);
  useEffect(() => {
    if (openCamera) mapRef.current?.flyToCamera(openCamera, padding("half"));
  }, [openCamera]);
  useEffect(() => {
    if (sky) mapRef.current?.setSky(sky);
  }, [sky]);
  useEffect(() => mapRef.current?.setFilm(filmKind && film), [filmKind, film]);
  useEffect(() => mapRef.current?.setProjection(projection), [projection]);
  useEffect(() => {
    LAYER_LABELS.forEach(([layer]) => mapRef.current?.setLayer(layer, layers[layer]));
  }, [layers]);
  useEffect(() => {
    if (!hidden) mapRef.current?.resize();
  }, [hidden]);

  // Só voa quando a escolha muda, e não a cada atualização dos dados.
  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);
  useEffect(() => {
    if (selectedId === STATION_ID) mapRef.current?.flyToStation(padding("half"));
    const target = eventsRef.current.find((event) => event.id === selectedId);
    if (target) mapRef.current?.flyTo(target, padding("half"));
  }, [selectedId]);

  const showFrame = useCallback((index: number) => mapRef.current?.showFrame(index), []);
  const toggleFilm = (kind: FilmKind) => {
    setFilmKind(filmKind === kind ? undefined : kind);
    if (filmKind === kind) return;
    setCameraFilter(undefined);
    setSelectedId(undefined);
    setSheet("peek");
    // As nuvens ficam bonitas de longe; a chuva interessa em volta da cidade.
    if (kind === "satellite") return mapRef.current?.home(padding("peek"));
    const { longitude, latitude } = readStored<City>("city") ?? defaultCity();
    mapRef.current?.flyToPlace(longitude, latitude, padding("peek"));
  };

  const chooseCameras = (next?: CameraFilter) => {
    setCameraFilter(next);
    setOpenCamera(undefined);
    setSelectedId(undefined);
    setFilmKind(undefined);
    setSheet(next ? "half" : "peek");
    bodyRef.current?.scrollTo(0, 0);
    if (next !== "BR") return mapRef.current?.home(padding(next ? "half" : "peek"));
    mapRef.current?.flyToPlace(-52, -15, padding("half"), 2.6);
  };
  const surpriseMe = () => {
    const next = surprise(CAMERAS.filter((option) => matches(option, cameraFilter ?? "all")), now, selectedId === STATION_ID ? STATION_CAMERA : camera?.id);
    if (next) pick(next.id);
  };

  const city = readStored<City>("city") ?? defaultCity();
  const { data: passes } = useQuery({
    queryKey: ["passes", roundCoordinate(city.latitude), roundCoordinate(city.longitude)],
    queryFn: ({ signal }) => fetchPasses(city, signal),
    staleTime: 3 * 60 * MINUTE,
    enabled: !hidden
  });
  const startTour = () => {
    const key = `${roundCoordinate(city.latitude)},${roundCoordinate(city.longitude)}`;
    const forecast = readStored<Array<[string, Forecast]>>("forecasts")?.find(([other]) => other === key)?.[1];
    setFilter("all");
    setCameraFilter(undefined);
    setFilmKind(undefined);
    setSelectedId(undefined);
    setLayersOpen(false);
    setTour({ stories: storiesOf({ events, city, now, sky, passes, forecast }), index: 0 });
  };
  const endTour = () => {
    setTour(undefined);
    showWorld();
  };
  useEffect(() => {
    const map = mapRef.current;
    if (!story || !map) return;
    const { place } = story;
    if (place === "world") map.home(padding("half"));
    else if (place === "station") map.flyToStation(padding("half"));
    else if ("event" in place) map.flyTo(place.event, padding("half"), place.zoom);
    else map.flyToPlace(place.longitude, place.latitude, padding("half"), place.zoom);
  }, [story]);

  const showWorld = () => {
    setSelectedId(undefined);
    setOpenCamera(undefined);
    setSheet("peek");
    mapRef.current?.home(padding("peek"));
  };

  const pending = !data || (!data.updatedAt && events.length === 0);
  const failing = data ? Object.values(data.sources).some((source) => !source.ok) : false;

  return (
    <main className="world" hidden={hidden} data-stories={tour ? "" : undefined}>
      <div className="world-map" ref={containerRef} />
      {mapStatus !== "ready" && (
        <p className="world-status" role="status">
          {mapStatus === "loading"
            ? "Carregando o mapa…"
            : "Este navegador não conseguiu abrir o mapa. A lista continua disponível."}
        </p>
      )}

      <div className="world-top">
        <div className="chips" role="group" aria-label="Tipo de evento">
          {events.length > 0 && !cameraFilter && (
            <button type="button" className="today-chip" onClick={startTour}>
              A Terra hoje
            </button>
          )}
          <button type="button" className="film-chip" aria-pressed={cameraFilter !== undefined} onClick={() => chooseCameras(cameraFilter ? undefined : "all")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 17H4.5A1.5 1.5 0 0 1 3 15.5zM14.5 11l6-3v8l-6-3z" />
            </svg>
            Câmeras ao vivo
          </button>
          {cameraFilter &&
            CAMERA_FILTERS.map(([option, label]) => (
              <button key={option} type="button" aria-pressed={cameraFilter === option} onClick={() => chooseCameras(option)}>
                {label}
              </button>
            ))}
          {!cameraFilter && (
            <>
              <button type="button" className="film-chip" aria-pressed={filmKind === "radar"} onClick={() => toggleFilm("radar")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 15a4.5 4.5 0 0 1 .5-9A5.5 5.5 0 0 1 18 8a3.5 3.5 0 0 1 0 7M8 18l-1 3M12.5 15l-1.5 6M17 18l-1 3" />
                </svg>
                Radar de chuva
              </button>
              <button type="button" className="film-chip" aria-pressed={filmKind === "satellite"} onClick={() => toggleFilm("satellite")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9.5 9.5l5 5M8 3l5 5-5 5-5-5zM16 11l5 5-5 5-5-5zM16.5 3a4.5 4.5 0 0 1 4.5 4.5" />
                </svg>
                Satélite
              </button>
              {FILTERS.filter((option) => option === "all" || option === filter || current.some((event) => event.kind === option)).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={filter === option}
                  onClick={() => {
                    setFilter(option);
                    setSelectedId(undefined);
                  }}
                >
                  {option !== "all" && <i style={{ background: KINDS[option].color }} />}
                  {option === "all" ? "Tudo" : KINDS[option].label}{" "}
                  {option === "all" ? current.length : current.filter((event) => event.kind === option).length}
                </button>
              ))}
            </>
          )}
        </div>
        {filmKind && (
          <FilmBar
            key={filmKind}
            kind={filmKind}
            film={film}
            failed={filmFailed}
            now={now}
            onFrame={showFrame}
            onPreload={async () => mapRef.current?.preloadFilm()}
          />
        )}
      </div>

      <div className="map-tools">
        <div>
          <button type="button" aria-label="Aproximar" onClick={() => mapRef.current?.zoom(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
          <button type="button" aria-label="Afastar" onClick={() => mapRef.current?.zoom(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
          </button>
        </div>
        <button type="button" aria-label="Camadas do mapa" aria-expanded={layersOpen} onClick={() => setLayersOpen(!layersOpen)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5" /></svg>
        </button>
        <button type="button" aria-label="Ver o mundo inteiro" onClick={showWorld}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18" /></svg>
        </button>
      </div>
      {layersOpen && (
        <div className="layers-panel">
          <div className="segmented" role="group" aria-label="Formato do mapa">
            {(["globe", "mercator"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={projection === option} onClick={() => setProjection(option)}>
                {option === "globe" ? "Globo" : "Plano"}
              </button>
            ))}
          </div>
          {LAYER_LABELS.map(([layer, label]) => (
            <label key={layer}>
              {label}
              <input
                type="checkbox"
                checked={layers[layer]}
                onChange={(event) => setLayers({ ...layers, [layer]: event.target.checked })}
              />
            </label>
          ))}
          {sky && sky.station.length > 0 && layers.station && (
            <button
              type="button"
              onClick={() => {
                pick(STATION_ID);
                setLayersOpen(false);
              }}
            >
              Ver onde a estação está
            </button>
          )}
          {sky?.aurora && layers.aurora && (
            <p>
              {sky.aurora.solarStorm > 0
                ? `Tempestade solar ${SOLAR_STORMS[sky.aurora.solarStorm]} agora: a aurora pode ir mais longe dos polos.`
                : "Sem tempestade solar agora: a aurora fica perto dos polos."}
            </p>
          )}
        </div>
      )}
      <p className="map-credit">
        <a href="https://openfreemap.org/">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>{" "}
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
      </p>

      <Sheet
        state={sheet}
        onState={setSheet}
        header={
          cameras ? (
            <div className="sheet-header">
              <h1>{cameras.length} {cameras.length === 1 ? "câmera" : "câmeras"}</h1>
              <button type="button" className="pill" onClick={surpriseMe}>
                Me surpreenda
              </button>
            </div>
          ) : (
            <div className="sheet-header">
              <h1>{pending ? "Eventos" : `${shown.length} ${shown.length === 1 ? "evento" : "eventos"}`}</h1>
              <div className="segmented" role="group" aria-label="Período">
                {([1, 7] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={period === option}
                    onClick={() => {
                      setPeriod(option);
                      setSelectedId(undefined);
                    }}
                  >
                    {option === 1 ? "24 h" : "7 dias"}
                  </button>
                ))}
              </div>
            </div>
          )
        }
      >
        <div className="sheet-body" ref={bodyRef}>
          {selectedId === STATION_ID ? (
            <StationDetail points={sky?.station ?? []} backLabel={cameras && "Todas as câmeras"} onBack={() => setSelectedId(undefined)} />
          ) : camera ? (
            <CameraDetail camera={camera} now={now} onBack={() => setOpenCamera(undefined)} />
          ) : cameras ? (
            <CameraList cameras={bestFirst(cameras, now)} now={now} onPick={pick} />
          ) : selected ? (
            <EventDetail event={selected} all={events} now={now} onBack={() => setSelectedId(undefined)} />
          ) : (
            <>
              {pending && (
                <p className="empty" role="status">
                  {isError ? "Não foi possível buscar os eventos. Tentando de novo…" : "Buscando os eventos…"}
                </p>
              )}
              {!pending && shown.length === 0 && <p className="empty">Nenhum evento neste período.</p>}
              <ul className="events">
                {shown.map((event) => (
                  <li key={event.id}>
                    <button type="button" onClick={() => pick(event.id)}>
                      <EventBadge event={event} />
                      <span>
                        <b>{event.title}</b>
                        <small>{subtitle(event)}</small>
                        <small>{stamp(event, now)}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {cameras ? (
            !camera && (
              <>
                <p className="note">Câmeras que os próprios donos deixam abertas para todos. Se uma sair do ar, tente mais tarde.</p>
                {cameras.some(({ id }) => id.startsWith("windy-")) && <WindyCredit />}
              </>
            )
          ) : (
            <p className="note">
              {data?.updatedAt && `Atualizado ${ago(data.updatedAt, now)}${isError ? ", sem conexão agora" : ""}. `}
              {failing && "Uma das fontes está fora do ar; mostramos os últimos dados dela. "}
              Terremotos a partir de magnitude 4 (USGS). Ciclones, vulcões e incêndios da NASA EONET, sem queimadas
              controladas. Avisos do INMET. Enchentes e secas do GDACS (ONU e Comissão Europeia), estimadas por computador.
              Tsunamis e aurora da NOAA. Rota da Estação Espacial da NASA. Placas: Peter Bird (2003), Hugo Ahlenius e Nordpil.
            </p>
          )}
        </div>
      </Sheet>
      {tour && (
        <Stories
          stories={tour.stories}
          index={tour.index}
          onIndex={(index) => setTour({ ...tour, index })}
          onShare={() => setSharing(story)}
          onClose={endTour}
        />
      )}
      {sharing && (
        <ShareDialog
          title="Compartilhar"
          alt={`${sharing.title}. ${sharing.text}`}
          waiting="Fotografando a Terra…"
          make={async () => storyImage(await mapRef.current!.picture(padding("half")), sharing)}
          onClose={() => setSharing(undefined)}
        />
      )}
    </main>
  );
}
