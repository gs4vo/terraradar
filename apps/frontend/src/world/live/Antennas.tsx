import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { fetchAntennas } from "../../lib/api";
import { mapPoint } from "../../lib/planet";
import { AntennaSite, talksByCraft, talkText } from "../../lib/space";
import { BackButton } from "../BackButton";
import { Badge } from "./Badge";
import { SpaceProps } from "./live";

function Talks({ site }: { site: AntennaSite }) {
  const talks = talksByCraft(site);
  if (talks.length === 0) return <p>Nenhuma conversa conhecida agora.</p>;
  return (
    <ul className="talks">
      {talks.map((talk) => (
        <li key={talk.craft} data-on={talk.receiving || talk.sending || undefined}>
          <b>{talk.craft}</b>
          <span>{talk.about}</span>
          <small>
            {talkText(talk)}, {talk.dishes.length === 1 ? "antena" : "antenas"} {talk.dishes.join(", ")}
          </small>
        </li>
      ))}
    </ul>
  );
}

export function Antennas({ picked, onPick, onPoints }: SpaceProps) {
  const { data, isError } = useQuery({ queryKey: ["antennas"], queryFn: ({ signal }) => fetchAntennas(signal), staleTime: 15_000, refetchInterval: 20_000 });
  // As antenas não saem do lugar: só a conversa muda.
  const places = data?.map(({ id }) => id).join();
  useEffect(() => onPoints((data ?? []).map((site) => mapPoint(site, site.id, site.name, "antenna"))), [places, onPoints]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) {
    return (
      <p className="empty" role="status">
        {isError ? "As antenas da NASA não responderam agora. Tente de novo daqui a pouco." : "Escutando o espaço…"}
      </p>
    );
  }
  const site = data.find(({ id }) => id === picked);
  if (site) {
    return (
      <div className="event-detail">
        <BackButton onBack={() => onPick()} label="Todas as antenas" />
        <div className="event-title">
          <Badge kind="antenna" />
          <div>
            <h2>{site.name}</h2>
            <p>{site.place}</p>
          </div>
        </div>
        <Talks site={site} />
      </div>
    );
  }
  return (
    <>
      <p>Três bases da NASA espalhadas pela Terra conversam com as naves lá longe. Quando uma gira para o outro lado, a seguinte assume.</p>
      {data.map((option) => (
        <section key={option.id}>
          <button type="button" className="antenna-site" onClick={() => onPick(option.id, option)}>
            <Badge kind="antenna" />
            <span>
              <b>{option.name}</b>
              <small>{option.place}</small>
            </span>
          </button>
          <Talks site={option} />
        </section>
      ))}
      <p className="note">Rede de Espaço Profundo da NASA, atualizada a cada poucos segundos. Testes e naves que não conhecemos ficam de fora.</p>
    </>
  );
}
