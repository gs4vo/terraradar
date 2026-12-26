import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchCamerasNear, fetchCuriosity, fetchForecast } from "../lib/api";
import { Camera, CAMERAS } from "../lib/cameras";
import { eventsNear, nearby } from "../lib/nearby";
import { radio, useRadio } from "../lib/radioPlayer";
import { localRadio, RadioStation } from "../lib/radios";
import { channelsFrom, TvChannel } from "../lib/tv";
import { City, WorldEvent } from "../lib/types";
import { describe } from "../lib/weatherCode";
import { stamp } from "../lib/worldEvents";
import { Icon } from "./Chips";
import { EventBadge } from "./EventBadge";
import { TappedPlace } from "./WorldMap";

interface Props {
  place: TappedPlace;
  city?: City | null;
  now: number;
  events: WorldEvent[];
  radios?: RadioStation[];
  channels?: TvChannel[];
  onCamera: (camera: Camera) => void;
  onRadio: (station: RadioStation) => void;
  onChannel: (channel: TvChannel) => void;
  onEvent: (event: WorldEvent) => void;
}

const distance = (km: number) => (km < 1 ? "bem aqui" : `a ${Math.round(km).toLocaleString("pt-BR")} km`);

/** A vida em um lugar qualquer do mapa: que horas são, como está o tempo, e o que dá para ver e ouvir de lá. */
export function PlacePanel({ place, city, now, events, radios, channels, onCamera, onRadio, onChannel, onEvent }: Props) {
  const { data: forecast, isError } = useQuery({
    queryKey: ["placeForecast", place.latitude, place.longitude],
    queryFn: ({ signal }) => fetchForecast(place, signal),
    staleTime: 10 * 60_000
  });
  const { data: windy } = useQuery({
    queryKey: ["camerasNear", place.latitude, place.longitude],
    queryFn: ({ signal }) => fetchCamerasNear(place, signal),
    staleTime: 10 * 60_000,
    enabled: !place.water
  });
  const country = city?.countryCode;
  const { data: curiosity } = useQuery({
    queryKey: ["curiosity", country],
    queryFn: ({ signal }) => fetchCuriosity(country!, signal),
    staleTime: 6 * 60 * 60_000,
    retry: false,
    enabled: country !== undefined && /^[A-Z]{2}$/.test(country)
  });
  const { station: current, status } = useRadio();
  const camera = useMemo(() => nearby(place, [...CAMERAS, ...(windy ?? [])])[0]?.camera, [place, windy]);
  const station = radios && localRadio(radios, place);
  const [channel] = channelsFrom(channels, city?.countryCode, place);
  const listening = station !== undefined && current?.id === station.id && (status === "loading" || status === "playing");
  const near = useMemo(() => eventsNear(place, events, now), [place, events, now]);

  const local = forecast && new Date(now + forecast.utcOffsetSeconds * 1000);
  const today = forecast?.days.find(({ date }) => date === local?.toISOString().slice(0, 10));
  return (
    <div className="place-panel">
      {forecast && local ? (
        <div className="place-now">
          <strong>{Math.round(forecast.now.temperature)}°</strong>
          <p>
            <b>
              {local.toISOString().slice(11, 16)}, {forecast.now.isDay ? "dia" : "noite"}
            </b>
            <span>
              {describe(forecast.now.code).label}
              {`, vento de ${Math.round(forecast.now.windKmh)} km/h`}
            </span>
          </p>
        </div>
      ) : (
        <p className="place-now" role="status">
          {isError ? "O tempo daqui não respondeu agora." : "Vendo como está o tempo lá…"}
        </p>
      )}

      {(camera ?? station ?? channel) && (
        <div className="place-live">
          {camera && (
            <button type="button" onClick={() => onCamera(camera)}>
              <Icon name="camera" /> Câmera
            </button>
          )}
          {station && (
            <button type="button" aria-pressed={listening} onClick={() => (listening ? radio.stop() : onRadio(station))}>
              <Icon name="radio" /> {listening ? "Parar" : "Rádio"}
            </button>
          )}
          {channel && (
            <button type="button" onClick={() => onChannel(channel)}>
              <Icon name="tv" /> TV
            </button>
          )}
        </div>
      )}

      {near.length > 0 && (
        <ul className="events">
          {near.map(({ event, km }) => (
            <li key={event.id}>
              <button type="button" onClick={() => onEvent(event)}>
                <EventBadge event={event} />
                <span>
                  <b>{event.title}</b>
                  <small>{km === undefined ? "Vale para este lugar" : `${distance(km)[0]!.toUpperCase()}${distance(km).slice(1)}`}</small>
                  <small>{stamp(event, now)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {today && (
        <p className="note">
          Hoje lá: mínima de {Math.round(today.min)}°, máxima de {Math.round(today.max)}°
          {today.sunrise && today.sunset ? `. O sol nasce às ${today.sunrise.slice(-5)} e se põe às ${today.sunset.slice(-5)}` : ""}.
        </p>
      )}
      {curiosity?.date && curiosity.articles.length > 0 && (
        <section className="curiosity">
          <h2>A curiosidade de lá</h2>
          <p>{city?.country ? `${city.country}: o` : "O"} que mais leram na Wikipédia no dia {Number(curiosity.date.slice(8))}</p>
          <ol>
            {curiosity.articles.map(({ title, about, url }) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {title}
                </a>
                {about && <small>{about}</small>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
