import { useSyncExternalStore } from "react";

export type Route = "clima" | "mundo" | "noticias" | "privacidade";

const PATHS: Record<Route, string> = { clima: "/", mundo: "/mundo", noticias: "/noticias", privacidade: "/privacidade" };

const readRoute = (): Route => {
  const path = location.pathname.replace(/\/+$/, "");
  return (Object.keys(PATHS) as Route[]).find((route) => PATHS[route] === path) ?? "clima";
};

const subscribe = (notify: () => void) => {
  addEventListener("popstate", notify);
  return () => removeEventListener("popstate", notify);
};

export const useRoute = () => useSyncExternalStore(subscribe, readRoute);
export const pathOf = (route: Route) => PATHS[route];

export function navigate(route: Route): void {
  if (route === readRoute()) return;
  history.pushState(null, "", PATHS[route]);
  dispatchEvent(new PopStateEvent("popstate"));
  scrollTo(0, 0);
}
