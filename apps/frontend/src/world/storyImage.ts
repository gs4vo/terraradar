import { Story } from "../lib/today";

const WIDTH = 1080;
const HEIGHT = 1350;
const MAP_HEIGHT = 860;
const MARGIN = 72;
const FONT = '"Figtree Variable", system-ui, sans-serif';

/** Um cartão de "A Terra hoje" como imagem: o mapa em cima e o texto embaixo. */
export async function storyImage(map: HTMLCanvasElement, story: Pick<Story, "kicker" | "title" | "text" | "color">): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext("2d")!;
  const space = g.createLinearGradient(0, 0, 0, HEIGHT);
  space.addColorStop(0, "#14163f");
  space.addColorStop(1, "#33377a");
  g.fillStyle = space;
  g.fillRect(0, 0, WIDTH, HEIGHT);

  // Preenche a área toda sem esticar: o que sobra dos lados é cortado.
  const zoom = Math.max(WIDTH / map.width, MAP_HEIGHT / map.height);
  g.save();
  g.beginPath();
  g.rect(0, 0, WIDTH, MAP_HEIGHT);
  g.clip();
  g.drawImage(map, (WIDTH - map.width * zoom) / 2, (MAP_HEIGHT - map.height * zoom) / 2, map.width * zoom, map.height * zoom);
  g.restore();

  await document.fonts.load(`700 40px ${FONT}`);
  g.fillStyle = "#10222c";
  g.fillRect(0, MAP_HEIGHT, WIDTH, HEIGHT - MAP_HEIGHT);
  g.fillStyle = story.color;
  g.fillRect(0, MAP_HEIGHT, WIDTH, 10);
  g.font = `400 20px ${FONT}`;
  g.textAlign = "right";
  const credit = g.measureText("© OpenMapTiles © OpenStreetMap").width;
  g.fillStyle = "#10222ccc";
  g.fillRect(WIDTH - credit - 40, MAP_HEIGHT - 44, credit + 40, 44);
  g.fillStyle = "#fff";
  g.fillText("© OpenMapTiles © OpenStreetMap", WIDTH - 20, MAP_HEIGHT - 18);
  g.textAlign = "left";
  g.fillStyle = "#ffd257";
  g.font = `600 34px ${FONT}`;
  g.fillText(story.kicker, MARGIN, 926, WIDTH - 2 * MARGIN);
  g.fillStyle = "#fff";
  g.font = `700 68px ${FONT}`;
  const y = write(g, story.title, 1000, 70, 2);
  g.font = `400 34px ${FONT}`;
  write(g, story.text, y + 54, 43, 4);
  g.font = `600 30px ${FONT}`;
  g.fillStyle = "#a9bec7";
  g.fillText("terraradar.com.br", MARGIN, HEIGHT - 38);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Imagem vazia"))), "image/jpeg", 0.92)
  );
}

/** Escreve em várias linhas e devolve a altura da última. */
function write(g: CanvasRenderingContext2D, text: string, top: number, lineHeight: number, maxLines: number): number {
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && g.measureText(longer).width > WIDTH - 2 * MARGIN) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) shown[maxLines - 1] += "…";
  shown.forEach((line, index) => g.fillText(line, MARGIN, top + index * lineHeight));
  return top + (shown.length - 1) * lineHeight;
}
