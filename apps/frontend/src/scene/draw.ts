export type Ctx = CanvasRenderingContext2D;

export function stroke(g: Ctx, ...points: number[]): void {
  g.beginPath();
  g.moveTo(points[0]!, points[1]!);
  for (let index = 2; index < points.length; index += 2) {
    g.lineTo(points[index]!, points[index + 1]!);
  }
  g.stroke();
}

export function dot(g: Ctx, x: number, y: number, radius: number): void {
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fill();
}
