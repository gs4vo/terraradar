import type { Map as MapLibreMap } from "maplibre-gl";

export const MAP_SYMBOLS = {
  earthquake: "wm-earthquake",
  earthquakeCluster: "wm-earthquake-cluster",
  eventCluster: "wm-event-cluster",
  wildfire: "wm-wildfire",
  storm: "wm-storm",
  volcano: "wm-volcano",
  flood: "wm-flood",
  event: "wm-event",
  fireCluster: "wm-fire-cluster",
  aircraft: "wm-aircraft",
  ship: "wm-ship",
  satellite: "wm-satellite",
  airGood: "wm-air-good",
  airFair: "wm-air-fair",
  airPoor: "wm-air-poor",
  airBad: "wm-air-bad",
  airSevere: "wm-air-severe",
  rainLight: "wm-rain-light",
  rainModerate: "wm-rain-moderate",
  rainHeavy: "wm-rain-heavy",
  wind: "wm-wind"
} as const;

type IconPainter = (context: CanvasRenderingContext2D) => void;

const iconPainters: Record<string, IconPainter> = {
  [MAP_SYMBOLS.earthquake]: drawEarthquake,
  [MAP_SYMBOLS.earthquakeCluster]: (context) => drawCluster(context, "#ff8f5b", "diamond"),
  [MAP_SYMBOLS.eventCluster]: (context) => drawCluster(context, "#55d6ff", "hexagon"),
  [MAP_SYMBOLS.wildfire]: drawFire,
  [MAP_SYMBOLS.storm]: drawStorm,
  [MAP_SYMBOLS.volcano]: drawVolcano,
  [MAP_SYMBOLS.flood]: drawFlood,
  [MAP_SYMBOLS.event]: drawEvent,
  [MAP_SYMBOLS.fireCluster]: (context) => drawCluster(context, "#ff7a45", "hexagon"),
  [MAP_SYMBOLS.aircraft]: drawAircraft,
  [MAP_SYMBOLS.ship]: drawShip,
  [MAP_SYMBOLS.satellite]: drawSatellite,
  [MAP_SYMBOLS.airGood]: (context) => drawAirStation(context, "#67e8a5"),
  [MAP_SYMBOLS.airFair]: (context) => drawAirStation(context, "#d4e76c"),
  [MAP_SYMBOLS.airPoor]: (context) => drawAirStation(context, "#f4c15d"),
  [MAP_SYMBOLS.airBad]: (context) => drawAirStation(context, "#ff914d"),
  [MAP_SYMBOLS.airSevere]: (context) => drawAirStation(context, "#ef5b6f"),
  [MAP_SYMBOLS.rainLight]: (context) => drawRain(context, "#6ec9ff", 1),
  [MAP_SYMBOLS.rainModerate]: (context) => drawRain(context, "#55e2dc", 2),
  [MAP_SYMBOLS.rainHeavy]: (context) => drawRain(context, "#ffe184", 3),
  [MAP_SYMBOLS.wind]: drawWind
};

export function ensureMapSymbols(map: MapLibreMap) {
  Object.entries(iconPainters).forEach(([id, painter]) => {
    if (!map.hasImage(id)) {
      map.addImage(id, renderIcon(painter), { pixelRatio: 2 });
    }
  });
}

export function eventSymbolForCategory(category?: string) {
  const normalized = category?.toLowerCase() ?? "";
  if (normalized.includes("wildfire") || normalized.includes("fire")) return MAP_SYMBOLS.wildfire;
  if (normalized.includes("storm") || normalized.includes("cyclone") || normalized.includes("hurricane")) return MAP_SYMBOLS.storm;
  if (normalized.includes("volcano")) return MAP_SYMBOLS.volcano;
  if (normalized.includes("flood") || normalized.includes("water")) return MAP_SYMBOLS.flood;
  return MAP_SYMBOLS.event;
}

function renderIcon(painter: IconPainter) {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D is required to create map symbols.");
  }
  context.scale(2, 2);
  context.lineCap = "round";
  context.lineJoin = "round";
  painter(context);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function drawEarthquake(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(24, 3);
  context.lineTo(45, 24);
  context.lineTo(24, 45);
  context.lineTo(3, 24);
  context.closePath();
  context.fillStyle = "rgba(26, 12, 18, 0.94)";
  context.fill();
  context.strokeStyle = "#ff6b6b";
  context.lineWidth = 2;
  context.stroke();

  context.beginPath();
  context.moveTo(22, 8);
  context.lineTo(18, 19);
  context.lineTo(25, 22);
  context.lineTo(20, 30);
  context.lineTo(27, 32);
  context.lineTo(24, 41);
  context.strokeStyle = "#fff4eb";
  context.lineWidth = 3;
  context.stroke();
}

