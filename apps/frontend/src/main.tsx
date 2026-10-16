import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import ReactDOM from "react-dom/client";
import "maplibre-gl/dist/maplibre-gl.css";
import { App } from "./App";
import "./index.css";
import { restoreSharedViewFromUrl } from "./utils/shareView";

restoreSharedViewFromUrl();
installTerraRadarFavicon();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      gcTime: 10 * 60_000
    }
  }
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
);

function installTerraRadarFavicon() {
  const logo = new Image();
  logo.src = "/terraradar.png";
  logo.addEventListener("load", () => {
    const canvas = document.createElement("canvas");
    const faviconSize = 128;
    canvas.width = faviconSize;
    canvas.height = faviconSize;
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const cropSize = logo.naturalHeight * 0.64;
    const sourceX = (logo.naturalWidth - cropSize) / 2;
    const sourceY = logo.naturalHeight * 0.02;
    context.drawImage(logo, sourceX, sourceY, cropSize, cropSize, 0, 0, faviconSize, faviconSize);

    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (favicon) {
      favicon.href = canvas.toDataURL("image/png");
      favicon.sizes = `${faviconSize}x${faviconSize}`;
    }
  });
}
