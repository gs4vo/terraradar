import { lazy, Suspense, useEffect, useState } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { navigate, pathOf, Route, useRoute } from "./lib/router";
import PrivacyView from "./PrivacyView";
import { Waves } from "./Waves";
import WeatherView from "./weather/WeatherView";

// O mapa pesa bem mais que o resto: só baixa para quem abre o Mundo.
const WorldView = lazy(() => import("./world/WorldView"));

const TITLES: Record<Route, string> = {
  clima: "Terra Radar: clima e previsão",
  mundo: "Terra Radar: o mundo agora",
  privacidade: "Terra Radar: privacidade"
};

export function App() {
  const route = useRoute();
  const [worldOpened, setWorldOpened] = useState(route === "mundo");
  if (route === "mundo" && !worldOpened) setWorldOpened(true);

  useEffect(() => {
    document.title = TITLES[route];
    if (route !== "clima") {
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#14163f");
    }
  }, [route]);

  // As duas telas ficam montadas: trocar de aba não perde a posição nem recarrega nada.
  return (
    <>
      <WeatherView hidden={route !== "clima"} />
      {worldOpened && (
        <div hidden={route !== "mundo"}>
          <ErrorBoundary>
            <Suspense fallback={<main className="world"><p className="world-status">Carregando o mapa…</p></main>}>
              <WorldView hidden={route !== "mundo"} />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
      {route === "privacidade" && <PrivacyView />}
      <Waves />
      <nav className="tabs" aria-label="Telas">
        {(["clima", "mundo"] as const).map((target) => (
          <a
            key={target}
            href={pathOf(target)}
            aria-current={route === target ? "page" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              navigate(target);
            }}
          >
            {target === "clima" ? "Clima" : "Mundo"}
          </a>
        ))}
      </nav>
    </>
  );
}
