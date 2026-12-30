import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchLaunches } from "../../lib/api";
import { Camera, CAMERAS, youtubePlayer } from "../../lib/cameras";
import { pushSupport, remindLaunch, useNotifications } from "../../lib/notifications";
import { mapPoint } from "../../lib/planet";
import { bySite, countdown, isDone, Launch, launchWhen, onAir, padCameras, sortLaunches, statusText } from "../../lib/space";
import { City } from "../../lib/types";
import { BackButton } from "../BackButton";
import { CameraPlayer } from "../CameraPlayer";
import { Photo } from "../Photo";
import { Badge } from "./Badge";
import { SpaceProps } from "./live";

function Countdown({ launch }: { launch: Launch }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const parts = countdown(launch, now);
  if (!parts) return null;
  return (
    <p className="countdown" role="timer" aria-label="Tempo até o foguete subir">
      {parts.map(([value, unit]) => (
        <span key={unit}>
          <b>{String(value).padStart(2, "0")}</b>
          {value === 1 && unit !== "min" && unit !== "seg" ? unit.slice(0, -1) : unit}
        </span>
      ))}
    </p>
  );
}

function Reminder({ launch, city, known }: { launch: Launch; city: City; known: string[] }) {
  const [support] = useState(pushSupport);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const on = useNotifications()?.launches?.includes(launch.id) ?? false;
  if (support === "none" || isDone(launch) || launch.status === "flying") return null;
  if (support === "install") {
    return <p className="note">Para receber o lembrete no iPhone, toque em Compartilhar, depois em “Adicionar à Tela de Início”, e abra o Terra Radar por lá.</p>;
  }
  const change = async () => {
    setBusy(true);
    setProblem("");
    try {
      await remindLaunch(launch.id, !on, city, known);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="wide-button" aria-pressed={on} disabled={busy} onClick={() => void change()}>
        {busy ? "Só um instante…" : on ? "Lembrete ligado. Toque para desligar" : "Me chame na hora"}
      </button>
      {problem ? <p role="alert">{problem}</p> : <p className="note">{on ? "Avisamos" : "Você recebe um aviso"} uns 10 minutos antes de subir, e também se o horário mudar.</p>}
    </>
  );
}

function Detail({ launch, now, city, known, onPick }: { launch: Launch; known: string[] } & Pick<SpaceProps, "now" | "city" | "onPick">) {
  const [watching, setWatching] = useState<Camera>();
  const cameras = padCameras(launch, CAMERAS);
  const live = onAir(launch, now);
  const official: Camera | undefined = live ? { ...mapPoint(launch, launch.video!, launch.rocket, "rocket"), place: launch.place, player: youtubePlayer(launch.video!) } : undefined;
  const screen = watching ?? official;
  const status = statusText(launch);
  return (
    <div className="event-detail">
      <BackButton onBack={() => onPick()} label="Todos os foguetes" />
      {screen && <CameraPlayer key={screen.player} camera={screen} />}
      <div className="event-title">
        <Badge kind="rocket" />
        <div>
          <h2>{launch.rocket}</h2>
          <p>{launchWhen(launch, now)}</p>
        </div>
      </div>
      <Countdown launch={launch} />
      {status && <p className="launch-status">{status}.</p>}
      <Reminder launch={launch} city={city} known={known} />
      <dl className="facts">
        <div>
          <dt>O que leva</dt>
          <dd>{launch.about}</dd>
        </div>
        <div>
          <dt>De onde</dt>
          <dd>{launch.place}</dd>
        </div>
        {launch.mission && (
          <div>
            <dt>Missão</dt>
            <dd>{launch.mission}</dd>
          </div>
        )}
        {launch.company && (
          <div>
            <dt>Quem lança</dt>
            <dd>{launch.company}</dd>
          </div>
        )}
      </dl>
      {cameras.length > 0 && (
        <>
          <h3 className="shelf-title">A base ao vivo</h3>
          <div className="picture-grid captioned">
            {cameras.map((camera) => (
              <button
                key={camera.id}
                type="button"
                className="mini"
                aria-pressed={screen === camera}
                onClick={(event) => {
                  setWatching(camera);
                  event.currentTarget.closest(".sheet-body")?.scrollTo(0, 0);
                }}
              >
                <Photo src={camera.photo} />
                <span>
                  {camera.title}
                  <small>{camera.credit}</small>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {!live && !isDone(launch) && <p>{launch.video ? "A transmissão oficial aparece aqui 45 minutos antes." : "Se houver transmissão oficial no YouTube, ela aparece aqui 45 minutos antes."}</p>}
      <p className="note">Foguetes atrasam muito, às vezes nos últimos segundos. Horários do Launch Library, do The Space Devs.</p>
    </div>
  );
}

export function Rockets({ picked, now, city, onPick, onPoints }: SpaceProps) {
  const { data, isError } = useQuery({
    queryKey: ["launches"],
    queryFn: ({ signal }) => fetchLaunches(signal),
    staleTime: 60_000,
    refetchInterval: 2 * 60_000
  });
  const launches = useMemo(() => sortLaunches(data ?? []), [data]);
  useEffect(() => onPoints(bySite(launches, picked).map((launch) => mapPoint(launch, launch.id, `${launch.rocket}, ${launch.place}`, "rocket"))), [launches, picked, onPoints]);

  const launch = launches.find(({ id }) => id === picked);
  // Quem chega por um aviso escolheu o foguete antes de a lista existir: o globo só pode ir até lá agora.
  const linked = useRef(launch ? undefined : picked);
  useEffect(() => {
    if (!launch || linked.current !== launch.id) return;
    linked.current = undefined;
    onPick(launch.id, launch);
  }, [launch, onPick]);

  if (!data) {
    return (
      <p className="empty" role="status">
        {isError ? "A lista de foguetes não respondeu agora. Tente de novo daqui a pouco." : "Buscando os próximos foguetes…"}
      </p>
    );
  }
  if (launch) return <Detail key={launch.id} launch={launch} now={now} city={city} known={launches.map(({ id }) => id)} onPick={onPick} />;
  if (launches.length === 0) return <p className="empty">Nenhum lançamento marcado agora.</p>;
  const [first, ...rest] = launches as [Launch, ...Launch[]];
  return (
    <>
      {picked && (
        <>
          <BackButton onBack={() => onPick()} label="Voltar para Espaço" />
          <p>Este foguete já subiu ou saiu da lista. Estes são os próximos:</p>
        </>
      )}
      <button type="button" className="launch-hero" onClick={() => onPick(first.id, first)}>
        <small>Próximo a subir</small>
        <b>{first.rocket}</b>
        <span>{first.about}</span>
        <Countdown launch={first} />
        <small>
          {launchWhen(first, now)}. {first.place}.
        </small>
      </button>
      <ul className="events">
        {rest.map((option) => (
          <li key={option.id}>
            <button type="button" onClick={() => onPick(option.id, option)}>
              <Badge kind="rocket" />
              <span>
                <b>{option.rocket}</b>
                <small>{option.about}</small>
                <small>{isDone(option) ? statusText(option) : launchWhen(option, now)}. {option.place}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="note">Horários no relógio do seu aparelho. Dados do Launch Library, do The Space Devs.</p>
    </>
  );
}
