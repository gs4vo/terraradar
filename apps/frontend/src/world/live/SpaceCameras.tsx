import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fetchLaunches } from "../../lib/api";
import { bestFirst, CAMERAS, looksDark, STATION_CAMERAS } from "../../lib/cameras";
import { isDone, launchWhen, sortLaunches } from "../../lib/space";
import { CameraDetail } from "../Cameras";
import { Photo } from "../Photo";
import { Reel } from "../Reel";
import { Badge } from "./Badge";
import { SpaceProps } from "./live";

const ON_EARTH = CAMERAS.filter(({ kind, orbit }) => kind === "space" && !orbit);

export function SpaceCameras({ picked, now, onPick, onPoints, onTurn, onOpenTab }: SpaceProps) {
  // A ordem depende da hora, e não pode mudar debaixo do dedo.
  const [cameras] = useState(() => [...STATION_CAMERAS, ...bestFirst(ON_EARTH, now)]);
  const [index, setIndex] = useState(0);
  const { data: launches } = useQuery({ queryKey: ["launches"], queryFn: ({ signal }) => fetchLaunches(signal), staleTime: 5 * 60_000 });
  useEffect(() => onPoints(ON_EARTH), [onPoints]);

  const camera = ON_EARTH.find(({ id }) => id === picked);
  if (camera) return <CameraDetail camera={camera} now={now} backLabel="Voltar para Espaço" onBack={() => onPick()} />;
  const next = launches && sortLaunches(launches).find((launch) => !isDone(launch));
  return (
    <>
      <Reel
        className="camera-reel captioned"
        label="Câmeras do espaço"
        index={index}
        onSettle={(at) => {
          setIndex(at);
          if (!cameras[at]!.orbit) onTurn(cameras[at]!);
        }}
      >
        {cameras.map((option, i) => (
          <button key={option.id} type="button" className="shot" onClick={() => (i === index ? onPick(option.id, option) : setIndex(i))}>
            <Photo src={option.photo} sharp />
            <em>
              <i data-live>Ao vivo</i>
              <i>{option.orbit ? "Em órbita" : looksDark(option, now) ? "É noite lá" : "É dia lá"}</i>
            </em>
            <span>
              {option.title}
              <small>{option.place}</small>
            </span>
          </button>
        ))}
      </Reel>
      {next && (
        <ul className="events next-launch">
          <li>
            <button
              type="button"
              onClick={() => {
                onOpenTab("rockets");
                onPick(next.id, next);
              }}
            >
              <Badge kind="rocket" />
              <span>
                <b>Próximo foguete: {next.rocket}</b>
                <small>{launchWhen(next, now)}</small>
                <small>{next.place}</small>
              </span>
            </button>
          </li>
        </ul>
      )}
      <p className="note">No globo, a Estação Espacial, a estação chinesa e o Hubble andam em tempo real. Toque neles.</p>
    </>
  );
}
