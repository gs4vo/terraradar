import { useQuery } from "@tanstack/react-query";
import { ShareDialog } from "../ShareDialog";
import { forecastQuery } from "../weather/forecastQuery";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cityAt, fetchBeaches, fetchCameras, fetchHistory, fetchLightning, fetchOrbits, fetchPasses, fetchRadios, fetchRainReports, fetchShapes, fetchSpace, fetchSky, fetchTopCameras, fetchWind, fetchWorld, roundCoordinate } from "../lib/api";
import { Camera, CameraFilter, CAMERA_FILTERS, CAMERAS, join, matches, STATION_CAMERA, STATION_CAMERAS, surprise, WINDY_GROUPS } from "../lib/cameras";
import { defaultCity } from "../lib/cities";
import { Bolt, Lightning, merge } from "../lib/lightning";
import { highlights } from "../lib/grouping";
import { eventsAt } from "../lib/history";
import { hasPlace } from "../lib/nearby";
import { newYearNear } from "../lib/newYear";
import { mapPoint } from "../lib/planet";
import { fetchRadar } from "../lib/radar";
import { fetchSatellite, SEA_FILM } from "../lib/satellite";
import { radio, useRadio } from "../lib/radioPlayer";
import { closest, RadioStation, surpriseRadio } from "../lib/radios";
import { areaKm2, coverSentence, DisasterShape, moveOutline, shapeOf, sizeSentence } from "../lib/shapes";
import { Place } from "../lib/sphere";
import { asPoint, channelsFrom, find, loadChannels, surpriseChannel, TV_FILTERS, TvChannel, TvFilter } from "../lib/tv";
import { storiesOf, Story } from "../lib/today";
import { readStored, writeStored } from "../lib/storage";
import { City, Forecast, WorldEvent, WorldEventKind, WorldSnapshot } from "../lib/types";
import { useSlot } from "../lib/useSlot";
import { makesWaves, wavesNow } from "../lib/waves";
import { ago, eventColor, EventFilter, isInPeriod, KINDS, Period, sortEvents, stamp, subtitle } from "../lib/worldEvents";
import { CameraDetail, CameraPanel, WindyCredit } from "./Cameras";
import { BackChip, Chip } from "./Chips";
import { EventBadge } from "./EventBadge";
import { EventDetail } from "./EventDetail";
import { HistoryBar } from "./HistoryBar";
import { Highlights } from "./Highlights";
import { LightningPanel } from "./LightningPanel";
import { Ground } from "./live/Ground";
import { LIVE_TITLES, LiveKind } from "./live/live";
import { Ocean } from "./live/Ocean";
import { Party } from "./live/Party";
import { People } from "./live/People";
import { Space } from "./live/Space";
import { NearbyCameras } from "./NearbyCameras";
import { briefHeight, halfHeight, isWide, PANEL_WIDTH, PEEK_HEIGHT, SheetState } from "./panel";
import { PlacePanel } from "./PlacePanel";
import { QuakeWaves } from "./QuakeWaves";
import { LocalRadio, RadioBar, RadioPanel } from "./Radios";
import { Sheet } from "./Sheet";
import { CloudsPanel } from "./sky/Clouds";
import { RainPanel } from "./sky/Rain";
import { SeaPanel } from "./sky/Sea";
import { WindPanel } from "./sky/Wind";
import { StationDetail } from "./StationDetail";
import { Stories } from "./Stories";
import { storyImage } from "./storyImage";
import { TvDetail, TvPanel } from "./Tv";
import { ShapeDetail, ShapeList } from "./WhatIf";
import { LayerId, Padding, Projection, STATION_ID, TappedPlace, WorldMap } from "./WorldMap";

const MINUTE = 60_000;
const WEATHER = [
  ["radar", "rain", "Chuva"],
  ["wind", "wind", "Vento"],
  ["satellite", "satellite", "Nuvens"],
  ["lightning", "lightning", "Raios"],
  ["sea", "sea", "Mar"]
] as const;
const LIVE = [
  ["space", "space", "Espaço"],
  ["ocean", "ocean", "Oceano"],
  ["ground", "ground", "Tremores"],
  ["people", "people", "Pessoas"]
] as const;
const PANELS = { ocean: Ocean, ground: Ground, space: Space, people: People };
/** O que o botão Tempo mostra no mapa, uma coisa de cada vez. */
type Weather = (typeof WEATHER)[number][0];
/** A luz que cada camada pede da Terra. */
const TONES = { radar: "rain", wind: "plain", satellite: "clouds", lightning: "lights", sea: "sea" } as const;
/** A cor que ilumina o alto do painel. */
const COLORS = {
  radar: "#3d9bff", wind: "#7fa8d8", satellite: "#9aa9c9", lightning: "#ffb52e", sea: "#1fb5b0",
  cameras: "#24c9a0", radio: "#e0489f", tv: "#5a8cff",
  ocean: "#2a9fd6", ground: "#8fae6b", space: "#8b63ea", people: "#ffa23d", party: "#f0b429"
};
/** Quanto o globo cresce ao virar para um item de uma faixa. */
const CLOSER = 1.35;
/** O aviso de um foguete abre o app direto nele. */
const linkedLaunch = () => new URLSearchParams(location.search).get("foguete") ?? undefined;
/** O que se move no globo e abre uma ficha em Espaço. As câmeras da estação levam até ela. */
const craftOf = (id?: string) => (STATION_CAMERAS.some((camera) => camera.id === id) ? STATION_ID : id === STATION_ID || id === "tiangong" || id === "hubble" ? id : undefined);
const minuteOfDay = (time: number) => new Date(time).getHours() * 60 + new Date(time).getMinutes();
const clockText = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const PAST_LIST = 40;
const FILTERS = ["all", ...(Object.keys(KINDS) as WorldEventKind[])] as const;
const SOLAR_STORMS = ["", "fraca", "moderada", "forte", "severa", "extrema"];
const LAYER_LABELS: Array<[LayerId, string]> = [
  ["night", "Dia e noite"],
  ["cities", "Luzes das cidades"],
  ["aurora", "Aurora"],
  ["station", "Estação Espacial"],
  ["plates", "Placas tectônicas"],
  ["tracks", "Rota dos ciclones"]
];

