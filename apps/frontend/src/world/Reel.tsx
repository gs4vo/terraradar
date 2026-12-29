import { Children, ReactNode, useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/math";

interface Props {
  className: string;
  label: string;
  /** Qual item fica no meio. */
  index: number;
  onSettle: (index: number) => void;
  children: ReactNode;
}

const REST = 130;

const offsetOf = (reel: HTMLElement, item: HTMLElement) => item.offsetLeft - (reel.clientWidth - item.offsetWidth) / 2;

/** Marca o item que está no meio e diz qual é. */
function middle(reel: HTMLElement): number {
  const items = [...reel.children] as HTMLElement[];
  const left = reel.scrollLeft;
  const best = items.reduce((nearest, item, i) => (Math.abs(offsetOf(reel, item) - left) < Math.abs(offsetOf(reel, items[nearest]!) - left) ? i : nearest), 0);
  items.forEach((item, i) => item.toggleAttribute("data-at", i === best));
  return best;
}

/** Uma faixa que para em um item por vez e avisa qual ficou no meio. */
export function Reel({ className, label, index, onSettle, children }: Props) {
  const ref = useRef<HTMLUListElement>(null);
  const timer = useRef<number>(undefined);
  const placed = useRef(false);

  useEffect(() => {
    const item = ref.current!.children[index] as HTMLElement | undefined;
    if (!item) return;
    ref.current!.scrollTo({ left: offsetOf(ref.current!, item), behavior: placed.current && !prefersReducedMotion() ? "smooth" : "instant" });
    placed.current = true;
    middle(ref.current!);
  }, [index]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ul
      ref={ref}
      className={className}
      aria-label={label}
      onScroll={() => {
        middle(ref.current!);
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          // Escondida, a faixa mede zero e responderia sempre o primeiro.
          if (!ref.current?.clientWidth) return;
          const at = middle(ref.current!);
          if (at !== index) onSettle(at);
        }, REST);
      }}
    >
      {Children.map(children, (child) => (
        <li>{child}</li>
      ))}
    </ul>
  );
}
