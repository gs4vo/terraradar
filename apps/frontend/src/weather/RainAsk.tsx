import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { fetchRainNear, tellRain } from "../lib/api";
import { deviceToken } from "../lib/people";
import { readStored, writeStored } from "../lib/storage";
import { City } from "../lib/types";
import { useSlot } from "../lib/useSlot";

const HOUR = 3_600_000;

interface Answer {
  cityId: string;
  raining: boolean;
  at: number;
}

const people = (count: number) => (count === 1 ? "1 pessoa disse" : `${count} pessoas disseram`);

function summary({ yes, no }: { yes: number; no: number }): string {
  if (yes && no) return `${people(yes)} que está chovendo e ${people(no)} que não.`;
  return yes ? `${people(yes)} que está chovendo.` : `${people(no)} que não está chovendo.`;
}

/** Um toque de quem está no lugar vale mais que qualquer cálculo: a resposta vai para o mapa de chuva. */
export function RainAsk({ city }: { city: City }) {
  const [answer, setAnswer] = useState(() => readStored<Answer>("rain"));
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const now = useSlot(60_000);
  const near = useQuery({
    queryKey: ["rain-near", city.latitude.toFixed(1), city.longitude.toFixed(1)],
    queryFn: ({ signal }) => fetchRainNear(city, signal),
    staleTime: 2 * 60_000,
    refetchInterval: 5 * 60_000
  });
  const answered = answer?.cityId === city.id && now - answer.at < HOUR ? answer : undefined;
  const total = near.data ? near.data.yes + near.data.no : 0;

  const tell = async (raining: boolean) => {
    setSending(true);
    setFailed(false);
    try {
      await tellRain(deviceToken(), city, raining);
      const next = { cityId: city.id, raining, at: Date.now() };
      writeStored("rain", next);
      setAnswer(next);
      void near.refetch();
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="rain-ask" aria-label="Está chovendo aí?">
      <p role="status">
        <b>{answered ? "Obrigado por contar!" : `Está em ${city.name}? Está chovendo aí?`}</b>
        {failed
          ? "Não deu para enviar. Tente de novo."
          : near.data && total > 0
            ? `Na última hora, ${summary(near.data)}`
            : answered
              ? "Sua resposta aparece por 1 hora no mapa de chuva do Mundo."
              : "Sua resposta aparece no mapa, sem seu nome."}
      </p>
      {answered ? (
        <button type="button" className="pill quiet" onClick={() => setAnswer(undefined)}>
          Mudou
        </button>
      ) : (
        <div>
          <button type="button" className="pill" disabled={sending} onClick={() => void tell(true)}>
            Sim
          </button>
          <button type="button" className="pill quiet" disabled={sending} onClick={() => void tell(false)}>
            Não
          </button>
        </div>
      )}
    </section>
  );
}
