import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fetchOrbits, fetchSky } from "../../lib/api";
import { STATION_CAMERAS } from "../../lib/cameras";
import { CraftId } from "../../lib/space";
import { StationDetail } from "../StationDetail";
import { STATION_ID } from "../WorldMap";
import { Antennas } from "./Antennas";
import { CrewList } from "./Crew";
import { EarthPhotos } from "./EarthPhotos";
import { LiveProps } from "./live";
import { Rockets } from "./Rockets";
import { Rocks } from "./Rocks";
import { SpaceCameras } from "./SpaceCameras";

const TABS = [
  ["cameras", "Câmeras", SpaceCameras],
  ["rockets", "Foguetes", Rockets],
  ["crew", "Quem está lá", CrewList],
  ["earth", "Terra inteira", EarthPhotos],
  ["antennas", "Antenas", Antennas],
  ["rocks", "Asteroides", Rocks]
] as const;
type Tab = (typeof TABS)[number][0];

/** Tudo que está fora da Terra. O que se move no globo abre a ficha por cima de qualquer aba. */
export function Space(props: LiveProps) {
  const { picked, onPick } = props;
  // Quem chega por um aviso de foguete já chega com ele escolhido.
  const [tab, setTab] = useState<Tab>(picked ? "rockets" : "cameras");
  const { data: sky } = useQuery({ queryKey: ["sky"], queryFn: ({ signal }) => fetchSky(signal), staleTime: 5 * 60_000 });
  const { data: orbits } = useQuery({ queryKey: ["orbits"], queryFn: ({ signal }) => fetchOrbits(signal), staleTime: 60 * 60_000 });
  const Content = TABS.find(([id]) => id === tab)![2];

  useEffect(() => {
    document.querySelector('.space-tabs [aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [tab, picked]);

  const camera = STATION_CAMERAS.find(({ id }) => id === picked);
  if (camera || picked === STATION_ID) return <StationDetail key={picked} points={sky?.station ?? []} camera={camera} backLabel="Voltar para Espaço" onBack={() => onPick()} />;
  if (picked === "tiangong" || picked === "hubble") {
    const craft: CraftId = picked;
    return <StationDetail key={craft} craft={craft} points={orbits?.[craft] ?? []} backLabel="Voltar para Espaço" onBack={() => onPick()} />;
  }
  return (
    <>
      {!picked && (
        <div className="kinds space-tabs" role="group" aria-label="O que ver no espaço">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <Content {...props} onOpenTab={(next) => setTab(next)} />
    </>
  );
}
