import { COASTLINE_BASE64 } from "./coastline.data";

const KM_PER_DEGREE = 111.32;
let points: Int16Array | undefined;

function coastline(): Int16Array {
  if (!points) {
    const buffer = Buffer.from(COASTLINE_BASE64, "base64");
    points = new Int16Array(buffer.length / 2);
    for (let index = 0; index < points.length; index += 1) {
      points[index] = buffer.readInt16LE(index * 2);
    }
  }
  return points;
}

/** Distância aproximada até o litoral, em km. Boa o bastante para escolher uma paisagem. */
export function distanceToCoastKm(latitude: number, longitude: number): number {
  const data = coastline();
  const scale = Math.cos((latitude * Math.PI) / 180);
  let best = Infinity;

  for (let index = 0; index < data.length; index += 2) {
    const dy = data[index + 1]! / 100 - latitude;
    if (Math.abs(dy) > 3) {
      continue;
    }
    let dx = Math.abs(data[index]! / 100 - longitude);
    if (dx > 180) {
      dx = 360 - dx;
    }
    const squared = dy * dy + dx * scale * (dx * scale);
    if (squared < best) {
      best = squared;
    }
  }

  return Math.sqrt(best) * KM_PER_DEGREE;
}

export function distanceKm(latA: number, lonA: number, latB: number, lonB: number): number {
  const toRad = Math.PI / 180;
  const dLat = (latB - latA) * toRad;
  const dLon = (lonB - lonA) * toRad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(latA * toRad) * Math.cos(latB * toRad) * Math.sin(dLon / 2) ** 2;
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
