import assert from "node:assert/strict";
import test from "node:test";
import { placeOf, topicOf } from "./classify";
import { cleanImage, cleanUrl, isNoise, isOriginalPhoto, lighterPhoto, pageImage, parseFeed, shorten } from "./feed";
import { Article, Source } from "./news.types";
import { readXml } from "./news.service";
import { SOURCES } from "./sources";
import { buildStories } from "./stories";
import { canTranslate } from "./translator";
import { fixEnglish, fixPortuguese } from "./wording";

const NOW = Date.parse("2026-12-28T22:00:00Z");
const DAY = 24 * 3600_000;
const source = (extra: Partial<Source> = {}): Source => ({ id: "a", name: "Jornal A", country: "Brasil", lang: "pt", url: "https://a.com/rss", ...extra });
const article = (id: string, from: string, title: string, extra: Partial<Article> = {}): Article => ({
  id,
  source: from,
  url: `https://${from}.com/${id}`,
  at: NOW - 3600_000,
  title,
  summary: "",
  tags: [],
  ...extra
});

test("lê título, resumo, foto e link limpos de um RSS", () => {
  const xml = `<rss><channel><item><title><![CDATA[Chuva forte atinge o litoral &amp; deixa desabrigados]]></title>
    <link>https://a.com/noticia?utm_source=rss&amp;id=7</link><pubDate>Mon, 28 Dec 2026 20:00:00 GMT</pubDate>
    <description>&lt;img src="https://a.com/foto.jpg"&gt;&lt;p&gt;Mais de cem famílias deixaram as casas durante a madrugada.&lt;/p&gt;</description></item>
    <item><title>Resultado da Mega-Sena de hoje, veja os números</title><link>https://a.com/mega</link></item>
    <item><title>Notícia velha demais para aparecer</title><link>https://a.com/velha</link><pubDate>Mon, 21 Dec 2026 20:00:00 GMT</pubDate></item></channel></rss>`;
  const [first, ...others] = parseFeed(xml, source(), NOW, DAY);
  assert.equal(others.length, 0);
  assert.equal(first!.title, "Chuva forte atinge o litoral & deixa desabrigados");
  assert.equal(first!.summary, "Mais de cem famílias deixaram as casas durante a madrugada.");
  assert.equal(first!.image, "https://a.com/foto.jpg");
  assert.equal(first!.url, "https://a.com/noticia?id=7");
});

test("a matéria inteira só vem de quem deixa republicar, e nunca de agências parceiras", () => {
  const feed = (extra: string) =>
    `<item><title>Banco Central muda regras do Pix</title><link>https://a.com/pix</link><description><![CDATA[<p>Primeiro parágrafo da matéria.</p><p>Segundo parágrafo da matéria.</p><p>Terceiro parágrafo ${extra}.</p>]]></description></item>`;
  assert.equal(parseFeed(feed("da matéria"), source({ republish: true }), NOW, DAY)[0]!.text?.length, 3);
  assert.equal(parseFeed(feed("da Reuters"), source({ republish: true }), NOW, DAY)[0]!.text, undefined);
  assert.equal(parseFeed(feed("da matéria"), source(), NOW, DAY)[0]!.text, undefined);
});

test("endereços e fotos estranhos não passam", () => {
  assert.equal(cleanUrl("javascript:alert(1)"), undefined);
  assert.equal(cleanImage("data:image/png;base64,AAAA"), undefined);
  assert.equal(cleanImage("https://a.com/logo.png"), undefined);
  assert.equal(cleanImage("http://a.com/b.jpg?x=1&amp;y=2"), "https://a.com/b.jpg?x=1&y=2");
  assert.equal(pageImage(`<meta property="og:image" content="//a.com/c.jpg">`), "https://a.com/c.jpg");
});

