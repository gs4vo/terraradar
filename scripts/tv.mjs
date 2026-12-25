// Confere se os canais de TV da seleção estão no ar e se o navegador consegue abrir de outro site.
// Se um mudou de endereço, procure o novo no site oficial dele e troque em apps/frontend/src/lib/tv.json.
import { readFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";

// O Node desiste em 0,25 s de servidores do outro lado do mundo.
setDefaultAutoSelectFamilyAttemptTimeout(5_000);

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

async function problem({ stream }) {
  try {
    let page = await open(stream);
    if (page.text.includes("#EXT-X-STREAM-INF")) page = await open(new URL(lines(page.text)[0], page.url));
    return !page.text.includes("#EXTINF") || page.text.includes("#EXT-X-ENDLIST") ? "sem transmissão ao vivo" : "";
  } catch (error) {
    return error.cause?.code ?? error.message;
  }
}

/** Confere no máximo `limit` de cada vez e devolve os que falharam. */
async function failures(list, limit) {
  const queue = [...list];
  const failed = [];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (let channel = queue.shift(); channel; channel = queue.shift()) {
        const reason = await problem(channel);
        if (reason) failed.push({ ...channel, reason });
      }
    })
  );
  return failed;
}

// Abrir centenas de servidores de uma vez engasga a internet de casa: quem falha ganha outra chance, com mais calma.
const failed = await failures(await failures(channels, 24), 10);
for (const { id, reason, url } of failed) console.log(`Fora do ar: ${id} (${reason}). Site oficial: ${url}`);
console.log(`${channels.length - failed.length} de ${channels.length} canais no ar.`);
process.exitCode = failed.length ? 1 : 0;
