import { useEffect, useRef, useState } from "react";
import { LISTED, TvChannel } from "../lib/tv";
import { BackButton } from "./BackButton";
import { TV } from "./WorldMap";

function TvBadge() {
  return (
    <span className="badge" style={{ background: TV.color }} aria-hidden="true">
      <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: TV.symbol }} />
    </span>
  );
}

/** Sem imagem depois deste tempo, o canal conta como fora do ar. */
const PATIENCE = 20_000;

function TvPlayer({ channel }: { channel: TvChannel }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"loading" | "playing" | "failed">("loading");

  useEffect(() => {
    const video = ref.current!;
    let closed = false;
    let close = () => {};
    const fail = () => !closed && setStatus("failed");
    const patience = setTimeout(fail, PATIENCE);
    const playing = () => {
      clearTimeout(patience);
      setStatus("playing");
    };
    const play = () =>
      video.play().catch((error: unknown) => {
        // Sem um toque recente o navegador só deixa começar mudo; o som volta pelo botão do vídeo.
        if (closed || !(error instanceof DOMException) || error.name !== "NotAllowedError") return;
        video.muted = true;
        video.play().catch(() => {});
      });
    video.addEventListener("playing", playing);

    void (async () => {
      const { default: Hls } = await import("hls.js");
      if (closed) return;
      if (Hls.isSupported()) {
        const hls = new Hls({ capLevelToPlayerSize: true });
        close = () => hls.destroy();
        hls.on(Hls.Events.ERROR, (_, { fatal }) => fatal && fail());
        hls.on(Hls.Events.MANIFEST_PARSED, () => void play());
        hls.loadSource(channel.stream);
        hls.attachMedia(video);
      } else {
        // iPhone: o próprio aparelho entende o formato.
        video.addEventListener("error", fail);
        video.src = channel.stream;
        void play();
      }
    })().catch(fail);

    return () => {
      closed = true;
      clearTimeout(patience);
      video.removeEventListener("playing", playing);
      video.removeEventListener("error", fail);
      close();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [channel]);

  return (
    <div className="camera-player tv-player">
      <video ref={ref} controls playsInline hidden={status === "failed"} aria-label={channel.name} />
      {status !== "playing" && <p role="status">{status === "failed" ? "Este canal não abriu agora. Pode estar fora do ar ou fechado para o Brasil." : "Sintonizando…"}</p>}
    </div>
  );
}

export function TvList({ onPick }: { onPick: (channel: TvChannel) => void }) {
  return (
    <>
      <ul className="events">
        {LISTED.map((channel) => (
          <li key={channel.id}>
            <button type="button" onClick={() => onPick(channel)}>
              <TvBadge />
              <span>
                <b>{channel.name}</b>
                <small>{channel.place}</small>
                <small>Em {channel.language}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="note">Canais que as próprias emissoras transmitem de graça na internet. O sinal vem direto delas. O Terra Radar não tem ligação com nenhuma.</p>
    </>
  );
}

export function TvDetail({ channel, onBack }: { channel: TvChannel; onBack: () => void }) {
  return (
    <div className="event-detail camera-detail">
      <BackButton onBack={onBack} label="Todos os canais" />
      <TvPlayer key={channel.id} channel={channel} />
      <h2>{channel.name}</h2>
      <p>{channel.place}</p>
      <p>Em {channel.language}.</p>
      <a href={channel.url} target="_blank" rel="noopener noreferrer">
        Site oficial
      </a>
    </div>
  );
}
