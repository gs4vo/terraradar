import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { fetchCamerasNear, fetchTopCameras } from "../lib/api";
import { Camera, CAMERAS } from "../lib/cameras";
import { nearby } from "../lib/nearby";
import { WorldEvent } from "../lib/types";
import { toneOf } from "../lib/tones";
import { WindyCredit } from "./Cameras";
import { Photo } from "./Photo";

const FEW = 3;
const MANY = 20;

/** As câmeras em volta de um evento. Sem nenhuma, não ocupa espaço. */
export function NearbyCameras({ event, onPick }: { event: WorldEvent; onPick: (camera: Camera) => void }) {
  const [open, setOpen] = useState(false);
  // Os avisos são do Brasil e podem cobrir estados inteiros: vale a lista do país.
  const { data } = useQuery({
    queryKey: event.area ? ["topCameras", "BR"] : ["camerasNear", event.latitude, event.longitude],
    queryFn: ({ signal }) => (event.area ? fetchTopCameras("BR", signal) : fetchCamerasNear(event, signal)),
    staleTime: 10 * 60_000
  });
  const found = useMemo(() => nearby(event, [...CAMERAS, ...(data ?? [])]).slice(0, MANY), [event, data]);
  if (found.length === 0) return null;

  return (
    <section className="nearby">
      <h3>{event.area ? "Câmeras na área do aviso" : "Câmeras por perto"}</h3>
      <ul className="events">
        {(open ? found : found.slice(0, FEW)).map(({ camera, km }) => (
          <li key={camera.id}>
            <button type="button" onClick={() => onPick(camera)}>
              <span className="thumb" style={toneOf(camera.title)}>
                <Photo src={camera.photo} />
              </span>
              <span>
                <b>{camera.title}</b>
                <small>
                  {camera.live ? "Ao vivo" : "Fotos ao longo do dia"}
                  {km === undefined ? `, ${camera.place}` : km < 1 ? ", a menos de 1 km daqui" : `, a ${Math.round(km)} km daqui`}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!open && found.length > FEW && (
        <button type="button" className="pill quiet" onClick={() => setOpen(true)}>
          Ver mais {found.length - FEW}
        </button>
      )}
      {found.some(({ camera }) => camera.id.startsWith("windy-")) && <WindyCredit />}
    </section>
  );
}
