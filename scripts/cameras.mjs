// Confere se as câmeras da seleção estão no ar e se o dono deixa mostrar em outros sites.
// As transmissões do YouTube trocam de endereço de vez em quando: rode "npm run cameras" e
// atualize apps/frontend/src/lib/cameras.json com o novo endereço do mesmo canal.
// Leva uns 3 minutos de propósito: com muitos pedidos seguidos, o YouTube para de responder.
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

const cameras = JSON.parse(await readFile(new URL("../apps/frontend/src/lib/cameras.json", import.meta.url), "utf8"));
const headers = { "Accept-Language": "pt-BR", Referer: "https://example.com/" };
const open = async (path) => (await fetch(`https://www.youtube.com/${path}`, { headers })).text();
let broken = 0;

for (const { id, video, channel } of cameras) {
  // Sem vídeo fixo, o player mostra o que o canal estiver transmitindo.
  const current = video ?? /watch\?v=([\w-]{11})/.exec(await open(`embed/live_stream?channel=${channel}`))?.[1];
  const html = current ? await open(`watch?v=${current}`) : "";
  if (html.includes('"LOGIN_REQUIRED"')) {
    console.log("O YouTube recusou a conferência automática agora. Tente de novo amanhã.");
    process.exit(2);
  }
  if (!html.includes('"isLiveNow":true') || !html.includes('"playableInEmbed":true')) {
    broken += 1;
    console.log(`Fora do ar: ${id}. Procure em https://www.youtube.com/channel/${channel}/streams`);
  }
  await wait(2000);
}
console.log(`${cameras.length - broken} de ${cameras.length} câmeras no ar.`);
process.exitCode = broken > 0 ? 1 : 0;
