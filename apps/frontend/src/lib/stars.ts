/** As estrelas mais fáceis de achar: ascensão reta em horas, declinação em graus (J2000) e tamanho no desenho. */
export interface Star {
  at: [ascension: number, declination: number];
  size: number;
  name?: string;
}

export const STARS: Star[] = [
  { at: [6.752, -16.716], size: 3.4, name: "Sirius" },
  { at: [6.399, -52.696], size: 3, name: "Canopus" },
  { at: [14.66, -60.834], size: 2.9, name: "Alfa Centauri" },
  { at: [14.064, -60.373], size: 2.3 },
  { at: [14.261, 19.182], size: 2.8, name: "Arcturus" },
  { at: [18.616, 38.784], size: 2.8, name: "Vega" },
  { at: [5.278, 45.998], size: 2.6, name: "Capella" },
  { at: [5.242, -8.202], size: 2.6, name: "Rigel" },
  { at: [7.655, 5.225], size: 2.5, name: "Procyon" },
  { at: [1.629, -57.237], size: 2.4, name: "Achernar" },
  { at: [5.919, 7.407], size: 2.4, name: "Betelgeuse" },
  { at: [19.846, 8.868], size: 2.3, name: "Altair" },
  { at: [4.599, 16.509], size: 2.3, name: "Aldebaran" },
  { at: [16.49, -26.432], size: 2.2, name: "Antares" },
  { at: [13.42, -11.161], size: 2.2, name: "Spica" },
  { at: [7.755, 28.026], size: 2.1, name: "Pollux" },
  { at: [7.577, 31.888], size: 1.8 },
  { at: [22.961, -29.622], size: 2.1, name: "Fomalhaut" },
  { at: [20.69, 45.28], size: 2, name: "Deneb" },
  { at: [10.14, 11.967], size: 2, name: "Regulus" },
  { at: [2.53, 89.264], size: 1.8, name: "Estrela Polar" },
  { at: [5.419, 6.35], size: 1.8 },
  { at: [5.796, -9.67], size: 1.7 },
  { at: [17.56, -37.104], size: 1.8 },
  { at: [17.622, -42.998], size: 1.7 }
];

/** Desenhos conhecidos, com linhas ligando as estrelas. */
export const FIGURES: Array<{ name: string; lines: Array<Array<Star["at"]>> }> = [
  { name: "Cruzeiro do Sul", lines: [[[12.519, -57.113], [12.443, -63.099]], [[12.795, -59.689], [12.252, -58.749]]] },
  { name: "Três Marias", lines: [[[5.679, -1.943], [5.604, -1.202], [5.533, -0.299]]] },
  {
    name: "Ursa Maior",
    lines: [[[13.792, 49.313], [13.399, 54.925], [12.9, 55.96], [12.257, 57.033], [11.897, 53.695], [11.031, 56.382], [11.062, 61.751], [12.257, 57.033]]]
  }
];
