import { radio, RadioState, useRadio } from "../lib/radioPlayer";
import { closest, localRadio, onePerCountry, placeOf, RadioStation } from "../lib/radios";
import { City } from "../lib/types";

const RADIO_COLOR = "#c2338f";

const STATUS: Record<RadioState["status"], string> = {
  stopped: "Parada",
  loading: "Sintonizando…",
  playing: "Tocando agora",
  failed: "Fora do ar agora"
};

/** O tocador, que fica no alto do mapa enquanto houver uma rádio escolhida. */
export function RadioBar() {
  const { station, status, skipped } = useRadio();
  if (!station) return null;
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
      </p>
      <button type="button" className="radio-close" onClick={() => radio.close()} aria-label="Fechar a rádio">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      </button>
    </div>
  );
}

function Stations({ title, stations, onPick }: { title: string; stations: RadioStation[]; onPick: (station: RadioStation) => void }) {
  const { station: current, status } = useRadio();
  if (stations.length === 0) return null;
  return (
    <section className="radio-group">
      <h2>{title}</h2>
      <ul className="events">
        {stations.map((station) => (
          <li key={station.id}>
            <button type="button" onClick={() => onPick(station)}>
              <span className="badge" style={{ background: RADIO_COLOR }} aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M9 18V6l10-2v12" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
                  <circle cx="6.5" cy="18" r="2.5" fill="#fff" />
                  <circle cx="16.5" cy="16" r="2.5" fill="#fff" />
                </svg>
              </span>
              <span>
                <b>{station.name}</b>
                <small>{placeOf(station)}</small>
                {station.id === current?.id && status !== "stopped" && <small>{STATUS[status]}</small>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface ListProps {
  stations?: RadioStation[];
  failed: boolean;
  city: City;
  onPick: (station: RadioStation) => void;
}

export function RadioList({ stations, failed, city, onPick }: ListProps) {
  const { station } = useRadio();
  if (!stations) {
    return (
      <p className="empty" role="status">
        {failed ? "Não foi possível buscar as rádios agora. Tente de novo daqui a pouco." : "Buscando as rádios…"}
      </p>
    );
  }
  return (
    <>
      <p className="what-if-intro">Toque em um ponto do globo para ouvir uma rádio de lá.</p>
      {station ? (
        <Stations title={`Perto de ${station.name}`} stations={closest(stations, station, 8)} onPick={onPick} />
      ) : (
        <Stations title={`Perto de ${city.name}`} stations={closest(stations, city, 8)} onPick={onPick} />
      )}
      <Stations title="Pelo mundo" stations={onePerCountry(stations).slice(0, 30)} onPick={onPick} />
      <p className="note">
        Rádios ao vivo do catálogo aberto <a href="https://www.radio-browser.info/">Radio Browser</a>. O lugar de cada uma é informado por
        quem a cadastrou.
      </p>
    </>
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
