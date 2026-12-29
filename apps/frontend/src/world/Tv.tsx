import { ReactNode, useEffect, useRef, useState } from "react";
import { placeOf, TvChannel } from "../lib/tv";
import { toneOf } from "../lib/tones";
import { BackButton } from "./BackButton";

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

const PAGE = 40;

interface PanelProps {
  channels?: TvChannel[];
  failed: boolean;
  search: string;
  onSearch: (search: string) => void;
  /** O canal sintonizado, mesmo com a TV desligada. */
  channel?: TvChannel;
  watching: boolean;
  onTune: (channel: TvChannel, watch?: boolean) => void;
  onOff: () => void;
  onSurprise: () => void;
  filters: ReactNode;
}

/** Uma televisão, o controle remoto e, abaixo, todos os canais. */
export function TvPanel({ channels, failed, search, onSearch, channel, watching, onTune, onOff, onSurprise, filters }: PanelProps) {
  const [shown, setShown] = useState(PAGE);
  const step = (by: number) => {
    if (!channels?.length) return;
    const at = channels.findIndex(({ id }) => id === channel?.id);
    onTune(channels[(at + by + channels.length) % channels.length]!);
  };
  return (
    <>
      {channel && watching ? (
        <TvPlayer key={channel.id} channel={channel} />
      ) : (
        <div key={channel?.id} className="tv-set" style={toneOf(channel?.name ?? "")}>
          <h2>{channel?.name ?? (failed ? "Sem sinal agora" : "Sintonizando…")}</h2>
          {channel && (
            <p>
              <span>{placeOf(channel)}</span>
              <span>{channel.language && `Em ${channel.language}`}</span>
            </p>
          )}
        </div>
      )}
      {channel && watching && (
        <p className="tv-now">
          <b>{channel.name}</b> {placeOf(channel)}.{" "}
          <a href={channel.url} target="_blank" rel="noopener noreferrer">
            Site oficial
          </a>
        </p>
      )}
      <div className="remote">
        <button type="button" aria-label="Canal anterior" onClick={() => step(-1)} disabled={!channels?.length}>
          <svg className="line-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" className="remote-main" disabled={!channel} onClick={() => (watching ? onOff() : channel && onTune(channel, true))}>
          {watching ? "Desligar" : "Assistir"}
        </button>
        <button type="button" aria-label="Próximo canal" onClick={() => step(1)} disabled={!channels?.length}>
          <svg className="line-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <button type="button" className="wide-button" onClick={onSurprise} disabled={!channels?.length}>
        Me surpreenda
      </button>
      <input
        type="search"
        className="tv-search"
        placeholder="Buscar canal, país ou língua"
        aria-label="Buscar canal, país ou língua"
        value={search}
        onChange={(event) => {
          setShown(PAGE);
          onSearch(event.target.value);
        }}
      />
      {filters}
      {channels && <h2 className="shelf-title">{channels.length === 0 ? "Nenhum canal encontrado" : `${channels.length} ${channels.length === 1 ? "canal" : "canais"}`}</h2>}
      <div className="picture-grid">
        {channels?.slice(0, shown).map((option) => (
          <button key={option.id} type="button" className="channel" aria-pressed={option.id === channel?.id} style={toneOf(option.name)} onClick={() => onTune(option, true)}>
            {option.name}
            <small>{placeOf(option)}</small>
          </button>
        ))}
      </div>
      {channels && channels.length > shown && (
        <button type="button" className="wide-button" onClick={() => setShown(shown + PAGE)}>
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
