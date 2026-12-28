import { Article, Source, Topic } from "./news.types";

export const normalize = (text: string): string => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Lugar → palavras que apontam para ele: país, povo e cidades que aparecem sozinhas nas manchetes. */
const PLACES: Array<[string, RegExp]> = (
  [
    ["Afeganistão", "afeganistao|afegao?s?|afegaos|cabul|taliba"],
    ["África do Sul", "africa do sul|sul-african\\w+|johanesburgo|joanesburgo|cidade do cabo|pretoria"],
    ["Alemanha", "alemanha|alema|alemaes|alemao|berlim|munique|hamburgo|frankfurt|leverkusen|merz"],
    ["Angola", "angola|angolan\\w+|luanda"],
    ["Arábia Saudita", "arabia saudita|saudita\\w*|riad"],
    ["Argélia", "argelia|argelin\\w+|argel"],
    ["Argentina", "argentin\\w+|buenos aires|milei|rosario"],
    ["Armênia", "armenia"],
    ["Austrália", "australia\\w*|sydney|melbourne|canberra|queensland|brisbane"],
    ["Áustria", "austria|austriac\\w+|viena"],
    ["Azerbaijão", "azerbaijao"],
    ["Bangladesh", "bangladesh|daca|hasina"],
    ["Bélgica", "belgica|belga\\w*|bruxelas|antuerpia"],
    ["Belarus", "belarus|bielorrussia|minsk"],
    ["Bolívia", "bolivia\\w*|la paz"],
    ["Bulgária", "bulgaria|bulgar\\w+"],
    ["Camarões", "camaroes|yaounde|camarone\\w+"],
    ["Canadá", "canada|canadense\\w*|toronto|ottawa|montreal|quebec|vancouver"],
    ["Caxemira", "caxemira|srinagar"],
    ["Chile", "chile\\w*|santiago do chile"],
    ["China", "china|chines\\w*|pequim|xangai|xi jinping"],
    ["Colômbia", "colombia\\w*|bogota|medellin"],
    ["Congo", "congo|congoles\\w+|kinshasa"],
    ["Coreia do Norte", "coreia do norte|norte-corean\\w+|pyongyang|kim jong"],
    ["Coreia do Sul", "coreia do sul|sul-corean\\w+|seul"],
    ["Croácia", "croacia|croata\\w*"],
    ["Cuba", "cuba|cuban\\w+|havana|diaz-canel"],
    ["Dinamarca", "dinamarca|dinamarques\\w*|copenhague"],
    ["Egito", "egito|egipci\\w+|cairo"],
    ["El Salvador", "el salvador|bukele"],
    ["Emirados Árabes", "emirados|dubai|abu dhabi"],
    ["Equador", "equador|equatorian\\w+|quito|guayaquil"],
    ["Espanha", "espanha|espanhol\\w*|espanhois|madri|madrid|barcelona|catalunha|sevilha|valencia"],
    ["Etiópia", "etiopia|etiop\\w+|adis abeba"],
    ["Filipinas", "filipin\\w+|manila|duterte"],
    ["Finlândia", "finlandia|finlandes\\w*|helsinque"],
    ["França", "franca|frances\\w*|paris|marselha|macron"],
    ["Gana", "gana|ganes\\w*|acra"],
    ["Gaza", "gaza"],
    ["Geórgia", "tbilisi"],
    ["Grécia", "grecia|greg[ao]s?|atenas"],
    ["Groenlândia", "groenlandia"],
    ["Haiti", "haiti\\w*|porto principe"],
    ["Holanda", "holanda|holandes\\w*|paises baixos|amsterda|roterda"],
    ["Honduras", "honduras|hondurenh\\w+"],
    ["Hong Kong", "hong kong"],
    ["Hungria", "hungria|hungar\\w+|budapeste|orban"],
    ["Iêmen", "iemen|houthi\\w*"],
    ["Índia", "india|indian[ao]s?|nova delhi|mumbai|calcuta|modi|maharashtra|kerala"],
    ["Indonésia", "indonesia|indonesi\\w+|jacarta|sumatra|bali"],
    ["Irã", "ira|irania\\w*|iranian\\w+|teera"],
    ["Iraque", "iraque|iraquian\\w+|bagda"],
    ["Irlanda", "irlanda|irlandes\\w*|dublin"],
    ["Islândia", "islandia|islandes\\w*"],
    ["Israel", "israel|israelense\\w*|jerusalem|tel aviv|netanyahu|eisenkot"],
    ["Itália", "italia|italian\\w+|roma|milao|napoles|veneza|sicilia|meloni"],
    ["Jamaica", "jamaica\\w*"],
    ["Japão", "japao|japones\\w*|toquio|osaka"],
    ["Jordânia", "jordania"],
    ["Líbano", "libano|libanes\\w*|beirute|hezbollah"],
    ["Líbia", "libia|libi[ao]s?|tripoli"],
    ["Malásia", "malasia|kuala lumpur"],
    ["Mali", "mali|bamako"],
    ["Marrocos", "marrocos|marroquin\\w+|rabat|casablanca"],
    ["México", "mexico|mexican\\w+|sheinbaum"],
    ["Mianmar", "mianmar|birmania"],
    ["Moçambique", "mocambique|mocambican\\w+|maputo"],
    ["Nepal", "nepal\\w*|katmandu"],
    ["Nicarágua", "nicaragua\\w*"],
    ["Níger", "niger|niamey"],
    ["Nigéria", "nigeria|nigerian\\w+|lagos|abuja|tinubu"],
    ["Noruega", "noruega|noruegues\\w*|oslo"],
    ["Nova Zelândia", "nova zelandia|neozeland\\w+|auckland|wellington"],
    ["Palestina", "palestin\\w+|cisjordania|ramallah"],
    ["Panamá", "panama"],
    ["Paquistão", "paquistao|paquistan\\w+|islamabad"],
    ["Paraguai", "paragua\\w+|assuncao"],
    ["Peru", "peru|peruan\\w+|lima"],
    ["Polônia", "polonia|polones\\w*|varsovia"],
    ["Portugal", "portugal|portugues[ae]?s?|lisboa|cidade do porto"],
    ["Quênia", "quenia|quenian\\w+|nairobi"],
    ["Reino Unido", "reino unido|britanic\\w+|inglaterra|ingles\\w*|londres|escocia|pais de gales|starmer|irlanda do norte"],
    ["República Dominicana", "republica dominicana"],
    ["Romênia", "romenia|romen[ao]s?|bucareste"],
    ["Rússia", "russia|russ[ao]s?|moscou|moscovo|putin|kremlin"],
    ["Senegal", "senegal\\w*|dacar"],
    ["Sérvia", "servia|servi[ao]s?|belgrado"],
    ["Singapura", "singapura|cingapura"],
    ["Síria", "siria|siri[ao]s?|damasco"],
    ["Somália", "somalia|somali\\w*|mogadiscio"],
    ["Sri Lanka", "sri lanka"],
    ["Sudão", "sudao|sudanes\\w*|cartum"],
    ["Suécia", "suecia|suec[ao]s?|estocolmo"],
    ["Suíça", "suica|suic[ao]s|genebra|zurique|davos"],
    ["Tailândia", "tailandia|tailandes\\w*|bangcoc|bangkok"],
    ["Taiwan", "taiwan\\w*|taipei"],
    ["Tanzânia", "tanzania"],
    ["Tchéquia", "tchequia|republica tcheca|praga"],
    ["Tunísia", "tunisia|tunisian\\w+"],
    ["Turquia", "turquia|turc[ao]s?|istambul|ancara|erdogan"],
    ["Ucrânia", "ucrania|ucranian\\w+|kiev|zelensky|kharkiv|odessa"],
    ["Uganda", "uganda|kampala"],
    ["Uruguai", "uruguai\\w*|montevideu"],
    ["Vaticano", "vaticano|papa leao|o papa|santa se"],
    ["Venezuela", "venezuela\\w*|caracas|maduro"],
    ["Vietnã", "vietna|vietnamita\\w*|hanoi"],
    ["Brasil", "brasil|brasileir\\w+|lula|stf|itamaraty|planalto|sao paulo|rio de janeiro|brasilia|belo horizonte|minas gerais|bahia|pernambuco|ceara|parana|santa catarina|rio grande do sul|amazonas|goias|recife|fortaleza|curitiba|porto alegre|salvador|manaus|copacabana|petrobras|anvisa|inss|enem|ibge"],
    ["Estados Unidos", "estados unidos|eua|norte-american\\w+|american[ao]s?|washington|nova york|california|texas|florida|trump|casa branca|pentagono|chicago|los angeles|hollywood|miami"]
  ] as Array<[string, string]>
).map(([name, words]) => [name, new RegExp(`(?<![\\w-])(?:${words})(?![\\w-])`, "g")]);

