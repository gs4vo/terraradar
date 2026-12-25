import { useEffect, useRef, useState } from "react";
import { placeOf, TvChannel } from "../lib/tv";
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

const PAGE = 60;

interface ListProps {
  channels?: TvChannel[];
  failed: boolean;
  search: string;
  onSearch: (search: string) => void;
  onPick: (channel: TvChannel) => void;
}

export function TvList({ channels, failed, search, onSearch, onPick }: ListProps) {
  const [shown, setShown] = useState(PAGE);
  return (
    <>
      <input
        type="search"
        className="tv-search"
        placeholder="Buscar país, canal ou língua"
        aria-label="Buscar país, canal ou língua"
        value={search}
        onChange={(event) => {
          setShown(PAGE);
          onSearch(event.target.value);
        }}
      />
      {!channels && (
        <p className="empty" role="status">
          {failed ? "Não foi possível buscar os canais agora." : "Buscando os canais…"}
        </p>
      )}
      {channels?.length === 0 && <p className="empty">Nenhum canal encontrado.</p>}
      <ul className="events">
        {channels?.slice(0, shown).map((channel) => (
          <li key={channel.id}>
            <button type="button" onClick={() => onPick(channel)}>
              <TvBadge />
              <span>
                <b>{channel.name}</b>
                <small>{placeOf(channel)}</small>
                {channel.language && <small>Em {channel.language}</small>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {channels && channels.length > shown && (
        <button type="button" className="pill quiet tv-more" onClick={() => setShown(shown + PAGE)}>
          Ver mais canais
        </button>
      )}
      <p className="note">
        Canais que as emissoras abrem de graça na internet. O sinal vem direto delas, e alguns ficam fechados fora do país de origem. O Terra
        Radar não tem ligação com nenhuma.
      </p>
    </>
  );
}

interface DetailProps {
  channel: TvChannel;
  backLabel?: string;
  onBack: () => void;
  /** Outro canal do mesmo país, quando há. */
  onNext?: () => void;
}

export function TvDetail({ channel, backLabel = "Todos os canais", onBack, onNext }: DetailProps) {
  return (
    <div className="event-detail camera-detail">
      <BackButton onBack={onBack} label={backLabel} />
      <TvPlayer key={channel.id} channel={channel} />
      <h2>{channel.name}</h2>
      <p>{placeOf(channel)}</p>
      {channel.language && <p>Em {channel.language}.</p>}
      {onNext && (
        <button type="button" className="pill quiet tv-more" onClick={onNext}>
          Outro canal deste país
        </button>
      )}
      <a href={channel.url} target="_blank" rel="noopener noreferrer">
        Site oficial
      </a>
    </div>
  );
}
