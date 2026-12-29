import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { fetchSongs } from "../lib/api";
import { Song } from "../lib/planet";
import { radio, RadioState, useRadio } from "../lib/radioPlayer";
import { kmBetween } from "../lib/nearby";
import { dialFrom, localRadio, placeOf, RadioStation } from "../lib/radios";
import { toneOf } from "../lib/tones";
import { City } from "../lib/types";
import { Reel } from "./Reel";

const STATUS: Record<RadioState["status"], string> = {
  stopped: "Parada",
  loading: "Sintonizando…",
  playing: "Tocando agora",
  failed: "Fora do ar agora"
};

/** O tocador, que fica no alto do mapa enquanto houver uma rádio escolhida. */
export function RadioBar() {
  const { station, status, skipped } = useRadio();
  // Aproveita a última lista de músicas, sem pedir outra só por causa disto.
  const { data: songs } = useQuery<Song[]>({ queryKey: ["songs"], queryFn: ({ signal }) => fetchSongs(signal), enabled: false });
  if (!station) return null;
  const song = songs?.find(({ id }) => id === station.id);
  const on = status === "loading" || status === "playing";
  return (
    <div className="film-bar radio-bar">
      <button type="button" onClick={() => (on ? radio.stop() : radio.resume())} aria-label={on ? "Parar a rádio" : "Tocar a rádio"}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={on ? "M3 3h10v10H3z" : "M4 2l10 6-10 6z"} />
        </svg>
      </button>
      <p role="status">
        <b>{station.name}</b>
        <small>{placeOf(station)}</small>
        <small>{skipped && on ? `${skipped} está fora do ar. ${STATUS[status]}` : STATUS[status]}</small>
        {song && status === "playing" && <small className="radio-song">{song.artist}: {song.title}</small>}
      </p>
      <button type="button" className="radio-close" onClick={() => radio.close()} aria-label="Fechar a rádio">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      </button>
    </div>
  );
}

const Bars = () => (
  <span className="sound-bars" aria-hidden="true">
    <i />
    <i />
    <i />
    <i />
  </span>
);

const SONGS = 12;

/** O que está tocando agora mesmo em rádios de vários países, um país de cada vez. */
function useSongs(stations: RadioStation[]): Array<{ song: Song; station: RadioStation }> {
  const { data: songs } = useQuery({ queryKey: ["songs"], queryFn: ({ signal }) => fetchSongs(signal), refetchInterval: 20_000 });
  return useMemo(() => {
    const byId = new Map(stations.map((station) => [station.id, station]));
    const seen = new Map<string, number>();
    return (songs ?? [])
      .flatMap((song) => {
        const station = byId.get(song.id);
        if (!station) return [];
        const turn = seen.get(station.country) ?? 0;
        seen.set(station.country, turn + 1);
        return [{ song, station, turn }];
      })
      .sort((a, b) => a.turn - b.turn || placeOf(a.station).localeCompare(placeOf(b.station), "pt-BR"))
      .slice(0, SONGS);
  }, [songs, stations]);
}

interface PanelProps {
  stations?: RadioStation[];
  failed: boolean;
  city: City;
  /** A rádio que está no ponteiro, tocando ou não. */
  onShow: (station: RadioStation) => void;
  onPlay: (station: RadioStation) => void;
  onSurprise: () => void;
}

export function RadioPanel({ stations, ...props }: PanelProps) {
  const { station } = useRadio();
  // O dial parte de uma rádio e só é refeito quando se escolhe outra fora dele.
  const [start, setStart] = useState(station);
  const list = useMemo(() => stations && dialFrom(stations, start ?? props.city, start), [stations, start, props.city]);
  if (!stations || !list) {
    return (
      <p className="empty" role="status">
        {props.failed ? "Não foi possível buscar as rádios agora. Tente de novo daqui a pouco." : "Buscando as rádios…"}
      </p>
    );
  }
  if (station && station !== start && !list.dial.some(({ id }) => id === station.id)) setStart(station);
  return <Dial key={start?.id ?? "city"} {...props} stations={stations} dial={list.dial} first={list.first} />;
}

