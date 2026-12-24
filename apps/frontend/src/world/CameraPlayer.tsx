import { useEffect, useRef, useState } from "react";
import { Camera } from "../lib/cameras";

const YOUTUBE = "https://www.youtube-nocookie.com";

/** O vídeo da câmera. Avisa quando a transmissão do YouTube saiu do ar, em vez de deixar uma tela preta. */
export function CameraPlayer({ camera }: { camera: Camera }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE || event.source !== ref.current?.contentWindow || typeof event.data !== "string") return;
      try {
        if ((JSON.parse(event.data) as { event?: string }).event === "onError") setOffline(true);
      } catch {
        // Mensagem que não é do player.
      }
    };
    addEventListener("message", listen);
    return () => removeEventListener("message", listen);
  }, []);

  return (
    <div className="camera-player">
      {offline ? (
        <p role="status">Esta câmera está fora do ar agora.</p>
      ) : (
        <iframe
          ref={ref}
          src={camera.player}
          title={`${camera.title}, ${camera.place}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => ref.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*")}
        />
      )}
    </div>
  );
}
