import { useState } from "react";

/** A foto de um lugar. Se não abrir, fica o fundo colorido de quem a mostra. */
export function Photo({ src, sharp }: { src?: string; sharp?: boolean }) {
  // As do YouTube também existem em tamanho maior, para a foto grande do alto.
  const large = sharp ? src?.replace("/mqdefault.jpg", "/hq720.jpg") : src;
  const [failed, setFailed] = useState<string>();
  const shown = failed === large ? src : large;
  if (!shown || failed === src) return null;
  return <img key={shown} src={shown} alt="" loading="lazy" decoding="async" referrerPolicy="strict-origin-when-cross-origin" onError={() => setFailed(shown)} />;
}
