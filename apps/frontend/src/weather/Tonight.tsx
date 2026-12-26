import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";
import { fetchPasses, roundCoordinate } from "../lib/api";
import { Aim, askForSensor } from "../lib/sensor";
import { moonAt, moonPath } from "../lib/moon";
import { passSentence } from "../lib/station";
import { City, Forecast } from "../lib/types";

const SkyFinder = lazy(() => import("./SkyFinder"));

/** O que dá para ver no céu da cidade: a lua de hoje e a próxima passagem da Estação Espacial. */
export function Tonight({ city, forecast, now }: { city: City; forecast: Forecast; now: number }) {
  const { data: passes } = useQuery({
    queryKey: ["passes", roundCoordinate(city.latitude), roundCoordinate(city.longitude)],
    queryFn: ({ signal }) => fetchPasses(city, signal),
    staleTime: 3 * 3_600_000
  });
  const [finding, setFinding] = useState<Aim>();
  const moon = moonAt(now);
  const next = passes?.find((pass) => Date.parse(pass.ends) > now);

  return (
    <section className="tonight">
      <h2>No céu</h2>
      <div>
        <svg viewBox="-20 -20 40 40" aria-hidden="true">
          <circle r="18" fill="#fff0c4" opacity=".16" />
          <path d={moonPath(moon, city.latitude < 0, 18)} fill="#fff0c4" />
        </svg>
        <p>
          <b>{moon.name}</b>
          {Math.round(moon.lit * 100)}% iluminada
        </p>
      </div>
      {passes && (
        <div>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M2 6h5v12H2zM17 6h5v12h-5zM2 12h5M17 12h5M7 12h10M10 9h4v6h-4z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          <p>
            <b>Estação Espacial</b>
            {next
              ? passSentence(next, forecast, now)
              : "Nenhuma passagem boa de ver nos próximos 5 dias."}
          </p>
        </div>
      )}
      <button type="button" className="more-button" onClick={() => void askForSensor().then(setFinding)}>
        Aponte o celular para o céu
      </button>
      {finding && (
        <Suspense fallback={null}>
          <SkyFinder city={city} aim={finding} onClose={() => setFinding(undefined)} />
        </Suspense>
      )}
    </section>
  );
}
