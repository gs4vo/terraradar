import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { fetchSpace } from "../../lib/api";
import { Asteroid, blastText, farText, mapPoint, MOON_KM, moonText, sizeText, whenText } from "../../lib/planet";
import { ago } from "../../lib/worldEvents";
import { BackButton } from "../BackButton";
import { Badge } from "./Badge";
import { LiveProps } from "./live";

/** Terra, Lua e a pedra em uma régua só. */
function Ruler({ rock }: { rock: Asteroid }) {
  const far = Math.max(MOON_KM, rock.km) * 1.08;
  const x = (km: number) => 22 + (km / far) * 270;
  const [moon, stone] = [x(MOON_KM), x(rock.km)];
  return (
    <svg className="space-ruler" viewBox="0 0 320 64" role="img" aria-label={`Passa a ${farText(rock.km)}, ${moonText(rock.km)}`}>
      <path d={`M22 26H${x(far)}`} stroke="currentColor" strokeOpacity=".35" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
      <circle cx="22" cy="26" r="13" fill="#3f8fd6" />
      <path d="M14 20q6-5 10 0t8 4M13 30q6 4 12 1" stroke="#8fd18a" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx={moon} cy="26" r="5" fill="#cfd6de" stroke="#7d8894" />
      <path d="M-7 1l3-7 7-1 5 5-2 7-8 2z" fill="#e2572b" transform={`translate(${stone} 26)`} />
      <g fill="currentColor" fontSize="12" fontWeight="600" textAnchor="middle">
        <text x="22" y="58">
          Terra
        </text>
        {Math.abs(moon - stone) > 44 && moon > 70 && (
          <text x={moon} y="58">
            Lua
          </text>
        )}
        <text x={Math.max(68, Math.min(290, stone))} y="58">
          Asteroide
        </text>
      </g>
    </svg>
  );
}

export function Space({ picked, now, onPick, onPoints }: LiveProps) {
  const { data, isError } = useQuery({ queryKey: ["space"], queryFn: ({ signal }) => fetchSpace(signal), staleTime: 60 * 60_000 });
  const fireballs = useMemo(() => data?.fireballs ?? [], [data]);
  useEffect(() => onPoints(fireballs.map((ball) => mapPoint(ball, ball.id, new Date(ball.time).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }), "meteor"))), [fireballs, onPoints]);

  const ball = fireballs.find(({ id }) => id === picked);
  if (ball) {
    return (
      <div className="event-detail">
        <BackButton onBack={() => onPick()} label="Todas as pedras" />
        <div className="event-title">
          <Badge kind="meteor" />
          <div>
            <h2>Meteoro que explodiu no ar</h2>
            <p>{new Date(ball.time).toLocaleString("pt-BR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
          </div>
        </div>
        <dl className="facts">
          {ball.altitudeKm !== undefined && (
            <div>
              <dt>Altura da explosão</dt>
              <dd>{Math.round(ball.altitudeKm)} km</dd>
            </div>
          )}
          {ball.speedKmh !== undefined && (
            <div>
              <dt>Velocidade</dt>
              <dd>{(Math.round(ball.speedKmh / 1000) * 1000).toLocaleString("pt-BR")} km/h</dd>
            </div>
          )}
        </dl>
        <p>{blastText(ball.kilotons)}. Quase sempre acontece sobre o mar ou longe de cidades, e ninguém percebe.</p>
        <p className="note">Visto por sensores do governo dos Estados Unidos. Dados da NASA.</p>
      </div>
    );
  }
  if (!data) {
    return (
      <p className="empty" role="status">
        {isError ? "A NASA não respondeu agora. Tente de novo daqui a pouco." : "Olhando para o céu…"}
      </p>
    );
  }
  const coming = data.asteroids.filter(({ time }) => Date.parse(time) > now - 3 * 3_600_000);
  return (
    <div className="space-rocks">
      {coming[0] ? (
        <>
          <h2>Os próximos a passar perto</h2>
          <ul>
            {coming.slice(0, 5).map((rock) => {
              const time = Date.parse(rock.time);
              const when = whenText(time, now);
              return (
                <li key={rock.name}>
                  <b>
                    {when.charAt(0).toUpperCase()}
                    {when.slice(1)}
                  </b>
                  <p>
                    O asteroide {rock.name} {time > now ? "passa" : "passou"} a {farText(rock.km)}: {moonText(rock.km)}.
                  </p>
                  <Ruler rock={rock} />
                  <small>{sizeText(rock)}. Não vai bater na Terra.</small>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p>Nenhum asteroide conhecido passa perto da Terra neste mês.</p>
      )}
      <h2>Meteoros que explodiram no ar</h2>
      <p>Os pontos no globo mostram os do último ano.</p>
      <ul className="events">
        {fireballs.map((option) => (
          <li key={option.id}>
            <button type="button" onClick={() => onPick(option.id)}>
              <Badge kind="meteor" />
              <span>
                <b>{new Date(option.time).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</b>
                <small>{ago(option.time, now)}</small>
                <small>{blastText(option.kilotons)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="note">
        Dados da NASA. O tamanho dos asteroides é uma estimativa pelo brilho. Os pequenos às vezes só são descobertos poucos dias antes, ou depois de passar.
      </p>
    </div>
  );
}