const padding = (state: SheetState): Padding =>
  isWide()
    ? { left: PANEL_WIDTH, top: 60, bottom: 0, right: 0 }
    : { left: 0, right: 0, top: 70, bottom: state === "peek" ? PEEK_HEIGHT : state === "brief" ? briefHeight(innerHeight) : halfHeight(innerHeight) };

function storedWorld(): WorldSnapshot | undefined {
  const stored = readStored<WorldSnapshot>("world");
  return Array.isArray(stored?.events) ? stored : undefined;
}

export default function WorldView({ hidden }: { hidden: boolean }) {
  const now = useSlot(MINUTE);
  const city = readStored<City>("city") ?? defaultCity();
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

  /** Qual dos dois botões do topo está aberto. */
  const [menu, setMenu] = useState<"live" | "weather" | undefined>(() => (linkedLaunch() ? "live" : undefined));
  const [weather, setWeather] = useState<Weather>();
  const filmKind = weather === "radar" || weather === "satellite" ? weather : undefined;
  const windOn = weather === "wind";
  const lightningOn = weather === "lightning";
  const { data: film, isError: filmFailed } = useQuery({
    queryKey: ["film", filmKind],
    queryFn: ({ signal }) => (filmKind === "radar" ? fetchRadar(signal) : fetchSatellite(signal)),
    staleTime: 5 * MINUTE,
    refetchInterval: 5 * MINUTE,
    enabled: filmKind !== undefined && !hidden
  });

  const { data: wind, isError: windFailed } = useQuery({
    queryKey: ["wind"],
    queryFn: ({ signal }) => fetchWind(signal),
    staleTime: 30 * MINUTE,
    refetchInterval: 30 * MINUTE,
    enabled: windOn && !hidden
  });
  const { data: forecast, isError: forecastFailed } = useQuery({ ...forecastQuery(city), enabled: (weather === "radar" || windOn) && !hidden });
  const { data: beaches, isError: beachesFailed } = useQuery({
    queryKey: ["beaches"],
    queryFn: ({ signal }) => fetchBeaches(signal),
    staleTime: 60 * MINUTE,
    enabled: weather === "sea" && !hidden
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

  const [filter, setFilter] = useState<EventFilter>("all");
  const [period, setPeriod] = useState<Period>(7);
  const [selectedId, setSelectedId] = useState<string>();
  // Com 30 dias, o mapa volta no tempo.
  const replaying = period === 30;
  const [jump, setJump] = useState<number>();
  const { data: history, isError: historyFailed } = useQuery({
    queryKey: ["history"],
    queryFn: ({ signal }) => fetchHistory(signal),
    staleTime: 60 * MINUTE,
    enabled: replaying && !hidden
  });

  // Um lugar qualquer que a pessoa tocou no mapa.
  const [place, setPlace] = useState<TappedPlace>();
  const [touched, setTouched] = useState(() => readStored<boolean>("touched") ?? false);
  const { data: placeCity, isFetching: naming } = useQuery({
    queryKey: ["cityAt", place?.latitude, place?.longitude],
    queryFn: () => cityAt(place!.latitude, place!.longitude),
    staleTime: Infinity,
    retry: false,
    enabled: place !== undefined && !place.water && !hidden
  });

  // "E se fosse aqui?": um desastre real em cima da cidade da pessoa.
  const [whatIf, setWhatIf] = useState(false);
  /** O evento de onde a pessoa veio, para poder voltar. */
  const [whatIfFrom, setWhatIfFrom] = useState<string>();
  const shapeable = !replaying && data?.events.some(({ id, kind }) => id === selectedId && (kind === "storm" || kind === "flood" || kind === "fire"));
  const [placed, setPlaced] = useState<{ shape: DisasterShape; at: Place }>();
  const { data: shapes, isError: shapesFailed } = useQuery({
    queryKey: ["shapes"],
    queryFn: ({ signal }) => fetchShapes(signal),
    staleTime: 60 * MINUTE,
    enabled: (whatIf || shapeable) && !hidden
  });

  const [tour, setTour] = useState<{ stories: Story[]; index: number }>();
  const [sharing, setSharing] = useState<Pick<Story, "kicker" | "title" | "text" | "color">>();
  const story = tour?.stories[tour.index];

  const [sheet, setSheet] = useState<SheetState>(() => (linkedLaunch() ? "half" : "peek"));
  const sheetRef = useRef(sheet);
  useEffect(() => {
    sheetRef.current = sheet;
  }, [sheet]);
  /** Perto de algum lugar: aparece o botão de voltar ao globo inteiro. */
  const [away, setAway] = useState(false);
  /** Minuto do dia escolhido para ver onde o sol estaria. Sem ele, vale agora. */
  const [clock, setClock] = useState<number>();
  const [projection, setProjection] = useState<Projection>("globe");
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({ night: true, cities: true, aurora: true, station: true, plates: false, tracks: true });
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
  const pastEvents = useMemo(() => (replaying ? sortEvents(history?.events ?? []) : []), [replaying, history]);
  const known = useMemo(() => (replaying ? [...pastEvents, ...events] : events), [replaying, pastEvents, events]);
  const selected = told ?? (selectedId ? known.find((event) => event.id === selectedId) : undefined);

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
  // Uma câmera aberta de dentro de um evento ou de um lugar vale enquanto ele estiver escolhido.
  const anchor = selectedId ?? (place && `${place.latitude},${place.longitude}`);
  const [besideEvent, setBesideEvent] = useState<{ camera: Camera; eventId: string }>();
  const beside = !cameras && besideEvent && besideEvent.eventId === anchor ? besideEvent.camera : undefined;
  const camera = cameras ? openCamera : beside;

  /** Os modos com painel próprio: espaço, boias, sismógrafos, pessoas e a virada do ano. */
  const [live, setLive] = useState<LiveKind | undefined>(() => (linkedLaunch() ? "space" : undefined));
  const [livePoints, setLivePoints] = useState<Camera[]>([]);
  const [livePick, setLivePick] = useState(linkedLaunch);
  useEffect(() => {
    // Ao recarregar a página depois, o foguete já não interessa.
    if (linkedLaunch()) window.history.replaceState(window.history.state, "", location.pathname);
  }, []);
  /** O lugar de um ponto aberto antes de o mapa ficar pronto. */
  const waitingRef = useRef<Place>(undefined);
  const mapReadyRef = useRef(false);
  const livePointsRef = useRef(livePoints);
  const showPoints = useCallback((points: Camera[]) => {
    livePointsRef.current = points;
    setLivePoints(points);
  }, []);
  const pickLive = useCallback((id?: string, at?: Place) => {
    setLivePick(id);
    bodyRef.current?.scrollTo(0, 0);
    if (!id) return;
    setSheet("half");
    const craft = craftOf(id);
    if (craft) return mapRef.current?.flyToStation(padding("half"), craft);
    const point = at ?? livePointsRef.current.find((option) => option.id === id);
    if (!mapReadyRef.current) waitingRef.current = point;
    if (point) mapRef.current?.flyToPlace(point.longitude, point.latitude, padding("half"), 3);
  }, []);
  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);
  const newYear = newYearNear(now);
  const { data: orbits } = useQuery({
    queryKey: ["orbits"],
    queryFn: ({ signal }) => fetchOrbits(signal),
    staleTime: 60 * MINUTE,
    refetchInterval: 60 * MINUTE,
    enabled: live === "space" && !hidden
  });
  useEffect(() => mapRef.current?.setCrafts(live === "space" ? (orbits ?? {}) : undefined, livePick), [live, orbits, livePick, mapStatus]);

  const { data: rainReports } = useQuery({
    queryKey: ["rainReports"],
    queryFn: ({ signal }) => fetchRainReports(signal),
    refetchInterval: MINUTE,
    enabled: weather === "radar" && !hidden
  });
  useEffect(() => {
    mapRef.current?.setExtras(weather === "radar" ? (rainReports ?? []).map((report, i) => mapPoint(report, `rain-${i}`, report.raining ? "Chove aqui" : "Sem chuva", report.raining ? "wet" : "dry")) : []);
  }, [weather, rainReports]);

  const [radiosOn, setRadiosOn] = useState(false);
  const { station: tuned } = useRadio();
  const { data: radios, isError: radiosFailed } = useQuery({
    queryKey: ["radios"],
    queryFn: ({ signal }) => fetchRadios(signal),
    staleTime: 12 * 60 * MINUTE,
    enabled: (radiosOn || camera !== undefined || place !== undefined) && !hidden
  });
  const radiosRef = useRef(radios);
  useEffect(() => {
    radiosRef.current = radios;
  }, [radios]);
  const tune = useCallback((station: RadioStation) => radio.play(station, closest(radiosRef.current ?? [], station, 4)), []);

  const [tvOn, setTvOn] = useState(false);
  const [channel, setChannel] = useState<TvChannel>();
  const [watching, setWatching] = useState(false);
  const [tvFilter, setTvFilter] = useState<TvFilter>("all");
  const [tvSearch, setTvSearch] = useState("");
  const { data: allChannels, isError: tvFailed } = useQuery({ queryKey: ["tv"], queryFn: loadChannels, staleTime: Infinity, enabled: tvOn || place !== undefined });
  const channels = useMemo(() => allChannels && find(allChannels, tvFilter, tvSearch), [allChannels, tvFilter, tvSearch]);
  // A TV já liga mostrando um canal; assistir é com a pessoa.
  const onScreen = tvOn ? (channel ?? channels?.[0]) : undefined;
  const tvPoints = useMemo(() => channels?.map(asPoint) ?? [], [channels]);
  const placeChannels = useMemo(() => (place && placeCity ? channelsFrom(allChannels, placeCity.countryCode, place) : []), [allChannels, place, placeCity]);
  const beachesRef = useRef(beaches);
  useEffect(() => {
    beachesRef.current = beaches;
  }, [beaches]);
  /** Vira o globo para um item de uma faixa, sem mudar o painel. */
  const turnTo = useCallback((place: Place, closer = CLOSER) => mapRef.current?.turnTo(place, padding(sheetRef.current), closer), []);
  const visitSpot = useCallback((place: Place) => mapRef.current?.turnTo(place, padding(sheetRef.current), 2.4), []);
  const channelsRef = useRef(allChannels);
  useEffect(() => {
    channelsRef.current = allChannels;
  }, [allChannels]);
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
    // As respostas de quem contou se chove só informam: não abrem nada.
    if (id.startsWith("rain-")) return;
    const beach = beachesRef.current?.find(({ name }) => id === `beach-${name}`);
    if (beach) return visitSpot(beach);
    if (liveRef.current) {
      // Fora de Espaço, a estação só passa por cima.
      if (id !== STATION_ID || liveRef.current === "space") pickLive(id);
      return;
    }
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
      setWatching(true);
      setSheet("half");
      bodyRef.current?.scrollTo(0, 0);
      return;
    }
    setTour(undefined);
    setBesideEvent(undefined);
    setChannel(undefined);
    const chosen = camerasRef.current?.find((camera) => camera.id === id);
    // O vídeo da Estação Espacial fica na ficha dela, junto com a posição ao vivo.
    setOpenCamera(chosen?.id === STATION_CAMERA ? undefined : chosen);
    setSelectedId(chosen?.id === STATION_CAMERA ? STATION_ID : chosen ? undefined : id);
    setSheet("half");
    bodyRef.current?.scrollTo(0, 0);
  }, [tune, pickLive, visitSpot]);

  // Nos modos com pontos próprios, tocar fora deles não abre nada.
  const canPlaceRef = useRef(true);
  useEffect(() => {
    canPlaceRef.current = !cameraFilter && !radiosOn && !tvOn && !whatIf && !lightningOn && !tour && !replaying && !live;
  }, [cameraFilter, radiosOn, tvOn, whatIf, lightningOn, tour, replaying, live]);
  const visitPlace = useCallback((next: TappedPlace) => {
    if (!canPlaceRef.current) return;
    setSelectedId(undefined);
    setChannel(undefined);
    setBesideEvent(undefined);
    // Cerca de 1 km: o mesmo ponto vale para todas as consultas, e nenhuma precisa de mais que isso.
    setPlace({ latitude: roundCoordinate(next.latitude), longitude: roundCoordinate(next.longitude), water: next.water });
    setTouched(true);
    writeStored("touched", true);
    setSheet("brief");
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.flyToTapped(next, padding("brief"));
  }, []);

  useEffect(() => {
    let map: WorldMap;
    try {
      map = new WorldMap(containerRef.current!, "globe", {
        onReady: () => {
          setMapStatus("ready");
          mapReadyRef.current = true;
          const waiting = waitingRef.current;
          if (waiting) map.flyToPlace(waiting.longitude, waiting.latitude, padding("half"), 3);
          else map.home(padding(sheetRef.current));
        },
        onPick: pick,
        onTap: () => setLayersOpen(false),
        onMove: (next, far) => {
          setTiles(next);
          setAway(far);
        },
        onDrop: (at) => setPlaced((current) => current && { ...current, at }),
        onPlace: visitPlace
      });
    } catch {
      // Sem WebGL não há mapa, mas a lista continua útil.
      queueMicrotask(() => setMapStatus("failed"));
      return;
    }
    mapRef.current = map;
    return () => {
      mapRef.current = null;
      mapReadyRef.current = false;
      map.destroy();
    };
  }, [pick, visitPlace]);

  // Com a mancha ou os raios no mapa, os eventos só atrapalhariam.
  const clearMap = whatIf || lightningOn;
  // O tempo explica os ciclones: só eles continuam no mapa.
  const onlyStorms = weather !== undefined;
  const onMap = useMemo(() => (clearMap ? [] : onlyStorms ? current.filter(({ kind }) => kind === "storm") : shown), [clearMap, onlyStorms, current, shown]);
  useEffect(() => {
    // Ao voltar no tempo, quem desenha é a barra do filme.
    if (!replaying) mapRef.current?.setEvents(onMap, clearMap ? undefined : selected);
  }, [onMap, selected, clearMap, replaying]);
  const showPast = useCallback((at: number) => mapRef.current?.setEvents(eventsAt(pastEvents, at), selected, at), [pastEvents, selected]);
  useEffect(() => mapRef.current?.setPlace(place), [place]);
  useEffect(() => {
    if (mapStatus === "ready") mapRef.current?.setWind(windOn ? wind : undefined);
  }, [windOn, wind, mapStatus]);
  useEffect(() => mapRef.current?.setTone(weather ? TONES[weather] : "plain"), [weather]);
  useEffect(() => mapRef.current?.setBeaches(weather === "sea" ? (beaches ?? []) : []), [weather, beaches]);
  // No mar, o ponto da cidade cobriria a temperatura da praia dela.
  const weatherOn = weather !== undefined && weather !== "sea";
  useEffect(() => mapRef.current?.setSpot(weatherOn ? { latitude: city.latitude, longitude: city.longitude } : undefined), [weatherOn, city.latitude, city.longitude]);
  useEffect(() => mapRef.current?.setShift(clock === undefined ? 0 : (clock - minuteOfDay(now)) * MINUTE), [clock, now]);
  useEffect(() => mapRef.current?.setShape(placed?.shape, placed?.at), [placed]);
  useEffect(() => {
    const map = mapRef.current;
    if (live) map?.setCameras(livePoints, livePoints.find(({ id }) => id === livePick));
    else if (tvOn) map?.setCameras(tvPoints, onScreen && asPoint(onScreen));
    else map?.setCameras(cameras?.filter(({ id }) => id !== STATION_CAMERA), camera);
  }, [cameras, camera, tvOn, tvPoints, onScreen, live, livePoints, livePick]);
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
  useEffect(() => mapRef.current?.setFilm(weather === "sea" ? SEA_FILM : filmKind && film), [weather, filmKind, film]);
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
    eventsRef.current = known;
  }, [known]);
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

  const preloadFilm = useCallback(async () => mapRef.current?.preloadFilm(), []);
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
    setWhatIfFrom(undefined);
    setPlaced(undefined);
  };
  const tuneTv = (next: TvChannel, watch = false) => {
    setChannel(next);
    if (watch) {
      radio.stop();
      setWatching(true);
      setSheet((current) => (current === "peek" ? "half" : current));
      bodyRef.current?.scrollTo(0, 0);
    }
    turnTo(next);
  };
  const surpriseTv = () => {
    const next = surpriseChannel(channels ?? [], onScreen?.id);
    if (next) tuneTv(next, true);
  };
  /** Câmeras, rádios, TV, tempo, volta no tempo e "E se fosse aqui?" nunca ficam ligados juntos. */
  const leaveModes = () => {
    setCameraFilter(undefined);
    setLive(undefined);
    setLivePick(undefined);
    showPoints([]);
    leaveWhatIf();
    setRadiosOn(false);
    setWeather(undefined);
    setPlace(undefined);
    if (replaying) setPeriod(7);
    setTvOn(false);
    setChannel(undefined);
    setWatching(false);
    setTvFilter("all");
    setTvSearch("");
  };
  const openLive = (kind: LiveKind) => {
    if (live === kind) return;
    leaveModes();
    setSelectedId(undefined);
    bodyRef.current?.scrollTo(0, 0);
    setLive(kind);
    setSheet("half");
    mapRef.current?.home(padding("half"));
  };
  /** De um lugar da virada para a ficha dele, com câmera, rádio e TV. */
  const visitParty = useCallback(({ latitude, longitude }: Place) => {
    setLive(undefined);
    setLivePick(undefined);
    showPoints([]);
    canPlaceRef.current = true;
    visitPlace({ latitude, longitude, water: false });
  }, [showPoints, visitPlace]);
  const turnToParty = useCallback((place: Place) => mapRef.current?.turnTo(place, padding("half")), []);
  const openTv = () => {
    if (tvOn) return;
    leaveModes();
    setTvOn(true);
    setSelectedId(undefined);
    setSheet("half");
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.home(padding("half"));
  };
  const openRadios = () => {
    if (radiosOn) return;
    leaveModes();
    setRadiosOn(true);
    setSelectedId(undefined);
    setSheet("half");
    bodyRef.current?.scrollTo(0, 0);
    mapRef.current?.home(padding("half"));
  };
  const surpriseRadioNow = () => {
    const next = surpriseRadio(radios ?? [], tuned?.id);
    if (next) tune(next);
  };
  const chooseWeather = (kind: Weather) => {
    if (weather === kind) return;
    leaveModes();
    setSelectedId(undefined);
    bodyRef.current?.scrollTo(0, 0);
    setWeather(kind);
    setSheet("half");
    const map = mapRef.current;
    const space = padding("half");
    // A chuva, o vento e os raios interessam em volta da cidade; as nuvens e o mar são bonitos de longe.
    if (kind === "radar") map?.turnTo(city, space, 1.8);
    else if (kind === "wind") map?.turnTo(city, space, 1.15);
    else if (kind === "lightning") map?.turnTo(city, space, CLOSER);
    else if (kind === "satellite") map?.turnTo({ latitude: -10, longitude: -62 }, space, 1.12);
    else map?.turnTo({ latitude: -14, longitude: -40 }, space, 1.12);
  };
  /** A seta do topo volta para o começo. */
  const goBack = () => {
    leaveModes();
    setMenu(undefined);
    showWorld();
  };
  const choosePeriod = (option: Period) => {
    setSelectedId(undefined);
    setPlace(undefined);
    setJump(undefined);
    if (option === 30) {
      leaveModes();
      setMenu(undefined);
      setSheet("peek");
      mapRef.current?.home(padding("peek"));
    }
    setPeriod(option);
  };

  const chooseCameras = (next?: CameraFilter) => {
    leaveModes();
    setCameraFilter(next);
    setOpenCamera(undefined);
    setSelectedId(undefined);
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

  const startWhatIf = (shape?: DisasterShape) => {
    leaveModes();
    setMenu(undefined);
    setWhatIf(true);
    setWhatIfFrom(shape && selectedId);
    setSelectedId(undefined);
    setSheet("half");
    bodyRef.current?.scrollTo(0, 0);
    if (shape) placeShape(shape);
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
  const { data: space } = useQuery({ queryKey: ["space"], queryFn: ({ signal }) => fetchSpace(signal), staleTime: 60 * MINUTE, enabled: !hidden });
  const startTour = () => {
    const key = `${roundCoordinate(city.latitude)},${roundCoordinate(city.longitude)}`;
    const forecast = readStored<Array<[string, Forecast]>>("forecasts")?.find(([other]) => other === key)?.[1];
    setFilter("all");
    leaveModes();
    setMenu(undefined);
    setSelectedId(undefined);
    setLayersOpen(false);
    setTour({ stories: storiesOf({ events, city, now, sky, passes, forecast, asteroids: space?.asteroids }), index: 0 });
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

  // No celular o menu passa da largura da tela: o botão escolhido precisa ficar à vista.
  useEffect(() => {
    document.querySelector('.world-top .chips [aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [live, cameraFilter, radiosOn, tvOn, weather]);

  /** Só o globo volta ao tamanho inteiro; o que está aberto continua. */
  const seeAll = () => mapRef.current?.home(padding(sheet));
  const showWorld = () => {
    setSelectedId(undefined);
    setPlace(undefined);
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

  const eventShape = shapeable && selected && shapes ? shapeOf(selected, shapes) : undefined;
  const leavePlace = () => {
    setPlace(undefined);
    setSheet(weather ? "half" : "peek");
  };
  const LivePanel = PANELS[live && live !== "party" ? live : "ocean"];
  // O canal aberto a partir de um lugar, fora do modo TV.
  const placeChannel = !tvOn && place ? channel : undefined;
  const placeName = placeCity?.name ?? (place?.water ? "Em alto-mar" : naming ? "Um instante…" : "Longe de cidades");
  /** Nada escolhido por cima: o painel é o do modo. */
  const nothingOpen = !selectedId && !selected && !camera && !place;
  const listing = nothingOpen && !live && !whatIf && !tvOn && !radiosOn && !cameras && !weather && !replaying;
  const best = useMemo(() => highlights(current, now), [current, now]);
  const mode = live ?? weather ?? (cameras ? "cameras" : radiosOn ? "radio" : tvOn ? "tv" : undefined);
  const color = selected ? eventColor(selected) : place ? undefined : mode && COLORS[mode];
  const weatherLabel = WEATHER.find(([kind]) => kind === weather)?.[2];
  const pending = !data || (!data.updatedAt && events.length === 0);
  const failing = data ? Object.values(data.sources).some((source) => !source.ok) : false;

  const listHeader = (
    <div className="sheet-header">
      <h1>
        {replaying ? "Últimos 30 dias" : `${shown.length} ${shown.length === 1 ? "evento" : "eventos"}`}
        {!touched && !replaying && <small>Toque em qualquer lugar</small>}
      </h1>
      <div className="segmented" role="group" aria-label="Período">
        {([1, 7, 30] as const).map((option) => (
          <button key={option} type="button" aria-pressed={period === option} onClick={() => choosePeriod(option)}>
            {option === 1 ? "24h" : `${option}d`}
          </button>
        ))}
      </div>
    </div>
  );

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
        <div className="top-row">
        {(menu || whatIf || live) && <BackChip onClick={goBack} />}
        <div className="chips" role="group" aria-label="O que ver no mapa">
          {!menu && !whatIf && !live && (
            <>
              {rippling && !replaying && (
                <button type="button" className="wave-chip" onClick={() => pick(rippling.id)}>
                  Terremoto atravessando a Terra agora
                </button>
              )}
              <Chip icon="live" onClick={() => {
                setMenu("live");
                chooseCameras("all");
              }}>
                Ao vivo
              </Chip>
              <Chip icon="weather" onClick={() => {
                setMenu("weather");
                chooseWeather("radar");
              }}>
                Tempo
              </Chip>
              {newYear && (
                <button type="button" className="party-chip" onClick={() => openLive("party")}>
                  Virada {newYear}
                </button>
              )}
              {events.length > 0 && (
                <button type="button" className="today-chip" onClick={startTour}>
                  A Terra hoje
                </button>
              )}
            </>
          )}
          {menu === "live" && (
            <>
              <Chip icon="camera" pressed={cameraFilter !== undefined} onClick={() => !cameraFilter && chooseCameras("all")}>
                Câmeras
              </Chip>
              <Chip icon="radio" pressed={radiosOn} onClick={openRadios}>
                Rádios
              </Chip>
              <Chip icon="tv" pressed={tvOn} onClick={openTv}>
                TV
              </Chip>
              {LIVE.map(([kind, icon, label]) => (
                <Chip key={kind} icon={icon} pressed={live === kind} onClick={() => openLive(kind)}>
                  {label}
                </Chip>
              ))}
            </>
          )}
          {menu === "weather" &&
            WEATHER.map(([kind, icon, label]) => (
              <Chip key={kind} icon={icon} pressed={weather === kind} onClick={() => chooseWeather(kind)}>
                {label}
              </Chip>
            ))}
        </div>
        </div>
        {!radiosOn && <RadioBar />}
        {replaying && <HistoryBar history={history} failed={historyFailed} jump={jump} onAt={showPast} />}
      </div>

      <div className="map-tools">
        <button type="button" aria-label="Ajustes do globo" aria-expanded={layersOpen} onClick={() => setLayersOpen(!layersOpen)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="3" /><circle cx="8" cy="17" r="3" /></svg>
        </button>
        {away && (
          <button type="button" aria-label="Ver o mundo inteiro" onClick={seeAll}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18" /></svg>
          </button>
        )}
        <div className="zoom-tools">
          <button type="button" aria-label="Aproximar" onClick={() => mapRef.current?.zoom(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          </button>
          <button type="button" aria-label="Afastar" onClick={() => mapRef.current?.zoom(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
          </button>
        </div>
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
          {layers.night && !replaying && (
            <div className="sun-clock">
              <p>
                <label htmlFor="sun-clock">Onde o sol está às</label>
                <output>{clockText(clock ?? minuteOfDay(now))}</output>
              </p>
              <input id="sun-clock" type="range" min={0} max={1439} step={5} value={clock ?? minuteOfDay(now)} onChange={(event) => setClock(Number(event.target.value))} />
              {clock !== undefined && (
                <button type="button" onClick={() => setClock(undefined)}>
                  Voltar para agora
                </button>
              )}
            </div>
          )}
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
        brief={place !== undefined && !selected && !beside && !placeChannel}
        onState={setSheet}
        color={color}
        lead={listing && !pending && best.length > 0 && !tour && <Highlights list={best} now={now} onShow={(event) => turnTo(event)} onPick={(event) => pick(event.id)} />}
        header={
          live ? (
            <div className="sheet-header">
              <h1>{LIVE_TITLES[live]}</h1>
            </div>
          ) : whatIf ? (
            <div className="sheet-header">
              <h1>E se fosse aqui?</h1>
            </div>
          ) : place && !selected ? (
            <div className="sheet-header">
              <h1>
                {placeName}
                {placeCity?.country && <small>{placeCity.country}</small>}
              </h1>
              <button type="button" className="close-place" aria-label="Fechar o lugar" onClick={leavePlace}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 3l10 10M13 3L3 13" />
                </svg>
              </button>
            </div>
          ) : (
            replaying && !selected && listHeader
          )
        }
      >
        <div className="sheet-body" ref={bodyRef}>
          {live ? (
            hidden ? null : live === "party" ? (
              <Party year={newYear ?? new Date(now).getFullYear()} picked={livePick} now={now} city={city} onPoints={showPoints} onVisit={visitParty} onNext={turnToParty} />
            ) : (
              <LivePanel picked={livePick} now={now} city={city} onPick={pickLive} onPoints={showPoints} onTurn={turnTo} />
            )
          ) : whatIf ? (
            placed ? (
              <ShapeDetail
                shape={placed.shape}
                at={placed.at}
                city={city}
                backLabel={whatIfFrom && "Voltar ao evento"}
                onBack={() => {
                  if (!whatIfFrom) return setPlaced(undefined);
                  leaveWhatIf();
                  setSelectedId(whatIfFrom);
                }} onShare={() => shareShape(placed)} />
            ) : (
              <ShapeList shapes={shapes} failed={shapesFailed} city={city} onPick={placeShape} />
            )
          ) : tvOn ? (
            <TvPanel
              channels={channels}
              failed={tvFailed}
              search={tvSearch}
              onSearch={setTvSearch}
              channel={onScreen}
              watching={watching && !hidden}
              onTune={tuneTv}
              onOff={() => setWatching(false)}
              onSurprise={surpriseTv}
              filters={
                <div className="kinds" role="group" aria-label="Tipo de canal">
                  {TV_FILTERS.map(([option, label]) => (
                    <button key={option} type="button" aria-pressed={tvFilter === option} onClick={() => setTvFilter(option)}>
                      {label}
                    </button>
                  ))}
                </div>
              }
            />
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
            <RadioPanel stations={radios} failed={radiosFailed} city={city} onShow={(station) => turnTo(station)} onPlay={tune} onSurprise={surpriseRadioNow} />
          ) : selectedId === STATION_ID ? (
            <StationDetail points={sky?.station ?? []} backLabel={cameras && "Todas as câmeras"} onBack={() => setSelectedId(undefined)} />
          ) : camera ? (
            <CameraDetail
              camera={camera}
              now={now}
              backLabel={beside && (selected ? "Voltar ao evento" : `Voltar para ${placeCity?.name ?? "o lugar"}`)}
              onBack={() => {
                setOpenCamera(undefined);
                setBesideEvent(undefined);
                if (beside && selected) mapRef.current?.flyTo(selected, padding("half"));
                else if (beside && place) {
                  setSheet("brief");
                  mapRef.current?.flyToTapped(place, padding("brief"));
                }
              }}
            >
              <LocalRadio stations={radios} place={camera} onPick={tune} />
            </CameraDetail>
          ) : cameras ? (
            <>
              <div className="kinds" role="group" aria-label="Tipo de câmera">
                {CAMERA_FILTERS.map(([option, label]) => (
                  <button key={option} type="button" aria-pressed={cameraFilter === option} onClick={() => chooseCameras(option)}>
                    {label}
                  </button>
                ))}
              </div>
              <CameraPanel key={cameraFilter} cameras={cameras} now={now} onShow={(next) => next.id !== STATION_CAMERA && turnTo(next)} onPick={pick} onSurprise={surpriseMe} />
            </>
          ) : selected ? (
            <EventDetail
              event={selected}
              all={events}
              now={now}
              backLabel={place ? `Voltar para ${placeCity?.name ?? "o lugar"}` : weatherLabel && `Voltar para ${weatherLabel}`}
              onBack={() => {
                setSelectedId(undefined);
                if (place) setSheet("brief");
              }}
              after={warning && nearbyCameras}>
              {eventShape && (
                <button type="button" className="pill quiet what-if-offer" onClick={() => startWhatIf(eventShape)}>
                  E se fosse aqui?
                </button>
              )}
              {selectedId && !replaying && makesWaves(selected) && (
                <QuakeWaves key={selected.id} quake={selected} city={city} onMinute={showWaves} />
              )}
              {!warning && nearbyCameras}
            </EventDetail>
          ) : placeChannel && !hidden ? (
            <TvDetail
              channel={placeChannel}
              backLabel={`Voltar para ${placeCity?.name ?? "o lugar"}`}
              onBack={() => {
                setChannel(undefined);
                setSheet("brief");
              }}
              onNext={
                placeChannels.length > 1
                  ? () => setChannel(placeChannels[(placeChannels.indexOf(placeChannel) + 1) % placeChannels.length])
                  : undefined
              }
            />
          ) : place && !hidden ? (
            <PlacePanel
              key={anchor}
              place={place}
              city={placeCity}
              now={now}
              events={events}
              radios={radios}
              channels={allChannels}
              onCamera={(chosen) => {
                setBesideEvent({ camera: chosen, eventId: anchor! });
                setSheet("half");
                bodyRef.current?.scrollTo(0, 0);
              }}
              onRadio={tune}
              onChannel={(chosen) => {
                radio.stop();
                setChannel(chosen);
                setSheet("half");
                bodyRef.current?.scrollTo(0, 0);
              }}
              onEvent={(event) => {
                setSelectedId(event.id);
                setSheet("half");
                bodyRef.current?.scrollTo(0, 0);
              }}
            />
          ) : filmKind === "radar" ? (
            <RainPanel key="radar" city={city} forecast={forecast} forecastFailed={forecastFailed} film={film} failed={filmFailed} paused={hidden} onFrame={showFrame} onPreload={preloadFilm} />
          ) : filmKind === "satellite" ? (
            <CloudsPanel key="satellite" film={film} failed={filmFailed} paused={hidden} onFrame={showFrame} onPreload={preloadFilm} onVisit={visitSpot} />
          ) : windOn ? (
            <WindPanel city={city} forecast={forecast} wind={wind} failed={windFailed} onVisit={visitSpot} />
          ) : weather === "sea" ? (
            <SeaPanel city={city} beaches={beaches} failed={beachesFailed} onVisit={visitSpot} />
          ) : replaying ? (
            <>
              <p className="what-if-intro">Aperte o play ou arraste a barra. Estes foram os maiores do período:</p>
              <EventList
                events={pastEvents.slice(0, PAST_LIST)}
                now={now}
                onPick={(event) => {
                  setJump(Date.parse(event.time));
                  pick(event.id);
                }}
              />
            </>
          ) : (
            <>
              {!pending && listHeader}
              {!pending && (
                <div className="kinds" role="group" aria-label="Tipo de evento">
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
                      {option === "all" ? "Tudo" : `${KINDS[option].label} ${current.filter((event) => event.kind === option).length}`}
                    </button>
                  ))}
                </div>
              )}
              {pending && (
                <p className="empty" role="status">
                  {isError ? "Não foi possível buscar os eventos. Tentando de novo…" : "Buscando os eventos…"}
                </p>
              )}
              {!pending && shown.length === 0 && <p className="empty">Nenhum evento neste período.</p>}
              <EventList events={shown} now={now} onPick={(event) => pick(event.id)} />
              <button type="button" className="pill quiet what-if-offer" onClick={() => startWhatIf()}>
                E se fosse na sua cidade?
              </button>
            </>
          )}
          {live || whatIf || radiosOn || tvOn || (weather && !selected) || beside || place ? null : cameras ? (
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
              Tsunamis e aurora da NOAA. Rota da Estação Espacial da NASA. Fotos da Terra da NASA. Placas: Peter Bird (2003), Hugo Ahlenius e Nordpil.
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

function EventList({ events, now, onPick }: { events: WorldEvent[]; now: number; onPick: (event: WorldEvent) => void }) {
  return (
    <ul className="events">
      {events.map((event) => (
        <li key={event.id}>
          <button type="button" onClick={() => onPick(event)}>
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
  );
}
