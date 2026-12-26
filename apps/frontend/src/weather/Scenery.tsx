import { useState } from "react";
import { useMe } from "../lib/me";
import { LandscapeId } from "../scene/landscapes";
import { SCENERY } from "../scene/scenery";
import { MeDialog, MePicture } from "./MeDialog";

interface Props {
  scenery: LandscapeId;
  onChange: () => void;
  onFrame: () => void;
}

/** Tudo que a pessoa pode fazer com o desenho do topo. */
export function Scenery({ scenery, onChange, onFrame }: Props) {
  const me = useMe();
  const [editing, setEditing] = useState(false);
  return (
    <section className="scenery">
      <h2>Sua paisagem</h2>
      <div className="scenery-row">
        <p>
          <b>O desenho de hoje é {SCENERY[scenery]}</b>
          Muda cada vez que você abre o app. A previsão continua a da sua cidade.
        </p>
        <button type="button" className="pill quiet" onClick={onChange}>
          Trocar
        </button>
      </div>
      <div className="scenery-row">
        {me && <MePicture me={me} />}
        <p>
          <b>{me ? "Você está na cidade" : "Entre na cidade"}</b>
          {me ? "Procure a setinha amarela na rua, lá em cima." : "Monte seu personagem, com bicho e carro, e ande pela rua."}
        </p>
        <button type="button" className={me ? "pill quiet" : "pill"} onClick={() => setEditing(true)}>
          {me ? "Mudar" : "Criar"}
        </button>
      </div>
      <div className="scenery-row">
        <p>
          <b>Modo quadro</b>
          Relógio e tempo em tela cheia, para deixar o aparelho na mesa.
        </p>
        <button type="button" className="pill quiet" onClick={onFrame}>
          Abrir
        </button>
      </div>
      {editing && <MeDialog onClose={() => setEditing(false)} />}
    </section>
  );
}
