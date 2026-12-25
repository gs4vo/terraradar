/** Traduz os lugares das fontes (USGS e NASA), que chegam em inglês. */

const DIRECTIONS: Record<string, string> = {
  N: "norte",
  S: "sul",
  E: "leste",
  W: "oeste",
  NE: "nordeste",
  NW: "noroeste",
  SE: "sudeste",
  SW: "sudoeste",
  NNE: "norte-nordeste",
  NNW: "norte-noroeste",
  SSE: "sul-sudeste",
  SSW: "sul-sudoeste",
  ENE: "leste-nordeste",
  ESE: "leste-sudeste",
  WNW: "oeste-noroeste",
  WSW: "oeste-sudoeste"
};

const NAMES: Record<string, string> = {
  Africa: "África",
  Alaska: "Alasca",
  California: "Califórnia",
  Hawaii: "Havaí",
  "New Mexico": "Novo México",
  "New York": "Nova York",
  "North Carolina": "Carolina do Norte",
  "South Carolina": "Carolina do Sul",
  "North Dakota": "Dakota do Norte",
  "South Dakota": "Dakota do Sul",
  "West Virginia": "Virgínia Ocidental",
  Virginia: "Virgínia",
  Pennsylvania: "Pensilvânia",
  Louisiana: "Luisiana",
  "Burma (Myanmar)": "Mianmar",
  Turkey: "Turquia",
  "Democratic Republic of Congo": "República Democrática do Congo",
  Congo: "Congo",
  "Czech Republic": "Tchéquia",
  "Timor Leste": "Timor-Leste",
  "Northern Mariana Islands": "Ilhas Marianas do Norte",
  "Fiji Islands": "Ilhas Fiji",
  "Solomon Islands": "Ilhas Salomão",
  "Kermadec Islands": "Ilhas Kermadec",
  "Bonin Islands": "Ilhas Bonin",
  "Izu Islands": "Ilhas Izu",
  "Volcano Islands": "Ilhas Vulcano",
  "Kuril Islands": "Ilhas Curilas",
  "Aleutian Islands": "Ilhas Aleutas",
  "Loyalty Islands": "Ilhas Lealdade",
  "Andaman Islands": "Ilhas Andamão",
  "Nicobar Islands": "Ilhas Nicobar",
  "Tristan da Cunha": "Tristão da Cunha",
  "Balleny Islands": "Ilhas Balleny",
  "Macquarie Island": "Ilha Macquarie",
  "Easter Island": "Ilha de Páscoa",
  "Bouvet Island": "Ilha Bouvet",
  "South Sandwich Islands": "Ilhas Sandwich do Sul",
  "South Shetland Islands": "Ilhas Shetland do Sul",
  "Revilla Gigedo Islands": "Ilhas Revillagigedo",
  "Galapagos Islands": "Ilhas Galápagos",
  "Scotia Sea": "Mar de Scotia",
  "Banda Sea": "Mar de Banda",
  "Molucca Sea": "Mar das Molucas",
  "Philippine Sea": "Mar das Filipinas",
  "Bismarck Sea": "Mar de Bismarck",
  "Celebes Sea": "Mar de Celebes",
  "Flores Sea": "Mar de Flores",
  "Java Sea": "Mar de Java",
  "Bering Sea": "Mar de Bering",
  "Norwegian Sea": "Mar da Noruega",
  "Greenland Sea": "Mar da Groenlândia",
  "Caribbean Sea": "Mar do Caribe",
  "Sea of Okhotsk": "Mar de Okhotsk",
  "Gulf of California": "Golfo da Califórnia",
  "Gulf of Alaska": "Golfo do Alasca",
  "Gulf of Aden": "Golfo de Áden",
  "Drake Passage": "Passagem de Drake",
  "Mid-Atlantic Ridge": "Dorsal Mesoatlântica",
  "Mid-Indian Ridge": "Dorsal do Índico",
  "Southwest Indian Ridge": "Dorsal Sudoeste do Índico",
  "Southeast Indian Ridge": "Dorsal Sudeste do Índico",
  "southeast Indian Ridge": "Dorsal Sudeste do Índico",
  "southwest Indian Ridge": "Dorsal Sudoeste do Índico",
  "Indian-Antarctic Ridge": "Dorsal Índico-Antártica",
  "Mariana Islands": "Ilhas Marianas",
  "Prince Edward Islands": "Ilhas do Príncipe Eduardo",
  "Rat Islands": "Ilhas Rat",
  "D'Entrecasteaux Islands": "Ilhas D'Entrecasteaux",
  "Carlsberg Ridge": "Dorsal de Carlsberg",
  "Reykjanes Ridge": "Dorsal de Reykjanes",
  "Pacific-Antarctic Ridge": "Dorsal Pacífico-Antártica",
  "East Pacific Rise": "Dorsal do Pacífico Leste",
  "West Chile Rise": "Dorsal do Chile",
  "Owen Fracture Zone": "Zona de fratura Owen"
};

