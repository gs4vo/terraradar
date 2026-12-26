export interface GroundStation {
  id: string;
  name: string;
  place: string;
  latitude: number;
  longitude: number;
  /** O que torna o lugar especial. */
  about?: string;
}

const station = (id: string, name: string, place: string, latitude: number, longitude: number, about?: string): GroundStation => ({ id, name, place, latitude, longitude, about });

/** Sismógrafos abertos da rede GEOFON e parceiros, que chegam por uma conexão contínua. Os que saírem do ar somem do mapa sozinhos. */
export const STATIONS: GroundStation[] = [
  station("IO.EVN", "Everest", "Nepal", 27.96, 86.81, "Fica a 5 mil metros de altitude, no pé da montanha mais alta do mundo."),
  station("AW.VNA1", "Base Neumayer", "Antártida", -70.67, -8.29, "Fica em cima do gelo: além dos terremotos, sente as ondas do mar batendo na borda dele."),
  station("GE.SALTA", "Salta", "Argentina", -24.22, -66.34, "Fica a 4 mil metros de altitude, nos Andes."),
  station("CX.PB01", "Deserto do Atacama", "Chile", -21.04, -69.49, "Vigia uma das regiões que mais tremem no mundo."),
  station("NU.BOAB", "Boaco", "Nicarágua", 12.45, -85.67, "Fica perto da fileira de vulcões da América Central."),
  station("DK.ANGG", "Tasiilaq", "Groenlândia", 65.62, -37.64, "Também sente grandes pedaços de gelo caindo no mar."),
  station("DK.GDH", "Ilha Disko", "Groenlândia", 69.25, -53.53),
  station("GE.KBS", "Ny-Ålesund", "Svalbard, Noruega", 78.92, 11.94, "É uma das vilas mais ao norte do planeta."),
  station("FN.RNF", "Rovaniemi", "Finlândia", 66.61, 26.01, "A cidade conhecida como a casa do Papai Noel."),
  station("EI.IGLA", "Glengowla", "Irlanda", 53.42, -9.38, "Perto do Atlântico: o chão balança mais quando o mar está bravo."),
  station("GE.MTE", "Serra da Estrela", "Portugal", 40.4, -7.54),
  station("GE.STU", "Stuttgart", "Alemanha", 48.77, 9.2, "Está dentro de uma cidade: de dia, o movimento das pessoas aparece no traço."),
  station("GE.MATE", "Matera", "Itália", 40.65, 16.7),
  station("GE.APE", "Ilha de Naxos", "Grécia", 37.07, 25.52, "Perto do vulcão de Santorini."),
  station("GE.ISP", "Isparta", "Turquia", 37.84, 30.51),
  station("GE.EIL", "Eilat", "Israel", 29.67, 34.95),
  station("TT.TAMR", "Tamra", "Tunísia", 37.05, 9.11),
  station("GE.ACRG", "Acra", "Gana", 5.64, -0.21, "Fica do lado do mar, no Golfo da Guiné."),
  station("GE.KMBO", "Kilima Mbogo", "Quênia", -1.13, 37.25),
  station("GE.KBU", "Cabul", "Afeganistão", 34.52, 69.13),
  station("GE.HALK", "Hakmana", "Sri Lanka", 6.09, 80.68),
  station("GE.UGM", "Wanagama", "Java, Indonésia", -7.91, 110.52, "Fica perto do Merapi, um dos vulcões mais ativos do mundo."),
  station("GE.GSI", "Ilha de Nias", "Indonésia", 1.3, 97.58),
  station("GE.TNTI", "Ternate", "Indonésia", 0.77, 127.37, "A ilha inteira é um vulcão."),
  station("GE.FAKI", "Fakfak", "Papua, Indonésia", -2.92, 132.25),
  station("GE.PMG", "Port Moresby", "Papua-Nova Guiné", -9.4, 147.16)
];

/** Estações da rede mundial que chegam por download, de meio em meio minuto. */
export const DOWNLOADED: GroundStation[] = [
  station("IU.RCBR", "Riachuelo", "Rio Grande do Norte, Brasil", -5.83, -35.9, "É a estação brasileira da rede mundial de sismógrafos."),
  station("II.ASCN", "Ilha de Ascensão", "Atlântico Sul", -7.93, -14.36, "Um vulcão no meio do oceano, entre o Brasil e a África."),
  station("II.SHEL", "Ilha de Santa Helena", "Atlântico Sul", -15.96, -5.75, "A ilha onde Napoleão ficou preso."),
  station("II.EFI", "Ilhas Malvinas", "Atlântico Sul", -51.68, -58.06),
  station("IU.OTAV", "Otavalo", "Equador", 0.24, -78.45, "Nos Andes, entre vulcões."),
  station("II.BORG", "Borgarfjörður", "Islândia", 64.75, -21.33, "A ilha cresce em cima de uma rachadura entre duas placas da Terra."),
  station("IU.COLA", "Fairbanks", "Alasca, Estados Unidos", 64.87, -147.86),
  station("IU.ANMO", "Albuquerque", "Novo México, Estados Unidos", 34.95, -106.46),
  station("IU.PTCN", "Ilha Pitcairn", "Pacífico Sul", -25.07, -130.1, "Uma das ilhas mais isoladas do mundo, com cerca de 50 moradores."),
  station("IU.RAR", "Rarotonga", "Ilhas Cook", -21.21, -159.77),
  station("IU.SNZO", "Wellington", "Nova Zelândia", -41.31, 174.7),
  station("II.TAU", "Hobart", "Tasmânia, Austrália", -42.91, 147.32),
  station("IU.NWAO", "Narrogin", "Austrália", -32.93, 117.24),
  station("IU.HNR", "Honiara", "Ilhas Salomão", -9.44, 159.95, "Uma das regiões com mais terremotos do planeta."),
  station("IU.MAJO", "Matsushiro", "Japão", 36.55, 138.2, "O aparelho fica em um túnel dentro da montanha."),
  station("IU.ULN", "Ulã Bator", "Mongólia", 47.87, 107.05),
  station("IU.CASY", "Base Casey", "Antártida", -66.28, 110.54)
];
