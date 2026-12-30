export const ANTENNAS_URL = "https://eyes.nasa.gov/dsn/data/dsn.xml";

export interface AntennaTalk {
  /** Número da antena, como a NASA chama. */
  dish: string;
  craft: string;
  about: string;
  receiving: boolean;
  sending: boolean;
}

export interface AntennaSite {
  id: "goldstone" | "madrid" | "canberra";
  name: string;
  place: string;
  latitude: number;
  longitude: number;
  talks: AntennaTalk[];
}

const SITES: Record<string, Omit<AntennaSite, "talks">> = {
  gdscc: { id: "goldstone", name: "Goldstone", place: "Califórnia, Estados Unidos", latitude: 35.426, longitude: -116.89 },
  mdscc: { id: "madrid", name: "Madri", place: "Robledo de Chavela, Espanha", latitude: 40.431, longitude: -4.248 },
  cdscc: { id: "canberra", name: "Camberra", place: "Tidbinbilla, Austrália", latitude: -35.402, longitude: 148.981 }
};

/** Só as naves que sabemos explicar. Testes e calibrações ficam de fora. */
const CRAFTS: Record<string, [name: string, about: string]> = {
  VGR1: ["Voyager 1", "O objeto humano mais distante da Terra. Viaja desde 1977"],
  VGR2: ["Voyager 2", "Visitou Júpiter, Saturno, Urano e Netuno. Viaja desde 1977"],
  NHPC: ["New Horizons", "Fotografou Plutão de perto em 2015"],
  JNO: ["Juno", "Gira em volta de Júpiter"],
  EURC: ["Europa Clipper", "A caminho de Europa, uma lua de Júpiter"],
  JWST: ["Telescópio James Webb", "Vê as primeiras galáxias do universo"],
  HST: ["Telescópio Hubble", "Fotografa o universo desde 1990"],
  CHDR: ["Telescópio Chandra", "Vê o universo em raios X"],
  RST: ["Telescópio Roman", "Procura planetas e energia escura"],
  TESS: ["TESS", "Procura planetas em outras estrelas"],
  GAIA: ["Gaia", "Mapeou bilhões de estrelas"],
  XMM: ["XMM-Newton", "Vê o universo em raios X"],
  MRO: ["Mars Reconnaissance Orbiter", "Fotografa Marte de perto, em órbita"],
  MROS: ["Mars Reconnaissance Orbiter", "Fotografa Marte de perto, em órbita"],
  M01O: ["Mars Odyssey", "Gira em volta de Marte desde 2001"],
  MVN: ["MAVEN", "Estuda o ar de Marte"],
  MEX: ["Mars Express", "Gira em volta de Marte desde 2003"],
  TGO: ["Trace Gas Orbiter", "Procura gases no ar de Marte"],
  MSL: ["Curiosity", "Robô que anda em Marte"],
  M20: ["Perseverance", "Robô que anda em Marte e guarda amostras"],
  EMM: ["Hope", "Sonda dos Emirados Árabes em Marte"],
  ESCB: ["ESCAPADE azul", "Uma das duas sondas gêmeas enviadas a Marte"],
  ESCG: ["ESCAPADE dourada", "Uma das duas sondas gêmeas enviadas a Marte"],
  MMX: ["MMX", "Missão japonesa às luas de Marte"],
  LRO: ["Lunar Reconnaissance Orbiter", "Mapeia a Lua desde 2009"],
  CAPS: ["CAPSTONE", "Testa uma nova órbita em volta da Lua"],
  KPLO: ["Danuri", "Sonda da Coreia do Sul na Lua"],
  CH2O: ["Chandrayaan-2", "Sonda da Índia na Lua"],
  EM3: ["Artemis III", "Missão com astronautas"],
  ORX: ["OSIRIS-APEX", "Trouxe um pedaço de asteroide e agora vai a outro"],
  PSYC: ["Psyche", "A caminho de um asteroide de metal"],
  LUCY: ["Lucy", "Visita os asteroides perto de Júpiter"],
  HYB2: ["Hayabusa2", "Sonda japonesa que trouxe pedaços de asteroide"],
  BEPI: ["BepiColombo", "Missão a Mercúrio"],
  SPP: ["Parker", "A nave que chega mais perto do Sol"],
  SOHO: ["SOHO", "Vigia o Sol desde 1995"],
  STA: ["STEREO-A", "Vê o Sol de outro ângulo"],
  WIND: ["Wind", "Mede o vento que vem do Sol"],
  ACE: ["ACE", "Avisa quando uma tempestade solar está chegando"],
  DSCO: ["DSCOVR", "Fotografa a Terra inteira de longe"],
  IMAP: ["IMAP", "Mapeia a fronteira do Sistema Solar"],
  SWFO: ["SWFO-L1", "Vigia as tempestades do Sol"],
  CGO: ["Carruthers", "Fotografa a camada mais alta do ar da Terra"],
  MMS1: ["MMS 1", "Estuda o campo magnético da Terra"],
  MMS2: ["MMS 2", "Estuda o campo magnético da Terra"],
  MMS3: ["MMS 3", "Estuda o campo magnético da Terra"],
  MMS4: ["MMS 4", "Estuda o campo magnético da Terra"],
  THB: ["THEMIS B", "Estuda o vento solar em volta da Lua"],
  THC: ["THEMIS C", "Estuda o vento solar em volta da Lua"]
};

const attribute = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? "";

export function toAntennas(xml: string): AntennaSite[] {
  const sites: AntennaSite[] = [];
  for (const [tag] of xml.matchAll(/<station\b[^>]*>|<dish\b[^>]*>[\s\S]*?<\/dish>/g)) {
    if (tag.startsWith("<station")) {
      const site = SITES[attribute(tag, "name")];
      if (site) sites.push({ ...site, talks: [] });
      continue;
    }
    const signals = [...tag.matchAll(/<(up|down)Signal\b[^>]*>/g)].filter(([text]) => attribute(text, "active") === "true");
    const targets = new Set([...tag.matchAll(/<target\b[^>]*>/g)].map(([text]) => attribute(text, "name").toUpperCase()));
    for (const target of targets) {
      const craft = CRAFTS[target];
      if (!craft) continue;
      const has = (way: string) => signals.some(([text, direction]) => direction === way && attribute(text, "spacecraft").toUpperCase() === target);
      sites.at(-1)?.talks.push({ dish: attribute(tag, "name").replace("DSS", ""), craft: craft[0], about: craft[1], receiving: has("down"), sending: has("up") });
    }
  }
  if (sites.length === 0) throw new Error("As antenas da NASA responderam em um formato desconhecido");
  return sites;
}
