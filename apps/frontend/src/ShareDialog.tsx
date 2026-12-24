import { useEffect, useRef, useState } from "react";

interface Props {
  title: string;
  /** Descrição da imagem para quem não a vê. */
  alt: string;
  waiting: string;
  /** Só a primeira versão conta: atualizações dos dados não refazem a imagem. */
  make: () => Promise<Blob>;
  onClose: () => void;
}

export function ShareDialog({ title, alt, waiting, make, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [create] = useState(() => make);
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    let url: string | undefined;
    let active = true;
    create()
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setImage({ file: new File([blob], "terra-radar.jpg", { type: blob.type }), url });
      })
      .catch((error: unknown) => {
        console.warn("Imagem:", error);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [create]);

  const canShare = image && navigator.canShare?.({ files: [image.file] });
  const share = () => {
    // Fechar a janela de compartilhar também chega aqui como erro: não há o que mostrar.
    navigator.share({ files: [image!.file] }).catch(() => undefined);
  };

  return (
    <dialog
      ref={dialogRef}
      className="city-dialog share-dialog"
      aria-labelledby="share-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialogRef.current && onClose()}
    >
      <div className="city-dialog-content">
        <header>
          <h2 id="share-title">{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="share-preview">
          {image ? (
            <img src={image.url} alt={alt} />
          ) : (
            <p role="status">{failed ? "Não foi possível criar a imagem neste navegador." : waiting}</p>
          )}
        </div>
        {image && (
          <div className="buttons">
            {canShare && (
              <button type="button" className="pill" onClick={share}>
                Compartilhar
              </button>
            )}
            <a className={canShare ? "pill quiet" : "pill"} href={image.url} download="terra-radar.jpg">
              Baixar imagem
            </a>
          </div>
        )}
      </div>
    </dialog>
  );
}