/** Um rádio de verdade: girar passa pelas daqui de perto e depois dá a volta ao mundo. */
function Dial({ stations, city, dial, first, onShow, onPlay, onSurprise }: Omit<PanelProps, "stations" | "failed"> & { stations: RadioStation[]; dial: RadioStation[]; first: number }) {
  const { station: tuned, status, skipped } = useRadio();
  const on = status === "loading" || status === "playing";
  const [index, setIndex] = useState(first);
  // Uma rádio escolhida no globo, ou a reserva de uma que caiu, leva o ponteiro até ela.
  const [followed, setFollowed] = useState(tuned?.id);
  if (tuned?.id !== followed) {
    setFollowed(tuned?.id);
    const at = dial.findIndex(({ id }) => id === tuned?.id);
    if (at >= 0) setIndex(at);
  }
  const current = dial[index]!;
  const mine = tuned?.id === current.id;
  const playing = mine && on;
  const songs = useSongs(stations);
  const song = songs.find(({ station }) => station.id === current.id)?.song;
  useEffect(() => onShow(current), [onShow, current]);

  return (
    <div className="radio-panel" data-playing={(mine && status === "playing") || undefined}>
      <div className="panel-head">
        <div>
          <p role="status">
            {playing && status === "playing" && <Bars />}
            {playing && skipped ? `${skipped} está fora do ar. ${STATUS[status]}` : mine && status !== "stopped" ? STATUS[status] : kmBetween(city, current) < 150 ? `Perto de ${city.name}` : "Toque para ouvir"}
          </p>
          <h2>{current.name}</h2>
          <p>{song && status === "playing" ? `${song.artist}: ${song.title}` : placeOf(current)}</p>
        </div>
        <button type="button" className="big-play" aria-label={playing ? "Parar a rádio" : "Tocar a rádio"} onClick={() => (playing ? radio.stop() : onPlay(current))}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={playing ? "M7 7h10v10H7z" : "M8 5v14l12-7z"} />
          </svg>
        </button>
      </div>
      <div className="dial">
        <Reel
          className="dial-reel"
          label="Dial de rádios"
          index={index}
          onSettle={(at) => {
            setIndex(at);
            if (on) onPlay(dial[at]!);
          }}
        >
          {dial.map((station, i) => (
            <button key={station.id} type="button" onClick={() => (i === index ? !playing && onPlay(station) : (setIndex(i), on && onPlay(station)))}>
              <span>{station.name}</span>
            </button>
          ))}
        </Reel>
      </div>
      <button type="button" className="wide-button" onClick={onSurprise}>
        Me surpreenda
      </button>
      {songs.length > 0 && (
        <>
          <h2 className="shelf-title">O que o mundo está ouvindo</h2>
          <div className="shelf">
            {songs.map(({ song, station }) => (
              <button key={song.id} type="button" className="record" style={toneOf(song.title + song.artist)} onClick={() => onPlay(station)}>
                <i aria-hidden="true" />
                <b>{song.title}</b>
                <small>{song.artist}</small>
                <small>{placeOf(station)}</small>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="note">
        Toque em um ponto do globo para ouvir uma rádio de lá. Rádios ao vivo do catálogo aberto{" "}
        <a href="https://www.radio-browser.info/">Radio Browser</a>; o lugar de cada uma é informado por quem a cadastrou.
      </p>
    </div>
  );
}

/** Na ficha da câmera: ver a rua e ouvir a rádio do mesmo lugar. */
export function LocalRadio({ stations, place, onPick }: { stations?: RadioStation[]; place: { latitude: number; longitude: number }; onPick: (station: RadioStation) => void }) {
  const { station: current, status } = useRadio();
  const station = stations && localRadio(stations, place);
  if (!station) return null;
  const on = current?.id === station.id && (status === "loading" || status === "playing");
  return (
    <div className="local-radio">
      <button type="button" className="pill" onClick={() => (on ? radio.stop() : onPick(station))}>
        {on ? "Parar a rádio" : "Ouvir uma rádio da região"}
      </button>
      <small>{station.name}</small>
    </div>
  );
}
