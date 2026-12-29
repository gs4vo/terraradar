import { useEffect, useMemo, useRef, useState } from "react";
import { around, Bolt, DELAY, HISTORY, Lightning } from "../lib/lightning";
import { thunder, wakeThunder } from "../lib/thunder";
import { Place } from "../lib/sphere";
import { City } from "../lib/types";
import { PanelHead, Scale } from "./sky/parts";
import { Scope } from "./sky/Scope";

const TICK = 250;
const REPAINT = 4_000;
/** Mais trovões que isto viram barulho. */
const THUNDER_PAUSE = 1_500;
const NEAR_KM = 100;
const FAR_KM = 1000;
/** Além disto, o mapa em volta da cidade ficaria vazio. */
const AROUND_KM = 250;

interface Props {
  data?: Lightning;
  failed: boolean;
  city: City;
  /** Todos os raios dos últimos minutos, até `now`. */
  onPaint: (bolts: Bolt[], now: number) => void;
  /** Os que acabaram de cair. Devolve se algum está na tela, de 0 a 1 pela distância do meio. */
  onStrike: (bolts: Bolt[]) => number;
  onVisit: (place: Place, zoom: number) => void;
}

const when = (minutes: number) => (minutes < 1.5 ? "há cerca de 1 min" : `há ${Math.round(minutes)} min`);

export function LightningPanel({ data, failed, city, onPaint, onStrike, onVisit }: Props) {
  const [sound, setSound] = useState(false);
  const [now, setNow] = useState<number>();
  const dataRef = useRef(data);
  const soundRef = useRef(sound);
  useEffect(() => {
    dataRef.current = data;
    soundRef.current = sound;
  }, [data, sound]);

  const started = data !== undefined;
  useEffect(() => {
    if (!started) return;
    const clock = () => Date.now() + (dataRef.current?.skew ?? 0) - DELAY;
    let before = clock();
    let painted = 0;
    let rumbled = 0;
    const tick = () => {
      const time = clock();
      const bolts = dataRef.current?.bolts ?? [];
      const loudness = onStrike(bolts.filter((bolt) => bolt.time > before && bolt.time <= time));
      before = time;
      if (soundRef.current && loudness > 0 && time - rumbled > THUNDER_PAUSE) {
        rumbled = time;
        thunder(loudness);
      }
      if (time - painted > REPAINT) {
        painted = time;
        onPaint(bolts.filter((bolt) => bolt.time <= time && bolt.time > time - HISTORY), time);
        setNow(time);
      }
    };
    const timer = setInterval(tick, TICK);
    tick();
    return () => clearInterval(timer);
  }, [started, onPaint, onStrike]);

  const { nearest, count, trend } = useMemo(() => around(data?.bolts ?? [], city, now ?? 0), [data, city, now]);
  if (!data || now === undefined) {
    return (
      <p className="empty" role="status">
        {failed ? "Não foi possível buscar os raios agora. Tentando de novo…" : "Buscando os raios dos últimos 15 minutos…"}
      </p>
    );
  }

  const past = data.bolts.filter(({ time }) => time <= now);
  const total = past.filter(({ time }) => time > now - 5 * 60_000).length;
  const all = past.filter(({ time }) => time > now - HISTORY).length;
  const km = nearest && Math.max(5, Math.round(nearest.km / (nearest.km < 100 ? 5 : 10)) * (nearest.km < 100 ? 5 : 10));
  const near = nearest && nearest.km <= FAR_KM ? nearest : undefined;
  return (
    <div className="lightning">
      <PanelHead
        kicker={near ? `Raio mais perto de ${city.name}` : `Em volta de ${city.name}`}
        title={near ? km!.toLocaleString("pt-BR") : "Nenhum raio perto agora"}
        unit={near ? "km" : undefined}
        side={<Scope bolts={past} now={now} city={city} />}
      >
        {near ? when((now + DELAY - near.bolt.time) / 60_000) : "Nada a menos de 1.000 km"}
      </PanelHead>
      {trend && <p>{trend === "closer" ? "A tempestade parece estar chegando mais perto." : "A tempestade parece estar se afastando."}</p>}
      {count > 0 && <p>{count === 1 ? "Foi 1 raio" : `Foram ${count.toLocaleString("pt-BR")} raios`} a até 150 km nos últimos 15 minutos.</p>}
      {nearest && nearest.km <= NEAR_KM && <p>Se você ouvir trovão, entre em um lugar fechado, mesmo sem chuva.</p>}
      <div className="figure-pair">
        <p>
          <b>{total.toLocaleString("pt-BR")}</b>raios em 5 minutos nas Américas
        </p>
        <p>
          <b>{all.toLocaleString("pt-BR")}</b>raios em 15 minutos
        </p>
      </div>
      <div className="button-row">
        {nearest && (
          <button type="button" className="wide-button" onClick={() => (nearest.km <= AROUND_KM ? onVisit(city, 6) : onVisit(nearest.bolt, 5.4))}>
            {nearest.km <= AROUND_KM ? "Ver em volta daqui" : "Ver os mais perto"}
          </button>
        )}
        <button
          type="button"
          className="wide-button"
          aria-pressed={sound}
          onClick={() => {
            wakeThunder();
            setSound(!sound);
          }}
        >
          {sound ? "Desligar o som" : "Ligar o trovão"}
        </button>
      </div>
      <Scale colors="linear-gradient(90deg, #fff2a8, #ffb52e, #ff7a2b, #c43a2a)" labels={["Caiu agora", "Há 15 minutos"]} />
      <p className="note">
        Vistos do espaço pelo satélite GOES-19, da NOAA, com cerca de 1 minuto de atraso e alguns quilômetros de erro. Ele conta também os raios
        que ficam dentro das nuvens e não enxerga a Europa, a África nem a Ásia. Não use como aviso de segurança.
      </p>
    </div>
  );
}
