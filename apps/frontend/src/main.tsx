import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/figtree";
import { App } from "./App";
import "./styles/base.css";
import "./styles/weather.css";
import "./styles/alerts.css";
import "./styles/world.css";
import "./styles/extras.css";
import "./styles/scenery.css";
import "./styles/news.css";

const RELOADED_AT = "terraradar:reloaded-at";

// Depois de uma atualização do site, uma aba antiga pede arquivos que não existem mais: recarrega uma vez.
addEventListener("vite:preloadError", (event) => {
  if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) > 60_000) {
    event.preventDefault();
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    location.reload();
  }
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => undefined));
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, refetchOnWindowFocus: true, networkMode: "always" } }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);
