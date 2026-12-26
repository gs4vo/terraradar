import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { cityAt, fetchPeople, waveTo } from "../../lib/api";
import { kmBetween } from "../../lib/nearby";
import { deviceToken, setVisible, usePresence, useVisible } from "../../lib/people";
import { mapPoint, Person } from "../../lib/planet";
import { BackButton } from "../BackButton";
import { Badge } from "./Badge";
import { LiveProps } from "./live";

const ME = "me";

function Someone({ person, city, onBack }: { person: Person; city: LiveProps["city"]; onBack: () => void }) {
  const visible = useVisible();
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const { data: place } = useQuery({
    queryKey: ["cityAt", person.latitude, person.longitude],
    queryFn: () => cityAt(person.latitude, person.longitude),
    staleTime: Infinity,
    retry: false
  });
  const km = Math.round(kmBetween(city, person) / 10) * 10;
  const wave = async () => {
    setStatus("sending");
    const result = await waveTo(deviceToken(), person.id).catch(() => undefined);
    setStatus(result?.sent ? "sent" : "failed");
  };
  return (
    <div className="event-detail">
      <BackButton onBack={onBack} label="Todo mundo" />
      <div className="event-title">
        <Badge kind="person" />
        <div>
          <h2>Alguém na região de {place?.name ?? "…"}</h2>
          <p>{place?.country}</p>
        </div>
      </div>
      <p>{km < 60 ? "Está bem perto de você" : `Está a ${km.toLocaleString("pt-BR")} km de você`}, olhando a Terra agora.</p>
      <div className="buttons">
        <button type="button" className="pill" disabled={!visible || status === "sending" || status === "sent"} onClick={() => void wave()}>
          {status === "sent" ? "Aceno enviado" : "Acenar"}
        </button>
      </div>
      {!visible && <p className="note">Para acenar, apareça no globo também.</p>}
      {status === "failed" && <p role="alert">Não chegou. A pessoa pode ter saído, ou você já acenou agora há pouco.</p>}
    </div>
  );
}

export function People({ picked, city, onPick, onPoints }: LiveProps) {
  const visible = useVisible();
  const { data: mine } = usePresence();
  const { data: seen, isError } = useQuery({ queryKey: ["people"], queryFn: ({ signal }) => fetchPeople(signal), refetchInterval: 12_000, enabled: !visible });
  const people = visible ? mine?.people : seen?.people;
  const points = useMemo(
    () => [...(people ?? []).map((person) => mapPoint(person, person.id, "", "person")), ...(visible ? [mapPoint(city, ME, "Você", "person")] : [])],
    [people, visible, city]
  );
  useEffect(() => onPoints(points), [points, onPoints]);

  const person = people?.find(({ id }) => id === picked);
  if (person) return <Someone key={person.id} person={person} city={city} onBack={() => onPick()} />;
  const count = people?.length ?? 0;
  return (
    <div className="people">
      <p className="people-count" role="status">
        {!people
          ? isError
            ? "Não deu para ver quem está aqui agora."
            : "Procurando gente…"
          : count === 0
            ? visible
              ? "Só você por enquanto. Chame alguém para acenar!"
              : "Ninguém apareceu ainda. Seja o primeiro!"
            : `${visible ? "Você e mais " : ""}${count} ${count === 1 ? "pessoa" : "pessoas"} olhando a Terra agora`}
      </p>
      {count > 0 && <p>Toque em um ponto do globo para acenar.</p>}
      <div className="buttons">
        <button type="button" className={visible ? "pill quiet" : "pill"} onClick={() => setVisible(!visible)}>
          {visible ? "Sair do globo" : "Aparecer no globo"}
        </button>
        {count > 0 && (
          <button type="button" className="pill quiet" onClick={() => onPick(people![Math.floor(Math.random() * count)]!.id)}>
            Alguém qualquer
          </button>
        )}
      </div>
      <p className="note">
        {visible ? "Você aparece como um ponto na região da cidade escolhida no Clima, enquanto o app estiver aberto." : "Você só aparece se quiser."} Ninguém vê seu
        nome nem o lugar exato, só a região. Não há conversa, só acenos.
      </p>
    </div>
  );
}
