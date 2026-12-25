import { useQuery } from "@tanstack/react-query";
import { ShareDialog } from "../ShareDialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchCameras, fetchLightning, fetchPasses, fetchRadios, fetchShapes, fetchSky, fetchTopCameras, fetchWorld, roundCoordinate } from "../lib/api";
import { bestFirst, Camera, CameraFilter, CAMERA_FILTERS, CAMERAS, join, matches, STATION_CAMERA, surprise, WINDY_GROUPS } from "../lib/cameras";
import { defaultCity } from "../lib/cities";
import { Bolt, Lightning, merge } from "../lib/lightning";
import { hasPlace } from "../lib/nearby";
import { fetchRadar } from "../lib/radar";
import { fetchSatellite } from "../lib/satellite";
import { radio, useRadio } from "../lib/radioPlayer";
import { closest, RadioStation, surpriseRadio } from "../lib/radios";
import { areaKm2, coverSentence, DisasterShape, moveOutline, sizeSentence } from "../lib/shapes";
import { Place } from "../lib/sphere";
import { asPoint, find, loadChannels, surpriseChannel, TV_FILTERS, TvChannel, TvFilter } from "../lib/tv";
import { storiesOf, Story } from "../lib/today";
import { readStored, writeStored } from "../lib/storage";
import { City, Forecast, WorldEventKind, WorldSnapshot } from "../lib/types";
import { useSlot } from "../lib/useSlot";
import { makesWaves, wavesNow } from "../lib/waves";
import { ago, EventFilter, isInPeriod, KINDS, Period, sortEvents, stamp, subtitle } from "../lib/worldEvents";
import { CameraDetail, CameraList, WindyCredit } from "./Cameras";
import { EventBadge } from "./EventBadge";
import { EventDetail } from "./EventDetail";
import { FilmBar, FilmKind } from "./FilmBar";
import { LightningPanel } from "./LightningPanel";
import { NearbyCameras } from "./NearbyCameras";
import { HALF_FRACTION, isWide, PANEL_WIDTH, PEEK_HEIGHT, SheetState } from "./panel";
import { QuakeWaves } from "./QuakeWaves";
import { LocalRadio, RadioBar, RadioList } from "./Radios";
import { Sheet } from "./Sheet";
import { StationDetail } from "./StationDetail";
import { Stories } from "./Stories";
import { storyImage } from "./storyImage";
import { TvDetail, TvList } from "./Tv";
import { ShapeDetail, ShapeList } from "./WhatIf";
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

  // "E se fosse aqui?": um desastre real em cima da cidade da pessoa.
  const [whatIf, setWhatIf] = useState(false);
  const [placed, setPlaced] = useState<{ shape: DisasterShape; at: Place }>();
  const { data: shapes, isError: shapesFailed } = useQuery({
    queryKey: ["shapes"],
    queryFn: ({ signal }) => fetchShapes(signal),
    staleTime: 60 * MINUTE,
    enabled: whatIf && !hidden
  });

  const [tour, setTour] = useState<{ stories: Story[]; index: number }>();
  const [sharing, setSharing] = useState<Pick<Story, "kicker" | "title" | "text" | "color">>();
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

  const { data: topCameras } = useQuery({
    queryKey: ["topCameras", cameraFilter],
    queryFn: ({ signal }) => fetchTopCameras(cameraFilter!, signal),
    staleTime: 10 * MINUTE,
    // O sol anda: o que valia há dez minutos já mudou.
    refetchInterval: cameraFilter === "sun" ? 10 * MINUTE : false,
    enabled: cameraFilter !== undefined && WINDY_GROUPS.includes(cameraFilter) && !hidden
  });
  const cameras = useMemo(() => {
    if (!cameraFilter) return undefined;
    const chosen = CAMERAS.filter((camera) => matches(camera, cameraFilter, now));
    const near = tiles === "" ? [] : (windy ?? []).filter((camera) => matches(camera, cameraFilter, now));
    const top = (topCameras ?? []).filter((camera) => cameraFilter !== "sun" || matches(camera, "sun", now));
    return join(chosen, [...top, ...near]);
  }, [cameraFilter, tiles, windy, topCameras, now]);
  const [openCamera, setOpenCamera] = useState<Camera>();
  // Uma câmera aberta de dentro de um evento vale enquanto ele estiver escolhido.
  const [besideEvent, setBesideEvent] = useState<{ camera: Camera; eventId: string }>();
  const beside = !cameras && besideEvent?.eventId === selectedId ? besideEvent?.camera : undefined;
  const camera = cameras ? openCamera : beside;

  const [radiosOn, setRadiosOn] = useState(false);
  const { station: tuned } = useRadio();
  const { data: radios, isError: radiosFailed } = useQuery({
    queryKey: ["radios"],
    queryFn: ({ signal }) => fetchRadios(signal),
    staleTime: 12 * 60 * MINUTE,
    enabled: (radiosOn || camera !== undefined) && !hidden
  });
  const radiosRef = useRef(radios);
  useEffect(() => {
    radiosRef.current = radios;
  }, [radios]);
  const tune = useCallback((station: RadioStation) => radio.play(station, closest(radiosRef.current ?? [], station, 4)), []);

  const [tvOn, setTvOn] = useState(false);
  const [channel, setChannel] = useState<TvChannel>();
  const [tvFilter, setTvFilter] = useState<TvFilter>("all");
  const [tvSearch, setTvSearch] = useState("");
  const { data: allChannels, isError: tvFailed } = useQuery({ queryKey: ["tv"], queryFn: loadChannels, staleTime: Infinity, enabled: tvOn });
  const channels = useMemo(() => allChannels && find(allChannels, tvFilter, tvSearch), [allChannels, tvFilter, tvSearch]);
  const tvPoints = useMemo(() => channels?.map(asPoint) ?? [], [channels]);
  const channelsRef = useRef(allChannels);
  useEffect(() => {
    channelsRef.current = allChannels;
  }, [allChannels]);
  const [lightningOn, setLightningOn] = useState(false);
  const { data: lightning, isError: lightningFailed } = useQuery<Lightning>({
    queryKey: ["lightning"],
    queryFn: async ({ signal, client }) => {
      const old = client.getQueryData<Lightning>(["lightning"]);
      return merge(old, await fetchLightning(old?.last ?? 0, signal), Date.now());
    },
    // Vários milhares de pontos: comparar um a um com os antigos custaria mais que trocar.
    structuralSharing: false,
    refetchInterval: 10_000,
    enabled: lightningOn && !hidden
  });
  const paintBolts = useCallback((bolts: Bolt[], at: number) => mapRef.current?.setBolts(bolts, at), []);
  const strikeBolts = useCallback((bolts: Bolt[]) => mapRef.current?.strike(bolts) ?? 0, []);
  useEffect(() => {
    if (!lightningOn) mapRef.current?.setBolts();
  }, [lightningOn]);

  const camerasRef = useRef(cameras);
  useEffect(() => {
    camerasRef.current = cameras;
  }, [cameras]);
  const pick = useCallback((id: string) => {
    const station = radiosRef.current?.find((option) => option.id === id);
    if (station) {
      tune(station);
      bodyRef.current?.scrollTo(0, 0);
      return;
    }
    const chosenChannel = channelsRef.current?.find((option) => option.id === id);
    if (chosenChannel) {
      radio.stop();
      setChannel(chosenChannel);
      setSheet("half");
      bodyRef.current?.scrollTo(0, 0);
      return;
    }
    setTour(undefined);
    setBesideEvent(undefined);
    const chosen = camerasRef.current?.find((camera) => camera.id === id);
    // O vídeo da Estação Espacial fica na ficha dela, junto com a posição ao vivo.
    setOpenCamera(chosen?.id === STATION_CAMERA ? undefined : chosen);
    setSelectedId(chosen?.id === STATION_CAMERA ? STATION_ID : chosen ? undefined : id);
    setSheet("half");
    bodyRef.current?.scrollTo(0, 0);
  }, [tune]);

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
        onMove: setTiles,
        onDrop: (at) => setPlaced((current) => current && { ...current, at })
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

  // Com a mancha ou os raios no mapa, os eventos só atrapalhariam.
  const clearMap = whatIf || lightningOn;
  useEffect(() => mapRef.current?.setEvents(clearMap ? [] : shown, clearMap ? undefined : selected), [shown, selected, clearMap]);
  useEffect(() => mapRef.current?.setShape(placed?.shape, placed?.at), [placed]);
  useEffect(() => {
    const map = mapRef.current;
    if (tvOn) map?.setCameras(tvPoints, channel && asPoint(channel));
    else map?.setCameras(cameras?.filter(({ id }) => id !== STATION_CAMERA), camera);
  }, [cameras, camera, tvOn, tvPoints, channel]);
  // Onde o sol nasce agora pode estar do outro lado do globo: vira para a primeira câmera, uma vez só.
  const sunrise = cameraFilter === "sun" && topCameras ? cameras?.[0] : undefined;
  const turnedRef = useRef(false);
  useEffect(() => {
    if (cameraFilter !== "sun") turnedRef.current = false;
    else if (sunrise && !turnedRef.current) {
      turnedRef.current = true;
      mapRef.current?.turnTo(sunrise, padding("half"));
    }
  }, [cameraFilter, sunrise]);
  useEffect(() => mapRef.current?.setRadios(radiosOn ? (radios ?? []) : undefined, tuned?.id), [radiosOn, radios, tuned]);
  // Na tela Clima não há botão para parar a rádio.
  useEffect(() => {
    if (hidden) radio.stop();
  }, [hidden]);
  useEffect(() => {
    if (camera) mapRef.current?.flyToCamera(camera, padding("half"));
  }, [camera]);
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
    if (!target) return;
    // Com as ondas ainda viajando, o que interessa é o globo inteiro.
    if (wavesNow([target], Date.now())) {
      const minutes = (Date.now() - Date.parse(target.time)) / MINUTE;
      return mapRef.current?.followWave(target, minutes, readStored<City>("city") ?? defaultCity(), padding("half"), false);
    }
    mapRef.current?.flyTo(target, padding("half"));
  }, [selectedId]);

  const showFrame = useCallback((index: number) => mapRef.current?.showFrame(index), []);
  const showWaves = useCallback((minutes: number | undefined, replaying: boolean) => {
    const map = mapRef.current;
    const quake = eventsRef.current.find((event) => event.id === selectedId);
    if (!quake || minutes === undefined) return map?.setWaves();
    const home = readStored<City>("city") ?? defaultCity();
    map?.setWaves({ quake, minutes, city: home });
    if (replaying) map?.followWave(quake, minutes, home, padding("half"), true);
  }, [selectedId]);
  const leaveWhatIf = () => {
    setWhatIf(false);
    setPlaced(undefined);
  };
  const visitChannel = (next: TvChannel) => {
    pick(next.id);
    mapRef.current?.flyToPlace(next.longitude, next.latitude, padding("half"), 3.4);
  };
  const surpriseTv = () => {
    const next = surpriseChannel(channels ?? [], channel?.id);
    if (next) visitChannel(next);
  };
  /** Câmeras, rádios, TV, raios e "E se fosse aqui?" nunca ficam ligados juntos. */
  const leaveModes = () => {
    setCameraFilter(undefined);
    leaveWhatIf();
    setRadiosOn(false);
    setLightningOn(false);
    setTvOn(false);
    setChannel(undefined);
    setTvFilter("all");
    setTvSearch("");
  };
  const toggleTv = () => {
    leaveModes();
    setTvOn(!tvOn);
    setFilmKind(undefined);
    setSelectedId(undefined);
    setSheet(tvOn ? "peek" : "half");
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.home(padding(tvOn ? "peek" : "half"));
  };
  const toggleLightning = () => {
    leaveModes();
    setLightningOn(!lightningOn);
    setSelectedId(undefined);
    setSheet(lightningOn ? "peek" : "half");
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.home(padding(lightningOn ? "peek" : "half"));
  };
  const toggleRadios = () => {
    leaveModes();
    setRadiosOn(!radiosOn);
    setFilmKind(undefined);
    setSelectedId(undefined);
    setSheet(radiosOn ? "peek" : "half");
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.home(padding(radiosOn ? "peek" : "half"));
  };
  const visitRadio = (station: RadioStation) => {
    tune(station);
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.flyToPlace(station.longitude, station.latitude, padding("half"), 3.4);
  };
  const surpriseRadioNow = () => {
    const next = surpriseRadio(radios ?? [], tuned?.id);
    if (next) visitRadio(next);
  };
  const toggleFilm = (kind: FilmKind) => {
    setFilmKind(filmKind === kind ? undefined : kind);
    if (filmKind === kind) return;
    // A chuva e as nuvens combinam com os raios: esses continuam.
    if (!lightningOn) leaveModes();
    setSelectedId(undefined);
    setSheet("peek");
    // As nuvens ficam bonitas de longe; a chuva interessa em volta da cidade.
    if (kind === "satellite") return mapRef.current?.home(padding("peek"));
    const { longitude, latitude } = readStored<City>("city") ?? defaultCity();
    mapRef.current?.flyToPlace(longitude, latitude, padding("peek"));
  };

  const chooseCameras = (next?: CameraFilter) => {
    leaveModes();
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
    // Com o sol, o sorteio inclui as de foto: nossas câmeras de vídeo podem não ter nenhuma nessa hora.
    const options = cameraFilter === "sun" ? cameras! : CAMERAS.filter((option) => matches(option, cameraFilter ?? "all", now));
    const next = surprise(options, now, selectedId === STATION_ID ? STATION_CAMERA : camera?.id);
    if (next) pick(next.id);
  };

  const city = readStored<City>("city") ?? defaultCity();
  const toggleWhatIf = () => {
    leaveModes();
    setWhatIf(!whatIf);
    setSelectedId(undefined);
    setFilmKind(undefined);
    setSheet(whatIf ? "peek" : "half");
    bodyRef.current?.scrollTo(0, 0);
    if (whatIf) mapRef.current?.home(padding("peek"));
    else mapRef.current?.flyToPlace(city.longitude, city.latitude, padding("half"), 5);
  };
  const placeShape = (shape: DisasterShape) => {
    const at = { longitude: city.longitude, latitude: city.latitude };
    setPlaced({ shape, at });
    setSheet("half");
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.flyToShape(shape, at, padding("half"));
  };
  const shareShape = ({ shape, at }: { shape: DisasterShape; at: Place }) =>
    setSharing({
      kicker: "E se fosse aqui?",
      title: `${shape.title}${shape.place ? `, ${shape.place}` : ""}`,
      text: `${coverSentence(moveOutline(shape.outline, at), city)} ${sizeSentence(areaKm2(shape.outline))} Comparação de tamanho, não é previsão.`,
      color: KINDS[shape.kind].color
    });
  const rippling = useMemo(() => wavesNow(events, now), [events, now]);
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
    leaveModes();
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
    setChannel(undefined);
    setOpenCamera(undefined);
    setSheet("peek");
    mapRef.current?.home(padding("peek"));
  };

  // Em um aviso, o que fazer vem antes das câmeras.
  const warning = selected?.kind === "alert" || selected?.kind === "tsunami";
  const nearbyCameras = selectedId && selected && hasPlace(selected) && (
    <NearbyCameras
      key={`cameras-${selected.id}`}
      event={selected}
      onPick={(chosen) => {
        setBesideEvent({ camera: chosen, eventId: selected.id });
        bodyRef.current?.scrollTo(0, 0);
      }}
    />
  );

  const plain = !cameraFilter && !whatIf && !radiosOn && !lightningOn && !tvOn;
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
          {rippling && plain && (
            <button type="button" className="wave-chip" onClick={() => pick(rippling.id)}>
              Terremoto atravessando a Terra agora
            </button>
          )}
          {events.length > 0 && plain && (
            <button type="button" className="today-chip" onClick={startTour}>
              A Terra hoje
            </button>
          )}
          {(plain || cameraFilter) && (
            <button type="button" className="film-chip" aria-pressed={cameraFilter !== undefined} onClick={() => chooseCameras(cameraFilter ? undefined : "all")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 17H4.5A1.5 1.5 0 0 1 3 15.5zM14.5 11l6-3v8l-6-3z" />
              </svg>
              Câmeras ao vivo
            </button>
          )}
          {cameraFilter &&
            CAMERA_FILTERS.map(([option, label]) => (
              <button key={option} type="button" aria-pressed={cameraFilter === option} onClick={() => chooseCameras(option)}>
                {label}
              </button>
            ))}
          {(plain || radiosOn) && (
            <button type="button" className="film-chip" aria-pressed={radiosOn} onClick={toggleRadios}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 10h16v10H4zM7 10L17 4M8 15h.1M13 14h4M13 17h4" />
              </svg>
              Rádios
            </button>
          )}
          {(plain || tvOn) && (
            <button type="button" className="film-chip" aria-pressed={tvOn} onClick={toggleTv}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 8h16v10H4zM8.5 3.5L12 8l3.5-4.5M8 21h8" />
              </svg>
              TV
            </button>
          )}
          {tvOn &&
            TV_FILTERS.map(([option, label]) => (
              <button
                key={option}
                type="button"
                aria-pressed={tvFilter === option}
                onClick={() => {
                  setTvFilter(option);
                  setChannel(undefined);
                  setSheet("half");
                  bodyRef.current?.scrollTo(0, 0);
                }}
              >
                {label}
              </button>
            ))}
          {(plain || lightningOn) && (
            <button type="button" className="film-chip" aria-pressed={lightningOn} onClick={toggleLightning}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M13 3L5 14h6l-1 7 8-11h-6z" />
              </svg>
              Raios
            </button>
          )}
          {(plain || whatIf) && (
              <button type="button" className="film-chip" aria-pressed={whatIf} onClick={toggleWhatIf}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21s-6-5.5-6-10.5a6 6 0 0 1 12 0C18 15.5 12 21 12 21zM12 8v3M12 13.5v.1" />
                </svg>
                E se fosse aqui?
              </button>
          )}
          {(plain || whatIf || lightningOn) && (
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
              {plain && FILTERS.filter((option) => option === "all" || option === filter || current.some((event) => event.kind === option)).map((option) => (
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
        <RadioBar />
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
          whatIf ? (
            <div className="sheet-header">
              <h1>E se fosse aqui?</h1>
            </div>
          ) : tvOn ? (
            <div className="sheet-header">
              <h1>{channels ? `${channels.length} ${channels.length === 1 ? "canal" : "canais"}` : "TV do mundo"}</h1>
              <button type="button" className="pill" onClick={surpriseTv} disabled={!channels?.length}>
                Me surpreenda
              </button>
            </div>
          ) : lightningOn ? (
            <div className="sheet-header">
              <h1>Raios agora</h1>
            </div>
          ) : radiosOn ? (
            <div className="sheet-header">
              <h1>Rádios do mundo</h1>
              <button type="button" className="pill" onClick={surpriseRadioNow} disabled={!radios}>
                Me surpreenda
              </button>
            </div>
          ) : cameras ? (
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
          {whatIf ? (
            placed ? (
              <ShapeDetail shape={placed.shape} at={placed.at} city={city} onBack={() => setPlaced(undefined)} onShare={() => shareShape(placed)} />
            ) : (
              <ShapeList shapes={shapes} failed={shapesFailed} city={city} onPick={placeShape} />
            )
          ) : tvOn ? (
            channel && !hidden ? (
              <TvDetail channel={channel} onBack={() => setChannel(undefined)} />
            ) : (
              <TvList key={tvFilter} channels={channels} failed={tvFailed} search={tvSearch} onSearch={setTvSearch} onPick={visitChannel} />
            )
          ) : lightningOn ? (
            <LightningPanel
              data={lightning}
              failed={lightningFailed}
              city={city}
              onPaint={paintBolts}
              onStrike={strikeBolts}
              onVisit={(place, zoom) => mapRef.current?.flyToPlace(place.longitude, place.latitude, padding("half"), zoom)}
            />
          ) : radiosOn ? (
            <RadioList stations={radios} failed={radiosFailed} city={city} onPick={visitRadio} />
          ) : selectedId === STATION_ID ? (
            <StationDetail points={sky?.station ?? []} backLabel={cameras && "Todas as câmeras"} onBack={() => setSelectedId(undefined)} />
          ) : camera ? (
            <CameraDetail
              camera={camera}
              now={now}
              backLabel={beside && "Voltar ao evento"}
              onBack={() => {
                setOpenCamera(undefined);
                setBesideEvent(undefined);
                if (beside && selected) mapRef.current?.flyTo(selected, padding("half"));
              }}
            >
              <LocalRadio stations={radios} place={camera} onPick={tune} />
            </CameraDetail>
          ) : cameras ? (
            <CameraList cameras={bestFirst(cameras, now)} now={now} onPick={pick} />
          ) : selected ? (
            <EventDetail event={selected} all={events} now={now} onBack={() => setSelectedId(undefined)} after={warning && nearbyCameras}>
              {selectedId && makesWaves(selected) && (
                <QuakeWaves key={selected.id} quake={selected} city={city} onMinute={showWaves} />
              )}
              {!warning && nearbyCameras}
            </EventDetail>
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
          {whatIf || radiosOn || tvOn || lightningOn || beside ? null : cameras ? (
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
