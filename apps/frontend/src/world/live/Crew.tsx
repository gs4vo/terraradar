import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { fetchCrews } from "../../lib/api";
import { countryName, Crew, upText } from "../../lib/space";
import { toneOf } from "../../lib/tones";
import { Photo } from "../Photo";
import { STATION_ID } from "../WorldMap";
import { SpaceProps } from "./live";

const useCrews = () => useQuery({ queryKey: ["crews"], queryFn: ({ signal }) => fetchCrews(signal), staleTime: 6 * 60 * 60_000 });

function People({ crew, now }: { crew: Crew; now: number }) {
  return (
    <ul className="crew">
      {crew.people.map((person) => (
        <li key={person.id} style={toneOf(person.name)}>
          <i>
            {person.name.charAt(0)}
            <Photo src={person.photo} />
          </i>
          <b>{person.name}</b>
          <small>{[countryName(person.country), person.commander && "comanda a estação"].filter(Boolean).join(", ")}</small>
          <small>{upText(person.since, now)}</small>
        </li>
      ))}
    </ul>
  );
}

/** Dentro da ficha de uma estação: quem mora lá agora. */
export function CrewOf({ station, now }: { station: Crew["station"]; now: number }) {
  const { data } = useCrews();
  const crew = data?.find((option) => option.station === station);
  if (!crew) return null;
  return (
    <>
      <h3 className="shelf-title">{crew.people.length === 1 ? "1 pessoa mora lá agora" : `${crew.people.length} pessoas moram lá agora`}</h3>
      <People crew={crew} now={now} />
    </>
  );
}

const NAMES = { iss: "Estação Espacial Internacional", tiangong: "Tiangong, a estação da China" };

export function CrewList({ now, onPick, onPoints }: SpaceProps) {
  const { data, isError } = useCrews();
  useEffect(() => onPoints([]), [onPoints]);
  if (!data) {
    return (
      <p className="empty" role="status">
        {isError ? "A lista de astronautas não respondeu agora. Tente de novo daqui a pouco." : "Chamando os astronautas…"}
      </p>
    );
  }
  const total = data.reduce((sum, { people }) => sum + people.length, 0);
  return (
    <>
      <p className="crew-total">
        <b>{total}</b> {total === 1 ? "pessoa está" : "pessoas estão"} fora da Terra agora
      </p>
      {data.map((crew) => (
        <section key={crew.station}>
          <h2 className="shelf-title">{NAMES[crew.station]}</h2>
          <People crew={crew} now={now} />
          <button type="button" className="wide-button" onClick={() => onPick(crew.station === "iss" ? STATION_ID : crew.station)}>
            Ver onde ela está agora
          </button>
        </section>
      ))}
      <p className="note">Nomes e fotos do Launch Library, do The Space Devs. Quem faz só um voo curto pode não aparecer.</p>
    </>
  );
}
