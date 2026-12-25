// Confere se os canais de TV da seleção estão no ar e se o navegador consegue abrir de outro site.
// Se um mudou de endereço, procure o novo no site oficial dele e troque em apps/frontend/src/lib/tv.json.
import { readFile } from "node:fs/promises";

const channels = JSON.parse(await readFile(new URL("../apps/frontend/src/lib/tv.json", import.meta.url), "utf8"));
const Origin = "https://terraradar.com.br";

async function open(url) {
  const response = await fetch(url, { headers: { Origin }, signal: AbortSignal.timeout(12_000) });
  const allowed = response.headers.get("access-control-allow-origin");
  if (!response.ok) throw new Error(`código ${response.status}`);
  if (allowed !== "*" && allowed !== Origin) throw new Error("não abre em outros sites");
  return { url: response.url, text: await response.text() };
}

const lines = (text) => text.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));

async function check({ id, stream, url }) {
  try {
    let page = await open(stream);
    if (page.text.includes("#EXT-X-STREAM-INF")) page = await open(new URL(lines(page.text)[0], page.url));
    if (!page.text.includes("#EXTINF") || page.text.includes("#EXT-X-ENDLIST")) throw new Error("sem transmissão ao vivo");
    return true;
  } catch (error) {
    console.log(`Fora do ar: ${id} (${error.message}). Site oficial: ${url}`);
    return false;
  }
}

const results = await Promise.all(channels.map(check));
const working = results.filter(Boolean).length;
console.log(`${working} de ${channels.length} canais no ar.`);
process.exitCode = working < channels.length ? 1 : 0;
