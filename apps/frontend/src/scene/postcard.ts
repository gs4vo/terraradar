import { Forecast } from "../lib/types";
import { LandscapeId } from "./landscapes";
import { Place, SkyScene } from "./SkyScene";

const WIDTH = 432;
const HEIGHT = 648;
const SCALE = 2.5;
const FONT = '"Figtree Variable", system-ui, sans-serif';
/** O que o CSS da página define e um SVG solto não enxerga. */
const STYLES = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "opacity", "display"];

export interface PostcardText {
  city: string;
  when: string;
  temperature: string;
  condition: string;
  sentence: string;
}

/** Monta a paisagem fora da tela, sempre no mesmo tamanho, e devolve uma foto dela. */
export async function postcard(forecast: Forecast, landscape: LandscapeId, place: Place, hour: number, text: PostcardText): Promise<Blob> {
  const root = document.createElement("div");
  root.style.cssText = `position:fixed;left:-9999px;top:0;width:${WIDTH}px;color:#fff`;
  root.inert = true;
  root.innerHTML = `<section class="sky" style="height:${HEIGHT}px"><svg></svg><canvas></canvas><canvas></canvas><div class="flash"></div></section><canvas></canvas>`;
  document.body.append(root);
  const [street, rain, ambient] = root.querySelectorAll("canvas");
  const art = root.querySelector("svg")!;
  const sky = root.querySelector("section")!;
  let shown = -1;
  const scene = new SkyScene(
    { root, sky, art, street: street!, rain: rain!, ambient: ambient!, flash: root.querySelector<HTMLElement>(".flash")! },
    (time) => (shown = time)
  );

  try {
    scene.setForecast(forecast, landscape, place, true);
    if (hour > 0) scene.goTo(hour, 1);
    const deadline = performance.now() + 3000;
    while (Math.round(shown) !== hour && performance.now() < deadline) await frame();
    // Mais dois quadros para a rua e a chuva serem desenhadas.
    await frame();
    await frame();

    const canvas = document.createElement("canvas");
    canvas.width = WIDTH * SCALE;
    canvas.height = HEIGHT * SCALE;
    const g = canvas.getContext("2d")!;
    g.scale(SCALE, SCALE);
    const background = g.createLinearGradient(0, 0, 0, HEIGHT);
    background.addColorStop(0.12, root.style.getPropertyValue("--sky-top"));
    background.addColorStop(0.82, root.style.getPropertyValue("--sky-low"));
    g.fillStyle = background;
    g.fillRect(0, 0, WIDTH, HEIGHT);
    g.drawImage(await toImage(art), 0, 0, WIDTH, HEIGHT);
    g.drawImage(street!, 0, 0, WIDTH, HEIGHT);
    g.drawImage(rain!, 0, 0, WIDTH, HEIGHT);
    await document.fonts.load(`600 20px ${FONT}`);
    drawLabels(g, art);
    drawText(g, text);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Imagem vazia"))), "image/jpeg", 0.92)
    );
  } finally {
    scene.destroy();
    root.remove();
  }
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

async function toImage(art: SVGSVGElement): Promise<HTMLImageElement> {
  // Os textos dependem da fonte do site, e o marcador e os pássaros só fazem sentido em movimento.
  const skipped = 'text, .birds, .shooting, [data-part="marker"]';
  const copy = art.cloneNode(true) as SVGSVGElement;
  const originals = art.querySelectorAll<SVGElement>("*");
  copy.querySelectorAll<SVGElement>("*").forEach((element, index) => {
    const computed = getComputedStyle(originals[index]!);
    STYLES.forEach((name) => element.style.setProperty(name, computed.getPropertyValue(name)));
  });
  copy.querySelectorAll(skipped).forEach((element) => element.remove());
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
  copy.setAttribute("width", String(WIDTH * SCALE));
  copy.setAttribute("height", String(HEIGHT * SCALE));
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  return image;
}

/** Temperaturas e horas ao longo da rua, nas mesmas posições da cena. */
function drawLabels(g: CanvasRenderingContext2D, art: SVGSVGElement): void {
  g.textAlign = "center";
  art.querySelectorAll("text").forEach((label) => {
    const axis = label.classList.contains("axis");
    g.font = `${axis ? 500 : 600} ${axis ? 13 : 14}px ${FONT}`;
    g.fillStyle = label.classList.contains("rain") ? "#a9deff" : "#fff";
    g.fillText(label.textContent ?? "", Number(label.getAttribute("x")), Number(label.getAttribute("y")));
  });
}

function drawText(g: CanvasRenderingContext2D, text: PostcardText): void {
  const left = 26;
  g.fillStyle = "#fff";
  g.textAlign = "right";
  g.font = `600 15px ${FONT}`;
  g.fillText("terraradar.com.br", WIDTH - left, 44);
  g.textAlign = "left";
  g.font = `700 25px ${FONT}`;
  g.fillText(text.city, left, 46, WIDTH - 2 * left - 150);
  g.font = `600 16px ${FONT}`;
  g.fillText(text.when, left, 72);
  g.font = `500 128px ${FONT}`;
  g.fillText(text.temperature, left - 6, 184);
  g.font = `600 23px ${FONT}`;
  g.fillText(text.condition, left, 218);
  g.font = `400 16px ${FONT}`;
  let line = "";
  let y = 242;
  for (const word of text.sentence.split(" ")) {
    if (line && g.measureText(`${line} ${word}`).width > 205) {
      g.fillText(line, left, y);
      y += 22;
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  g.fillText(line, left, y);
}
