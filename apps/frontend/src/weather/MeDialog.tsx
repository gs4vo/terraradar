import { useEffect, useRef, useState } from "react";
import { currentMe, saveMe } from "../lib/me";
import { prefersReducedMotion } from "../lib/math";
import { drawMe, Me, ME_OPTIONS, NEW_ME } from "../scene/me";

const HAIR_STYLES = [
  ["short", "Curto"],
  ["long", "Longo"],
  ["curly", "Cacheado"],
  ["bald", "Sem cabelo"]
] as const;
const PETS = [
  ["dog", "Cachorro"],
  ["cat", "Gato"],
  ["none", "Nenhum"]
] as const;

/** O personagem andando, do tamanho que o CSS pedir. */
export function MePicture({ me }: { me: Me }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const density = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * density;
    canvas.height = canvas.clientHeight * density;
    const g = canvas.getContext("2d")!;
    const scale = canvas.height / 28;
    const middle = me.pet === "none" ? 0 : 7.5;
    let frame = 0;
    const draw = (now: number) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(scale, 0, 0, scale, canvas.width / 2 - middle * scale, canvas.height - 3 * scale);
      drawMe(g, me, { seconds: now / 1000, direction: 1, wet: false, shade: (color) => color });
      if (!prefersReducedMotion()) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [me]);
  return <canvas ref={ref} className="me-picture" aria-hidden="true" />;
}

function Colors({ title, options, value, onPick }: { title: string; options: readonly string[]; value: string; onPick: (color: string) => void }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="swatches">
        {options.map((color, index) => (
          <button key={color} type="button" aria-label={`Cor ${index + 1}`} aria-pressed={color === value} style={{ background: color }} onClick={() => onPick(color)} />
        ))}
      </div>
    </fieldset>
  );
}

function Kinds<T extends string>({ title, options, value, onPick }: { title: string; options: ReadonlyArray<readonly [T, string]>; value: T; onPick: (kind: T) => void }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="kinds">
        {options.map(([kind, label]) => (
          <button key={kind} type="button" aria-pressed={kind === value} onClick={() => onPick(kind)}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function MeDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [existing] = useState(currentMe);
  const [me, setMe] = useState<Me>(existing ?? NEW_ME);
  const change = (part: Partial<Me>) => setMe((current) => ({ ...current, ...part }));

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const finish = (next: Me | undefined) => {
    saveMe(next);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="city-dialog me-dialog"
      aria-labelledby="me-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialogRef.current && onClose()}
    >
      <div className="city-dialog-content">
        <header>
          <h2 id="me-title">Você na cidade</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <MePicture me={me} />
        <div className="me-options">
          <Colors title="Pele" options={ME_OPTIONS.skin} value={me.skin} onPick={(skin) => change({ skin })} />
          <Kinds title="Cabelo" options={HAIR_STYLES} value={me.hairStyle} onPick={(hairStyle) => change({ hairStyle })} />
          {me.hairStyle !== "bald" && <Colors title="Cor do cabelo" options={ME_OPTIONS.hair} value={me.hair} onPick={(hair) => change({ hair })} />}
          <Colors title="Camisa" options={ME_OPTIONS.shirt} value={me.shirt} onPick={(shirt) => change({ shirt })} />
          <Kinds title="Bicho" options={PETS} value={me.pet} onPick={(pet) => change({ pet })} />
          {me.pet !== "none" && <Colors title="Cor do bicho" options={ME_OPTIONS.fur} value={me.fur} onPick={(fur) => change({ fur })} />}
          <Colors title="Carro" options={ME_OPTIONS.car} value={me.car} onPick={(car) => change({ car })} />
        </div>
        <div className="buttons">
          <button type="button" className="pill" onClick={() => finish(me)}>
            {existing ? "Salvar" : "Entrar na cidade"}
          </button>
          {existing && (
            <button type="button" className="pill quiet" onClick={() => finish(undefined)}>
              Sair da cidade
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