const COUNTRIES = buildCountries();

function buildCountries(): Map<string, string> {
  const english = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
  const portuguese = new Intl.DisplayNames("pt-BR", { type: "region", fallback: "none" });
  const names = new Map<string, string>();
  for (let a = 65; a <= 90; a += 1) {
    for (let b = 65; b <= 90; b += 1) {
      const code = String.fromCharCode(a, b);
      const from = english.of(code);
      const to = portuguese.of(code);
      if (from && to) {
        names.set(from, to);
      }
    }
  }
  return names;
}

export function translateName(name: string): string {
  return NAMES[name] ?? COUNTRIES.get(name) ?? name;
}

const AREA = /^(north|south|east|west|northeast|northwest|southeast|southwest) of (?:the )?(.+)$/i;
const AREA_NAMES: Record<string, string> = {
  north: "Ao norte",
  south: "Ao sul",
  east: "A leste",
  west: "A oeste",
  northeast: "A nordeste",
  northwest: "A noroeste",
  southeast: "A sudeste",
  southwest: "A sudoeste"
};

function withPreposition(name: string): string {
  if (name.startsWith("Ilhas ")) {
    return `das ${name}`;
  }
  return /^(Ilha |Dorsal |África$|Austrália$|Nova Zelândia$)/.test(name) ? `da ${name}` : `de ${name}`;
}

const PART: Record<string, string> = { northern: "norte", southern: "sul", central: "central", western: "oeste", eastern: "leste" };

export function translatePlace(place: string): string {
  const text = place.trim();

  const near = /^(\d+) km ([NSEW]{1,3}) of (.+?)(?:, ([^,]+))?$/.exec(text);
  if (near) {
    const [, km, direction, name, country] = near;
    const base = `${km} km a ${DIRECTIONS[direction!] ?? direction} de ${name}`;
    return country ? `${base}, ${translateName(country)}` : base;
  }

  const miles = /^(?:about )?(\d+) miles? ([NSEW]{1,3}|\w+) of (.+)$/i.exec(text);
  if (miles) {
    const direction = DIRECTIONS[miles[2]!.toUpperCase()] ?? AREA_NAMES[miles[2]!.toLowerCase()]?.replace(/^Ao? /, "");
    if (direction) return `${Math.round(Number(miles[1]) * 1.609)} km a ${direction} de ${translatePlace(miles[3]!)}`;
  }

  const coast = /^(?:off|near) the coast of (.+)$/i.exec(text);
  if (coast) return `Perto da costa de ${translatePlace(coast[1]!)}`;

  const comma = text.lastIndexOf(", ");
  if (comma > 0) {
    return `${translatePlace(text.slice(0, comma))}, ${translatePlace(text.slice(comma + 2))}`;
  }

  const area = AREA.exec(text);
  if (area) {
    return `${AREA_NAMES[area[1]!.toLowerCase()]} ${withPreposition(translateName(area[2]!))}`;
  }

  const part = /^(northern|southern|central|western|eastern) (?:the )?(.+)$/i.exec(text);
  if (part) {
    return `${translateName(part[2]!)} (${PART[part[1]!.toLowerCase()]})`;
  }

  return translateName(text.replace(/ region$/i, ""));
}
