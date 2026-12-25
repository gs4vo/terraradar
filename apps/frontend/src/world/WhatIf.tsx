import { areaKm2, coverSentence, DisasterShape, moveOutline, sizeSentence } from "../lib/shapes";
import { Place } from "../lib/sphere";
import { City } from "../lib/types";
import { KINDS } from "../lib/worldEvents";
import { BackButton } from "./BackButton";

const WHAT = {
  storm: "Área com vento acima de 60 km/h na última medição. O desenho tem degraus porque o vento é medido em quatro partes do ciclone.",
  flood: "Área atingida pela enchente, estimada por computador.",
  fire: "Área atingida pelo fogo, vista por satélite."
};

function ShapeBadge({ kind }: { kind: DisasterShape["kind"] }) {
  return (
    <span className="badge" style={{ background: KINDS[kind].color }} aria-hidden="true">
      <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: KINDS[kind].symbol }} />
    </span>
  );
}

export function ShapeList({ shapes, failed, city, onPick }: { shapes?: DisasterShape[]; failed: boolean; city: City; onPick: (shape: DisasterShape) => void }) {
  return (
    <>
      <p className="what-if-intro">Escolha um desastre que está acontecendo agora e veja o tamanho dele em cima de {city.name}.</p>
      {!shapes && (
        <p className="empty" role="status">
          {failed ? "Não foi possível buscar os contornos agora. Tente de novo daqui a pouco." : "Buscando os contornos…"}
        </p>
      )}
      <ul className="events">
        {shapes?.map((shape) => (
          <li key={shape.id}>
            <button type="button" onClick={() => onPick(shape)}>
              <ShapeBadge kind={shape.kind} />
              <span>
                <b>{shape.title}</b>
                {shape.place && <small>{shape.place}</small>}
                <small>{(Math.round(areaKm2(shape.outline) / 10) * 10).toLocaleString("pt-BR")} km²</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="note">Contornos reais do GDACS (ONU e Comissão Europeia).</p>
    </>
  );
}

interface DetailProps {
  shape: DisasterShape;
  at: Place;
  city: City;
  backLabel?: string;
  onBack: () => void;
  onShare: () => void;
}

export function ShapeDetail({ shape, at, city, backLabel = "Escolher outro", onBack, onShare }: DetailProps) {
  return (
    <div className="event-detail">
      <BackButton onBack={onBack} label={backLabel} />
      <div className="event-title">
        <ShapeBadge kind={shape.kind} />
        <div>
          <h2>{shape.title}</h2>
          {shape.place && <p>Está acontecendo em: {shape.place}</p>}
        </div>
      </div>
      <p className="what-if-cover">{coverSentence(moveOutline(shape.outline, at), city)}</p>
      <button type="button" className="pill" onClick={onShare}>
        Compartilhar
      </button>
      <p>
        {sizeSentence(areaKm2(shape.outline))} {WHAT[shape.kind]}
      </p>
      <p>É só uma comparação de tamanho, não uma previsão. Arraste a mancha no mapa para outro lugar.</p>
      <a href={shape.url} target="_blank" rel="noopener noreferrer">
        Ver na fonte (GDACS)
      </a>
    </div>
  );
}