function drawCluster(context: CanvasRenderingContext2D, color: string, shape: "hexagon" | "diamond") {
  context.beginPath();
  if (shape === "diamond") {
    context.moveTo(24, 2);
    context.lineTo(46, 24);
    context.lineTo(24, 46);
    context.lineTo(2, 24);
  } else {
    for (let index = 0; index < 6; index += 1) {
      const angle = Math.PI / 3 * index - Math.PI / 2;
      const x = 24 + Math.cos(angle) * 22;
      const y = 24 + Math.sin(angle) * 22;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
  }
  context.closePath();
  context.fillStyle = "rgba(7, 17, 31, 0.94)";
  context.fill();
  context.strokeStyle = color;
  context.lineWidth = 2.5;
  context.stroke();
}

function drawFire(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(25, 3);
  context.bezierCurveTo(29, 11, 39, 14, 38, 27);
  context.bezierCurveTo(37, 39, 30, 45, 22, 45);
  context.bezierCurveTo(11, 45, 6, 36, 9, 27);
  context.bezierCurveTo(11, 21, 16, 18, 16, 10);
  context.bezierCurveTo(21, 13, 24, 18, 24, 23);
  context.bezierCurveTo(29, 17, 29, 10, 25, 3);
  context.closePath();
  fillWithHalo(context, "#ff6b35");

  context.beginPath();
  context.moveTo(24, 23);
  context.bezierCurveTo(30, 30, 29, 39, 22, 41);
  context.bezierCurveTo(16, 37, 17, 29, 24, 23);
  context.fillStyle = "#ffe184";
  context.fill();
}

function drawStorm(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(10, 27);
  context.bezierCurveTo(6, 18, 13, 13, 20, 15);
  context.bezierCurveTo(24, 6, 38, 9, 38, 20);
  context.bezierCurveTo(45, 21, 45, 31, 37, 32);
  context.lineTo(14, 32);
  context.bezierCurveTo(8, 32, 6, 29, 10, 27);
  context.closePath();
  fillWithHalo(context, "#79b8ff");

  context.beginPath();
  context.moveTo(26, 29);
  context.lineTo(20, 39);
  context.lineTo(26, 38);
  context.lineTo(22, 46);
  context.lineTo(35, 34);
  context.lineTo(28, 35);
  context.lineTo(33, 29);
  context.closePath();
  context.fillStyle = "#ffe184";
  context.fill();
  context.strokeStyle = "#07111f";
  context.lineWidth = 1.5;
  context.stroke();
}

function drawVolcano(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(4, 42);
  context.lineTo(18, 15);
  context.lineTo(24, 21);
  context.lineTo(29, 13);
  context.lineTo(45, 42);
  context.closePath();
  fillWithHalo(context, "#d99c65");

  context.beginPath();
  context.moveTo(18, 15);
  context.lineTo(24, 21);
  context.lineTo(29, 13);
  context.strokeStyle = "#ff6b35";
  context.lineWidth = 3;
  context.stroke();

  context.beginPath();
  context.arc(24, 8, 4, 0, Math.PI * 2);
  context.arc(31, 5, 3, 0, Math.PI * 2);
  context.fillStyle = "#cbd5e1";
  context.fill();
}

function drawFlood(context: CanvasRenderingContext2D) {
  context.strokeStyle = "#69d9ff";
  context.lineWidth = 4;
  context.shadowColor = "#07111f";
  context.shadowBlur = 3;
  for (let row = 0; row < 3; row += 1) {
    const y = 15 + row * 10;
    context.beginPath();
    context.moveTo(4, y);
    context.bezierCurveTo(10, y - 5, 15, y + 5, 21, y);
    context.bezierCurveTo(27, y - 5, 33, y + 5, 44, y);
    context.stroke();
  }
  context.shadowBlur = 0;
}

function drawEvent(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(24, 3);
  context.lineTo(29, 18);
  context.lineTo(45, 24);
  context.lineTo(29, 29);
  context.lineTo(24, 45);
  context.lineTo(19, 29);
  context.lineTo(3, 24);
  context.lineTo(19, 18);
  context.closePath();
  fillWithHalo(context, "#55d6ff");
  context.beginPath();
  context.arc(24, 24, 4, 0, Math.PI * 2);
  context.fillStyle = "#07111f";
  context.fill();
}

function drawAircraft(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(24, 2);
  context.lineTo(29, 19);
  context.lineTo(43, 25);
  context.lineTo(43, 30);
  context.lineTo(29, 28);
  context.lineTo(28, 39);
  context.lineTo(34, 43);
  context.lineTo(34, 46);
  context.lineTo(24, 43);
  context.lineTo(14, 46);
  context.lineTo(14, 43);
  context.lineTo(20, 39);
  context.lineTo(19, 28);
  context.lineTo(5, 30);
  context.lineTo(5, 25);
  context.lineTo(19, 19);
  context.closePath();
  fillWithHalo(context, "#d8f7ff");
}

function drawShip(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(24, 3);
  context.lineTo(38, 32);
  context.lineTo(32, 42);
  context.lineTo(16, 42);
  context.lineTo(10, 32);
  context.closePath();
  fillWithHalo(context, "#7bdcff");

  context.beginPath();
  context.moveTo(24, 11);
  context.lineTo(24, 31);
  context.moveTo(18, 23);
  context.lineTo(30, 23);
  context.strokeStyle = "#07111f";
  context.lineWidth = 2;
  context.stroke();

  context.beginPath();
  context.moveTo(5, 45);
  context.bezierCurveTo(12, 40, 18, 50, 25, 45);
  context.bezierCurveTo(32, 40, 37, 50, 44, 45);
  context.strokeStyle = "#a8efff";
  context.lineWidth = 2;
  context.stroke();
}

function drawSatellite(context: CanvasRenderingContext2D) {
  context.save();
  context.translate(24, 24);
  context.rotate(-Math.PI / 4);
  context.fillStyle = "#72cfff";
  context.strokeStyle = "#07111f";
  context.lineWidth = 2;
  context.fillRect(-22, -8, 13, 16);
  context.strokeRect(-22, -8, 13, 16);
  context.fillRect(9, -8, 13, 16);
  context.strokeRect(9, -8, 13, 16);
  context.fillStyle = "#f4c15d";
  context.fillRect(-7, -10, 14, 20);
  context.strokeRect(-7, -10, 14, 20);
  context.beginPath();
  context.moveTo(-18, -8);
  context.lineTo(-18, 8);
  context.moveTo(-13, -8);
  context.lineTo(-13, 8);
  context.moveTo(13, -8);
  context.lineTo(13, 8);
  context.moveTo(18, -8);
  context.lineTo(18, 8);
  context.strokeStyle = "rgba(7, 17, 31, 0.7)";
  context.lineWidth = 1;
  context.stroke();
  context.restore();
}

function drawAirStation(context: CanvasRenderingContext2D, color: string) {
  drawCluster(context, color, "hexagon");
  context.beginPath();
  context.arc(24, 24, 4, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(24, 24, 10, -0.75, 0.75);
  context.stroke();
  context.beginPath();
  context.arc(24, 24, 10, Math.PI - 0.75, Math.PI + 0.75);
  context.stroke();
}

function drawRain(context: CanvasRenderingContext2D, color: string, drops: number) {
  const positions = drops === 1 ? [24] : drops === 2 ? [16, 31] : [10, 24, 38];
  positions.forEach((x, index) => {
    const y = drops === 3 && index !== 1 ? 18 : 11;
    context.beginPath();
    context.moveTo(x, y);
    context.bezierCurveTo(x - 7, y + 10, x - 8, y + 15, x - 8, y + 21);
    context.bezierCurveTo(x - 8, y + 31, x + 8, y + 31, x + 8, y + 21);
    context.bezierCurveTo(x + 8, y + 15, x + 7, y + 10, x, y);
    context.closePath();
    fillWithHalo(context, color);
  });
}

function drawWind(context: CanvasRenderingContext2D) {
  context.strokeStyle = "#bcecff";
  context.lineWidth = 3;
  context.shadowColor = "#07111f";
  context.shadowBlur = 3;
  context.beginPath();
  context.moveTo(4, 17);
  context.bezierCurveTo(14, 13, 25, 13, 39, 18);
  context.lineTo(34, 12);
  context.moveTo(39, 18);
  context.lineTo(32, 21);
  context.moveTo(8, 29);
  context.bezierCurveTo(19, 25, 29, 27, 43, 33);
  context.stroke();
  context.shadowBlur = 0;
}

function fillWithHalo(context: CanvasRenderingContext2D, color: string) {
  context.strokeStyle = "#07111f";
  context.lineWidth = 5;
  context.stroke();
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = "rgba(255, 255, 255, 0.65)";
  context.lineWidth = 1.2;
  context.stroke();
}
