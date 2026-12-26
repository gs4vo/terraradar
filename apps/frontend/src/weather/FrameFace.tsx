import { useEffect, useRef } from "react";
import { rainSentence, HOURS_SHOWN } from "../lib/forecast";
import { City, Forecast } from "../lib/types";
import { useSlot } from "../lib/useSlot";
import { describe } from "../lib/weatherCode";

const DATE = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** O modo quadro: o celular ou tablet parado na mesa vira um relógio com o tempo. */
export function FrameFace({ city, forecast, onLeave }: { city: City; forecast: Forecast | null; onLeave: () => void }) {
  const now = useSlot(60_000);
  const leaveRef = useRef(onLeave);
  useEffect(() => void (leaveRef.current = onLeave));

  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let active = true;
    let full = false;
    const stayAwake = () => {
      if (document.hidden || !("wakeLock" in navigator)) return;
      navigator.wakeLock
        .request("screen")
        .then((next) => {
          if (active) lock = next;
          else void next.release();
        })
        .catch(() => undefined);
    };
    const leave = () => leaveRef.current();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && leave();
    const onFullscreen = () => {
      if (document.fullscreenElement) full = true;
      else if (full) leave();
    };
    scrollTo({ top: 0, behavior: "auto" });
    stayAwake();
    // O iPhone não tem tela cheia para páginas: lá o quadro ocupa a janela do app.
    document.documentElement.requestFullscreen?.().catch(() => undefined);
    document.addEventListener("visibilitychange", stayAwake);
    document.addEventListener("fullscreenchange", onFullscreen);
    addEventListener("keydown", onKey);
    addEventListener("popstate", leave);
    return () => {
      active = false;
      void lock?.release();
      document.removeEventListener("visibilitychange", stayAwake);
      document.removeEventListener("fullscreenchange", onFullscreen);
      removeEventListener("keydown", onKey);
      removeEventListener("popstate", leave);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  const local = new Date(now + (forecast?.utcOffsetSeconds ?? -new Date().getTimezoneOffset() * 60) * 1000);
  return (
    <div className="frame-face">
      <button type="button" className="frame-leave" onClick={onLeave}>
        Sair do quadro
      </button>
      <p className="frame-clock">{local.toISOString().slice(11, 16)}</p>
      <p className="frame-date">{DATE.format(local)}</p>
      {forecast && (
        <>
          <p className="frame-weather">
            <b>{Math.round(forecast.now.temperature)}°</b> {describe(forecast.now.code).label} em {city.name}
          </p>
          <p className="frame-rain">{rainSentence(forecast.hours.slice(0, HOURS_SHOWN), forecast.now)}</p>
        </>
      )}
    </div>
  );
}
