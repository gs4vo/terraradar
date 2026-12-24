import { useEffect, useState } from "react";
import { NotificationChoice, pushSupport, refreshSubscription, savedChoice, turnOff, turnOn } from "../lib/notifications";
import { City } from "../lib/types";

const inBrazil = (city: NotificationChoice["city"]) => city.countryCode === undefined || city.countryCode === "BR";

export function Notifications({ city }: { city: City }) {
  const [support] = useState(pushSupport);
  const [active, setActive] = useState(savedChoice);
  const [draft, setDraft] = useState({ rain: true, alerts: true, waves: false });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    refreshSubscription().catch(() => undefined);
  }, []);

  const place = active?.city ?? city;
  const choice = active ?? draft;
  const elsewhere = active && (active.city.latitude !== city.latitude || active.city.longitude !== city.longitude);

  const apply = async (next: NotificationChoice | undefined) => {
    setBusy(true);
    setProblem("");
    try {
      if (next) await turnOn(next);
      else await turnOff();
      setActive(next);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const wanted = (target: NotificationChoice["city"], { rain, alerts, waves = false }: Omit<NotificationChoice, "city">): NotificationChoice | undefined => {
    const useful = alerts && inBrazil(target);
    const { name, latitude, longitude, countryCode } = target;
    return rain || useful || waves ? { city: { name, latitude, longitude, countryCode }, rain, alerts: useful, waves } : undefined;
  };

  const change = (option: "rain" | "alerts" | "waves", checked: boolean) => {
    const next = { rain: choice.rain, alerts: choice.alerts, waves: choice.waves ?? false, [option]: checked };
    setDraft(next);
    if (active) void apply(wanted(active.city, next));
  };

  if (support === "none") return null;
  const possible = wanted(city, choice);

  return (
    <section className="notifications">
      <h2>Notificações</h2>
      {support === "install" ? (
        <p>
          No iPhone, toque em Compartilhar e depois em “Adicionar à Tela de Início”. Abra o Terra Radar por lá para ser
          avisado da chuva e do mau tempo.
        </p>
      ) : (
        <>
          <p>{active ? `Ligadas para ${active.city.name}.` : "Seja avisado mesmo com o app fechado."}</p>
          <label>
            <input type="checkbox" checked={choice.rain} disabled={busy} onChange={(event) => change("rain", event.target.checked)} />
            <span>
              Vai chover hoje
              <small>De manhã, só nos dias de chuva</small>
            </span>
          </label>
          {inBrazil(place) && (
            <label>
              <input type="checkbox" checked={choice.alerts} disabled={busy} onChange={(event) => change("alerts", event.target.checked)} />
              <span>
                Perigo de mau tempo
                <small>Avisos laranjas e vermelhos do INMET</small>
              </span>
            </label>
          )}
          <label>
            <input type="checkbox" checked={choice.waves ?? false} disabled={busy} onChange={(event) => change("waves", event.target.checked)} />
            <span>
              Terremoto passando embaixo de você
              <small>Curiosidade: quando as ondas de um tremor forte vão atravessar a Terra até aqui</small>
            </span>
          </label>
          <div className="buttons">
            {(!active || elsewhere) && (
              <button type="button" className="pill" disabled={busy || !possible} onClick={() => void apply(possible)}>
                {busy ? "Só um instante…" : active ? `Trocar para ${city.name}` : `Ligar para ${city.name}`}
              </button>
            )}
            {active && (
              <button type="button" className="pill quiet" disabled={busy} onClick={() => void apply(undefined)}>
                Desligar
              </button>
            )}
          </div>
          {problem && <p role="alert">{problem}</p>}
        </>
      )}
    </section>
  );
}