test("pede a foto no tamanho de uma tela de celular", () => {
  assert.equal(cleanImage("https://admin.cnnbrasil.com.br/a/b.png?w=200"), "https://admin.cnnbrasil.com.br/a/b.png?w=900");
  assert.equal(cleanImage("https://imagenes.elpais.com/resizer/v2/A.jpg?auth=0a1"), "https://imagenes.elpais.com/resizer/v2/A.jpg?auth=0a1&width=980");
  const photo = "i.s3.glbimg.com/v1/AUTH_1/bs/2026/a/foto.jpg";
  const original = `https://s2-g1.glbimg.com/abc=/${photo}`;
  assert.ok(isOriginalPhoto(original));
  const page = [`x=/94x94/smart/https://${photo}`, `y=/1000x0/smart/https://${photo}`, "z=/800x0/smart/https://i.s3.glbimg.com/v1/AUTH_1/bs/outra.jpg"];
  const html = page.map((path) => `<img src="https://s2-g1.glbimg.com/${path}">`).join("");
  const light = lighterPhoto(html, original);
  assert.equal(light, `https://s2-g1.glbimg.com/y=/1000x0/smart/https://${photo}`);
  assert.equal(isOriginalPhoto(light), false);
});

test("resumo longo termina em uma frase inteira", () => {
  assert.equal(shorten("Uma frase curta aqui. Outra frase que não cabe no limite.", 40), "Uma frase curta aqui.");
  assert.equal(shorten("Uma frase única muito longa que não termina nunca mesmo", 30), "Uma frase única muito longa…");
});

test("respeita a codificação que o jornal informa", () => {
  const latin = Buffer.from('<?xml version="1.0" encoding="iso-8859-1"?><title>Previsão</title>', "latin1");
  assert.match(readXml(new Uint8Array(latin).buffer), /Previsão/);
});

test("strike vira ataque, menos quando é greve", () => {
  assert.equal(fixEnglish("Trump threatens new strikes on Cuba"), "Trump threatens new attacks on Cuba");
  assert.equal(fixEnglish("US struck a naval facility"), "US hit a naval facility");
  assert.equal(fixEnglish("Rail workers begin strike in France"), "Rail workers begin strike in France");
  assert.equal(fixPortuguese("Chips de Ia em Cingapura ."), "Chips de IA em Singapura.");
});

test("acha o lugar e o assunto", () => {
  const br = source({ domestic: true });
  assert.equal(placeOf("Trump diz que pode atacar Cuba de novo", "", source()), "Cuba");
  assert.equal(placeOf("Trump assina lei sobre chips", "", source()), "Estados Unidos");
  assert.equal(placeOf("Tumulto antes de show de rapper francês em Camarões", "", source()), "Camarões");
  assert.equal(placeOf("Embaixador de Cuba no Brasil critica ataque", "", source()), "Cuba");
  assert.equal(placeOf("Concurso abre 150 vagas", "", br), "Brasil");
  assert.equal(placeOf("Concurso abre 150 vagas", "", source()), undefined);
  assert.equal(topicOf({ tags: [] }, "Terremoto deixa feridos no Japão", "", source()), "natureza");
  assert.equal(topicOf({ tags: [] }, "Atacante marca dois gols e time vence campeonato", "", source()), "esporte");
});

test("junta o mesmo fato de jornais diferentes e deixa os outros separados", () => {
  const sources = new Map([source(), source({ id: "b", name: "Paper B", country: "Reino Unido", lang: "en" }), source({ id: "c", name: "Jornal C", lang: "ar" })].map((item) => [item.id, item]));
  const stories = buildStories(
    [
      article("1", "a", "Putin admite que míssil russo invadiu a Finlândia"),
      article("2", "b", "Putin admits Russian missile entered Finland", { translated: { title: "Putin admite míssil russo na Finlândia e culpa falha", summary: "" } }),
      article("3", "a", "Aeroporto de São Paulo volta a ter voos comerciais"),
      article("4", "c", "خبر محلي", { translated: { title: "Prefeito inaugura praça no centro da cidade", summary: "" } }),
      article("5", "b", "Not translated yet")
    ],
    sources,
    NOW
  );
  assert.equal(stories.length, 2);
  const missile = stories.find(({ title }) => title.includes("Finlândia"))!;
  assert.deepEqual(missile.reports.map((report) => report.source), ["Jornal A", "Paper B"]);
  assert.equal(missile.reports[1]!.original, "Putin admits Russian missile entered Finland");
  assert.equal(stories.some(({ title }) => title.includes("Prefeito")), false);
});

test("a lista de jornais está inteira", () => {
  assert.equal(new Set(SOURCES.map(({ id }) => id)).size, SOURCES.length);
  for (const { id, lang, url } of SOURCES) {
    assert.ok(url.startsWith("https://"), id);
    assert.ok(lang === "pt" || canTranslate(lang), id);
  }
  assert.ok(isNoise("Resumão diário: o que aconteceu hoje"));
});
