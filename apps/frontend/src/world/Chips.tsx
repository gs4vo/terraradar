import { ReactNode } from "react";

const ICONS = {
  live: "M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8 8a5.7 5.7 0 0 0 0 8M16 8a5.7 5.7 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14",
  weather: "M7 18a4.5 4.5 0 0 1 .5-9A5.5 5.5 0 0 1 18 11a3.5 3.5 0 0 1 0 7z",
  camera: "M3 8.5A1.5 1.5 0 0 1 4.5 7H13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 17H4.5A1.5 1.5 0 0 1 3 15.5zM14.5 11l6-3v8l-6-3z",
  radio: "M4 10h16v10H4zM7 10L17 4M8 15h.1M13 14h4M13 17h4",
  tv: "M4 8h16v10H4zM8.5 3.5L12 8l3.5-4.5M8 21h8",
  rain: "M7 15a4.5 4.5 0 0 1 .5-9A5.5 5.5 0 0 1 18 8a3.5 3.5 0 0 1 0 7M8 18l-1 3M12.5 15l-1.5 6M17 18l-1 3",
  satellite: "M9.5 9.5l5 5M8 3l5 5-5 5-5-5zM16 11l5 5-5 5-5-5zM16.5 3a4.5 4.5 0 0 1 4.5 4.5",
  lightning: "M13 3L5 14h6l-1 7 8-11h-6z",
  wind: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2",
  ocean: "M9 13l1.5-8h3L15 13M7 13h10l-1.5 4h-7zM3 20c2 0 2-1.5 4-1.5S9 20 12 20s2-1.5 5-1.5S19 20 21 20",
  ground: "M3 12h4l2-4 3 9 2.5-7 1.5 2H21",
  space: "M12 3c3 2.5 4 6 4 9.5V16H8v-3.5C8 9 9 5.5 12 3zM8 12l-3 4v2h3M16 12l3 4v2h-3M12 18.5V21M12 9.5h.1",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6M18.5 14.5a6.5 6.5 0 0 1 3 5.5",
  sea: "M3 8c2.5 0 2.5 2 4.5 2S10 8 12 8s2.5 2 4.5 2S19 8 21 8M3 15c2.5 0 2.5 2 4.5 2s2.5-2 4.5-2 2.5 2 4.5 2 2.5-2 4.5-2"
};
export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="line-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Chip({ icon, pressed, onClick, children }: { icon?: IconName; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function BackChip({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="back-chip" aria-label="Voltar" onClick={onClick}>
      <svg className="line-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>
  );
}
