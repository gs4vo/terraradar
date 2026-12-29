import { lazy, Suspense, useEffect, useState } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import NewsView from "./news/NewsView";
import { navigate, pathOf, Route, useRoute } from "./lib/router";
import PrivacyView from "./PrivacyView";
import { Waves } from "./Waves";
import WeatherView from "./weather/WeatherView";

// O mapa pesa bem mais que o resto: só baixa para quem abre o Mundo.
const WorldView = lazy(() => import("./world/WorldView"));

const TABS = { clima: "Clima", mundo: "Mundo", noticias: "Notícias" } as const;

const TITLES: Record<Route, string> = {
  clima: "Terra Radar: clima e previsão",
  mundo: "Terra Radar: o mundo agora",
  noticias: "Terra Radar: notícias do mundo",
  privacidade: "Terra Radar: privacidade"
};

export function App() {
  const route = useRoute();
  const [worldOpened, setWorldOpened] = useState(route === "mundo");
  if (route === "mundo" && !worldOpened) setWorldOpened(true);
  const [newsOpened, setNewsOpened] = useState(route === "noticias");
  if (route === "noticias" && !newsOpened) setNewsOpened(true);

  useEffect(() => {
    document.title = TITLES[route];
    if (route !== "clima") {
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", route === "mundo" ? "#03050a" : "#14163f");
    }
  }, [route]);

  // As telas ficam montadas: trocar de aba não perde a posição nem recarrega nada.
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
      {newsOpened && (
        <ErrorBoundary>
          <NewsView hidden={route !== "noticias"} />
        </ErrorBoundary>
      )}
      {route === "privacidade" && <PrivacyView />}
      <Waves />
      <nav className="tabs" aria-label="Telas">
        {(["clima", "mundo", "noticias"] as const).map((target) => (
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
            {TABS[target]}
          </a>
        ))}
      </nav>
    </>
  );
}
