import { useSyncExternalStore } from "react";

export type Route = "clima" | "mundo" | "privacidade";

const PATHS: Record<Route, string> = { clima: "/", mundo: "/mundo", privacidade: "/privacidade" };

const readRoute = (): Route => {
  const path = location.pathname.replace(/\/+$/, "");
  return path === PATHS.mundo ? "mundo" : path === PATHS.privacidade ? "privacidade" : "clima";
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
