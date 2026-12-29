import { CSSProperties, ReactNode, useCallback, useEffect, useRef } from "react";
import { clamp } from "../lib/math";
import { briefHeight, halfHeight, isWide, PEEK_HEIGHT, SheetState } from "./panel";

const STATES: SheetState[] = ["full", "half", "peek"];
const PLACE_STATES: SheetState[] = ["full", "brief", "peek"];
const NEXT: Record<SheetState, SheetState> = { peek: "half", brief: "full", half: "full", full: "peek" };

interface Props {
  state: SheetState;
  /** Para no meio mais embaixo, na ficha de um lugar. */
  brief?: boolean;
  onState: (state: SheetState) => void;
  header?: ReactNode;
  /** Faixa que passa para os lados e também puxa o painel. */
  lead?: ReactNode;
  /** Cor de quem está aberto, que ilumina o alto do painel. */
  color?: string;
  children: ReactNode;
}

/** No celular, painel que sobe com o dedo; em telas largas, coluna fixa à esquerda. */
export function Sheet({ state, brief = false, onState, header, lead, color, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; offset: number; moved: number; time: number }>(undefined);
  const suppressClick = useRef(false);

  const offsetOf = useCallback((target: SheetState) => {
    const sheet = ref.current!;
    const available = sheet.parentElement!.clientHeight;
    if (target === "full") return 0;
    return sheet.offsetHeight - (target === "half" ? halfHeight(available) : target === "brief" ? briefHeight(available) : PEEK_HEIGHT);
  }, []);

  useEffect(() => {
    const settle = () => {
      const sheet = ref.current!;
      sheet.style.transition = "";
      sheet.style.transform = isWide() ? "" : `translateY(${offsetOf(state)}px)`;
      // O pedaço que fica abaixo da tela vira folga no fim da lista: dá para rolar até o último item sem abrir tudo.
      sheet.style.setProperty("--below", isWide() ? "0px" : `${offsetOf(state)}px`);
    };
    settle();
    const observer = new ResizeObserver(settle);
    observer.observe(ref.current!.parentElement!);
    return () => observer.disconnect();
  }, [state, offsetOf]);

  const move = (event: React.PointerEvent) => {
    if (!drag.current) return;
    drag.current.moved = event.clientY - drag.current.y;
    if (Math.abs(drag.current.moved) <= 4) return;
    const sheet = ref.current!;
    if (!suppressClick.current) {
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    sheet.style.transition = "none";
    sheet.style.transform = `translateY(${clamp(drag.current.offset + drag.current.moved, 0, offsetOf("peek"))}px)`;
  };

  const drop = (event: React.PointerEvent) => {
    const current = drag.current;
    drag.current = undefined;
    if (!current || Math.abs(current.moved) <= 4) return;
    const speed = current.moved / Math.max(1, event.timeStamp - current.time);
    const target = current.offset + current.moved + speed * 180;
    const nearest = (brief ? PLACE_STATES : STATES).reduce((best, option) =>
      Math.abs(offsetOf(option) - target) < Math.abs(offsetOf(best) - target) ? option : best
    );
    const sheet = ref.current!;
    sheet.style.transition = "";
    sheet.style.transform = `translateY(${offsetOf(nearest)}px)`;
    onState(nearest);
  };

  const handlers = {
    onPointerDown: (event: React.PointerEvent) => {
      suppressClick.current = false;
      if (isWide() || (event.target as Element).closest(".segmented")) return;
      drag.current = { y: event.clientY, offset: offsetOf(state), moved: 0, time: event.timeStamp };
    },
    onPointerMove: move,
    onPointerUp: drop,
    onPointerCancel: drop,
    // Soltar o painel em cima de um cartão não é tocar nele.
    onClickCapture: (event: React.MouseEvent) => suppressClick.current && event.stopPropagation()
  };

  return (
    <section className="sheet" data-state={state} data-lit={color ? "" : undefined} style={{ "--c": color } as CSSProperties} ref={ref} aria-label="Painel">
      <div className="sheet-grip" {...handlers}>
        <button
          type="button"
          className="sheet-handle"
          aria-label={state === "full" ? "Recolher o painel" : "Abrir o painel"}
          onClick={() => !suppressClick.current && onState(brief && state === "peek" ? "brief" : NEXT[state])}
        />
        {header}
      </div>
      {lead && (
        <div className="sheet-lead" {...handlers}>
          {lead}
        </div>
      )}
      {children}
    </section>
  );
}