/** "Presidente dos EUA fala sobre Cuba" é uma notícia sobre Cuba: os EUA só valem quando estão sozinhos. */
function findPlace(text: string, max = Infinity): string | undefined {
  const clean = normalize(text);
  const found = PLACES.flatMap(([name, pattern]) => {
    const [match] = clean.matchAll(pattern);
    return match ? [{ name, at: match.index, word: match[0] }] : [];
  });
  const others = found.filter(({ name }) => name !== "Estados Unidos");
  // Um resumo que cita vários países não diz onde foi.
  if (others.length > max) return undefined;
  const [first, ...rest] = (others.length > 0 ? others : found).sort((a, b) => a.at - b.at);
  // "Show de rapper francês em Camarões" aconteceu em Camarões.
  const there = first && first.word !== normalize(first.name) && rest.find(({ at }) => /\b(em|no|na|nos|nas) $/.test(clean.slice(0, at)));
  return (there || first)?.name;
}

export const placeOf = (title: string, summary: string, source: Source): string | undefined =>
  findPlace(title) ?? (source.topic === "esporte" ? undefined : findPlace(summary, 1)) ?? (source.domestic ? "Brasil" : undefined);

const WORDS: Array<[Topic, RegExp]> = (
  [
    ["esporte", "futebol|gol|gols|campeonato|copa do mundo|olimpi\\w+|jogador\\w*|tecnico do|atacante|zagueiro|goleiro|tenis|tenista|formula 1|nba|basquete|volei|ufc|atleta\\w*|corrida internacional|sao silvestre|libertadores|flamengo|corinthians|palmeiras|premier league|la liga|messi|mbappe|cristiano ronaldo|neymar|djokovic|alcaraz|bola de ouro|grand slam|handebol|rugby|criquete"],
    ["natureza", "clima|climatic\\w+|calor|frio|nevasca|neve|geada|chuva\\w*|tempestade\\w*|enchente\\w*|inundac\\w+|furac\\w+|ciclone\\w*|tufao|tornado\\w*|terremoto\\w*|sismo|vulc\\w+|tsunami|incendio\\w* florest\\w+|seca|desmatamento|amazonia|especie\\w*|animais|animal|baleia\\w*|floresta\\w*|poluicao|aquecimento global|mar sub\\w+|vendaval|deslizamento\\w*|avalanche\\w*"],
    ["ciencia", "ciencia|cientist\\w+|pesquisador\\w*|estudo|nasa|espacial|foguete|satelite\\w*|astronauta\\w*|planeta\\w*|lua|estrelas|meteoro\\w*|inteligencia artificial|ia|chip\\w*|tecnologia|openai|google|microsoft|nvidia|robo\\w*|vacina\\w*|cancer|virus|tratamento|medicamento\\w*|dna|fossil|fosseis|dinossauro\\w*|aplicativo|smartphone|ciberataque|dados vazados"],
    ["economia", "economia|economic\\w+|inflacao|juros|dolar|bolsa|bolsas|mercado|pib|banco central|bancos?|pix|imposto\\w*|tarifa\\w*|exportac\\w+|importac\\w+|empresa\\w*|petroleo|emprego\\w*|desemprego|salario\\w*|orcamento|bilh\\w+|investi\\w+|preco\\w*|combustiv\\w+|euros"],
    ["cultura", "filme\\w*|cinema|serie|musica\\w*|cantor\\w*|rapper|show|shows|festival|livro\\w*|escritor\\w*|museu\\w*|arte|artista\\w*|ator|atriz|teatro|netflix|hbo|oscar|grammy|album|exposicao|carnaval|reveillon|harry potter|quadrinhos|moda|novela"],
    ["politica", "presidente|primeir[oa]-ministr\\w+|governo|ministr\\w+|congresso|senado|parlamento|eleic\\w+|votac\\w+|guerra|ataque\\w*|bombarde\\w+|missil|misseis|drone\\w*|exercito|militar\\w*|soldado\\w*|cessar-fogo|tregua|onu|otan|sanc\\w+|diplomat\\w+|embaixad\\w+|protesto\\w*|manifestac\\w+|refugiad\\w+|imigra\\w+|terroris\\w+|partido|oposicao|tribunal|supremo|lula|trump|putin|netanyahu|zelensky|hamas|hezbollah|nuclear"]
  ] as Array<[Topic, string]>
).map(([topic, words]) => [topic, new RegExp(`(?<![\\w-])(?:${words})(?![\\w-])`, "g")]);

export function topicOf(article: Pick<Article, "tags">, title: string, summary: string, source: Source): Topic | undefined {
  if (source.topic) return source.topic;
  const count = (text: string, pattern: RegExp) => new Set(normalize(text).match(pattern)).size;
  const tags = article.tags.join(" | ");
  const [best] = WORDS.map(([topic, pattern]) => ({ topic, score: count(title, pattern) * 3 + count(summary, pattern) + count(tags, pattern) }))
    .filter(({ score }) => score >= 2)
    .sort((a, b) => b.score - a.score);
  return best?.topic;
}
