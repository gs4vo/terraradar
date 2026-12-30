import { useEffect, useMemo, useState } from "react";
import { mapPoint } from "../../lib/planet";
import { countdown, midnightIn, NewYearCity, Turn, turnsOf } from "../../lib/newYear";
import { Badge } from "./Badge";
import { LiveProps } from "./live";

const names = (cities: NewYearCity[]) => cities.map(({ name }) => name).join(", ");
const idOf = ({ name }: NewYearCity) => `party-${name}`;
const PARTYING = 30 * 60_000;

interface Props extends Omit<LiveProps, "picked" | "onPick" | "onTurn"> {
  year: number;
  picked?: string;
  onVisit: (place: NewYearCity) => void;
  onNext: (place: NewYearCity) => void;
}

export function Party({ year, picked, onPoints, onVisit, onNext }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const turns = useMemo(() => turnsOf(year), [year]);
  const done = turns.filter(({ at }) => at <= now);
  const next = turns[done.length];
  const fresh = done.at(-1);
  const count = done.length;
  useEffect(
    () => onPoints(turns.flatMap(({ cities }, i) => cities.map((place) => mapPoint(place, idOf(place), place.name, i < count ? "party" : "waiting")))),
    [turns, count, onPoints]
  );
  // O globo acompanha a meia-noite: vira para o próximo lugar a cada virada.
  const leader = next?.cities[0];
  useEffect(() => {
    if (leader) onNext(leader);
  }, [leader, onNext]);
  useEffect(() => {
    const place = turns.flatMap(({ cities }) => cities).find((option) => idOf(option) === picked);
    if (place) onVisit(place);
  }, [picked, turns, onVisit]);

  const here = midnightIn(Intl.DateTimeFormat().resolvedOptions().timeZone, year);
  const row = ({ at, cities }: Turn) =>
    cities.map((place) => (
      <li key={place.name}>
        <button type="button" onClick={() => onVisit(place)}>
          <Badge kind={at <= now ? "party" : "waiting"} />
          <span>
            <b>{place.name}</b>
            <small>{place.country}</small>
            <small>{at <= now ? `Já é ${year}` : `Vira às ${new Date(at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} no seu horário`}</small>
          </span>
        </button>
      </li>
    ));
  return (
    <div className="party">
      {fresh && next && now - fresh.at < PARTYING && <p className="party-now">Feliz {year}! Acabou de virar: {names(fresh.cities)}</p>}
      {next ? (
        <>
          <p>{done.length === 0 ? `O primeiro lugar a entrar em ${year}:` : "Próxima virada:"}</p>
          <p className="party-clock countdown" role="timer">
            {countdown(next.at - now)}
          </p>
          <p>
            <b>{names(next.cities)}</b>
          </p>
        </>
      ) : (
        <p className="party-now">Já é {year} no mundo inteiro!</p>
      )}
      <p className="party-here">{here > now ? <>Aqui faltam <b className="countdown">{countdown(here - now)}</b></> : `Aqui já é ${year}. Feliz ano novo!`}</p>
      <p className="note">Toque em um lugar para ver câmera, rádio e TV de lá, quando houver.</p>
      {next && <ul className="events">{turns.slice(done.length).map(row)}</ul>}
      {done.length > 0 && (
        <>
          <h2>Já viraram</h2>
          <ul className="events">{[...done].reverse().map(row)}</ul>
        </>
      )}
    </div>
  );
}
