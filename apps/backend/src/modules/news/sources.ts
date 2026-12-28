import { Source } from "./news.types";

/** Nestas línguas a tradução ainda tropeça: só entram para completar uma notícia que outro jornal também deu. */
export const WEAK_LANGS = new Set(["ar", "ru", "hi", "fi"]);

const regional = /^https:\/\/g1\.globo\.com\/[a-z]{2}\//;

/**
 * Jornais que oferecem as notícias em RSS, sem chave nem custo. Os que não são em português passam pelo
 * tradutor do próprio servidor. Japonês, chinês, coreano, persa, hebraico, bengali, vietnamita e indonésio ficaram
 * de fora: as traduções mudavam o sentido.
 */
export const SOURCES: Source[] = [
  { id: "bbc-br", name: "BBC Brasil", country: "Reino Unido", lang: "pt", url: "https://feeds.bbci.co.uk/portuguese/rss.xml" },
  { id: "dw-br", name: "DW", country: "Alemanha", lang: "pt", url: "https://rss.dw.com/rdf/rss-br-all" },
  { id: "rfi-br", name: "RFI", country: "França", lang: "pt", url: "https://www.rfi.fr/br/rss" },
  { id: "euronews", name: "Euronews", country: "França", lang: "pt", url: "https://pt.euronews.com/rss", european: true },
  { id: "rtp", name: "RTP", country: "Portugal", lang: "pt", url: "https://www.rtp.pt/noticias/rss/mundo", limit: 20, european: true },
  { id: "onu", name: "ONU News", country: "Nações Unidas", lang: "pt", url: "https://news.un.org/feed/subscribe/pt/news/all/rss.xml", european: true },
  { id: "opais", name: "O País", country: "Moçambique", lang: "pt", url: "https://opais.co.mz/feed/", european: true },
  { id: "agbrasil", name: "Agência Brasil", country: "Brasil", lang: "pt", url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml", domestic: true, republish: true },
  { id: "agbrasil-mundo", name: "Agência Brasil", country: "Brasil", lang: "pt", url: "https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml", republish: true },
  { id: "g1", name: "g1", country: "Brasil", lang: "pt", url: "https://g1.globo.com/rss/g1/", domestic: true, skip: regional, limit: 20 },
  { id: "g1-mundo", name: "g1", country: "Brasil", lang: "pt", url: "https://g1.globo.com/rss/g1/mundo/" },
  { id: "g1-pop", name: "g1", country: "Brasil", lang: "pt", url: "https://g1.globo.com/rss/g1/pop-arte/", topic: "cultura", limit: 10 },
  { id: "ge", name: "ge", country: "Brasil", lang: "pt", url: "https://ge.globo.com/rss/ge/", topic: "esporte", limit: 6 },
  { id: "cnnbr", name: "CNN Brasil", country: "Brasil", lang: "pt", url: "https://www.cnnbrasil.com.br/feed/", domestic: true },
  { id: "olhardigital", name: "Olhar Digital", country: "Brasil", lang: "pt", url: "https://olhardigital.com.br/feed/", topic: "ciencia" },
  { id: "sonoticiaboa", name: "Só Notícia Boa", country: "Brasil", lang: "pt", url: "https://www.sonoticiaboa.com.br/feed", topic: "boas", limit: 15 },

  { id: "bbc", name: "BBC", country: "Reino Unido", lang: "en", url: "https://feeds.bbci.co.uk/news/world/rss.xml", solo: true },
  { id: "guardian", name: "The Guardian", country: "Reino Unido", lang: "en", url: "https://www.theguardian.com/world/rss", solo: true },
  { id: "aljazeera", name: "Al Jazeera", country: "Catar", lang: "en", url: "https://www.aljazeera.com/xml/rss/all.xml", solo: true },
  { id: "france24", name: "France 24", country: "França", lang: "en", url: "https://www.france24.com/en/rss", solo: true },
  { id: "cna", name: "CNA", country: "Singapura", lang: "en", url: "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml", solo: true },
  { id: "npr", name: "NPR", country: "Estados Unidos", lang: "en", url: "https://feeds.npr.org/1001/rss.xml", solo: true },
  { id: "cbc", name: "CBC", country: "Canadá", lang: "en", url: "https://www.cbc.ca/webfeed/rss/rss-topstories" },
  { id: "abc", name: "ABC", country: "Austrália", lang: "en", url: "https://www.abc.net.au/news/feed/51120/rss.xml" },
  { id: "rnz", name: "RNZ", country: "Nova Zelândia", lang: "en", url: "https://www.rnz.co.nz/rss/national.xml", limit: 6 },
  { id: "hindu", name: "The Hindu", country: "Índia", lang: "en", url: "https://www.thehindu.com/news/national/feeder/default.rss", limit: 8 },
  { id: "bangkokpost", name: "Bangkok Post", country: "Tailândia", lang: "en", url: "https://www.bangkokpost.com/rss/data/topstories.xml", limit: 8 },
  { id: "rappler", name: "Rappler", country: "Filipinas", lang: "en", url: "https://www.rappler.com/feed/", limit: 8 },
  { id: "punch", name: "Punch", country: "Nigéria", lang: "en", url: "https://punchng.com/feed/", limit: 6 },
  { id: "goodnews", name: "Good News Network", country: "Estados Unidos", lang: "en", url: "https://www.goodnewsnetwork.org/feed/", topic: "boas", limit: 12, solo: true },
  { id: "elpais", name: "El País", country: "Espanha", lang: "es", url: "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada", solo: true },
  { id: "lanacion", name: "La Nación", country: "Argentina", lang: "es", url: "https://www.lanacion.com.ar/arc/outboundfeeds/rss/?outputType=xml", skip: /lanacion\.com\.ar\/(?!el-mundo|politica|economia|deportes|ciencia|cultura|espectaculos)/ },
  { id: "cooperativa", name: "Cooperativa", country: "Chile", lang: "es", url: "https://www.cooperativa.cl/noticias/site/tax/port/all/rss____1.xml" },
  { id: "eltiempo", name: "El Tiempo", country: "Colômbia", lang: "es", url: "https://www.eltiempo.com/rss/mundo.xml" },
  { id: "jornada", name: "La Jornada", country: "México", lang: "es", url: "https://www.jornada.com.mx/rss/edicion.xml", limit: 10 },
  { id: "lemonde", name: "Le Monde", country: "França", lang: "fr", url: "https://www.lemonde.fr/rss/une.xml" },
  { id: "ansa", name: "ANSA", country: "Itália", lang: "it", url: "https://www.ansa.it/sito/ansait_rss.xml" },
  { id: "spiegel", name: "Der Spiegel", country: "Alemanha", lang: "de", url: "https://www.spiegel.de/schlagzeilen/index.rss", solo: true },
  { id: "tagesschau", name: "Tagesschau", country: "Alemanha", lang: "de", url: "https://www.tagesschau.de/index~rss2.xml" },
  { id: "nos", name: "NOS", country: "Holanda", lang: "nl", url: "https://feeds.nos.nl/nosnieuwsalgemeen" },
  { id: "nrk", name: "NRK", country: "Noruega", lang: "no", url: "https://www.nrk.no/toppsaker.rss" },
  { id: "svt", name: "SVT", country: "Suécia", lang: "sv", url: "https://www.svt.se/nyheter/rss.xml", skip: /\/nyheter\/lokalt\// },
  { id: "yle", name: "Yle", country: "Finlândia", lang: "fi", url: "https://feeds.yle.fi/uutiset/v1/majorHeadlines/YLE_UUTISET.rss" },
  { id: "digi24", name: "Digi24", country: "Romênia", lang: "ro", url: "https://www.digi24.ro/rss" },
  { id: "meduza", name: "Meduza", country: "Letônia", lang: "ru", url: "https://meduza.io/rss/all" },
  { id: "bbc-ar", name: "BBC Árabe", country: "Reino Unido", lang: "ar", url: "https://feeds.bbci.co.uk/arabic/rss.xml" },
  { id: "aljazeera-ar", name: "Al Jazeera em árabe", country: "Catar", lang: "ar", url: "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9" },
  { id: "bbc-hi", name: "BBC Hindi", country: "Reino Unido", lang: "hi", url: "https://feeds.bbci.co.uk/hindi/rss.xml" }
];
