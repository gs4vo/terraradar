import assert from "node:assert/strict";
import test from "node:test";
import { areaKm2, chooseShapes, outlineOf, Point } from "./shapes";

const square = (size: number): Point[] => [[0, 0], [size, 0], [size, size], [0, size], [0, 0]];

test("escolhe os desastres mais graves que ainda valem", () => {
  const listed = (eventtype: string, eventid: number, change = {}) => ({
    properties: {
      eventtype, eventid, eventname: "ZITA-26", alertlevel: "Green", iscurrent: "true", country: "Brazil", todate: "2026-12-24T06:00:00",
      url: { report: "https://www.gdacs.org/report.aspx", geometry: "https://www.gdacs.org/gdacsapi/x" }, ...change
    }
  });
  const shapes = chooseShapes([
    ...[1, 2, 3, 4, 5].map((id) => listed("WF", id, { severitydata: { severity: id * 100 } })),
    listed("TC", 10),
    listed("TC", 11, { iscurrent: "false" }),
    listed("FL", 12, { url: { geometry: "https://malvado.example/" } }),
    listed("EQ", 13)
  ]);
  assert.deepEqual(shapes.map(({ id }) => id), ["gdacs-10", "gdacs-5", "gdacs-4", "gdacs-3"]);
  assert.equal(shapes[0]!.title, "Ciclone Zita");
});

test("usa o vento do instante, e não o caminho todo do ciclone", () => {
  const drawn = (polygonlabel: string, size: number) => ({ geometry: { type: "Polygon", coordinates: [square(size)] }, properties: { Class: "Poly_Green", polygonlabel } });
  assert.deepEqual(outlineOf("storm", [drawn("60 km/h", 9), drawn("24/12 06:00", 2)]), square(2));
  assert.equal(outlineOf("flood", [drawn("24/12 06:00", 2)]), null);
  assert.equal(outlineOf("storm", [drawn("24/12 06:00", 0)]), null);
});

test("área e contorno simplificado", () => {
  assert.ok(Math.abs(areaKm2(square(1)) - 12_364) < 30);
  const circle = Array.from({ length: 2001 }, (_, i): Point => [Math.cos((i / 1000) * Math.PI), Math.sin((i / 1000) * Math.PI)]);
  const outline = outlineOf("fire", [{ geometry: { type: "Polygon", coordinates: [circle] }, properties: { Class: "Poly_area" } }])!;
  assert.ok(outline.length > 12 && outline.length < 80, String(outline.length));
  assert.ok(Math.abs(areaKm2(outline) / areaKm2(circle) - 1) < 0.02);
});
