import assert from "node:assert/strict";
import test from "node:test";
import geomagnetism from "geomagnetism";
import { compassName, Direction, moonDirection, overheadDirection, project, starDirection, sunDirection, toDirection, toVector, viewFrom, viewTo } from "./astro";

const apart = (a: Direction, b: Direction) => {
  const [p, q] = [toVector(a), toVector(b)];
  return (Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])) * 180) / Math.PI;
};
const near = (value: number, expected: number, margin: number) => assert.ok(Math.abs(value - expected) <= margin, `${value} longe de ${expected}`);

test("no eclipse total de abril de 2024, a lua está na frente do sol", () => {
  const nazas = { latitude: 25.29, longitude: -104.14 };
  const time = Date.parse("2024-04-08T18:17:20Z");
  assert.ok(apart(sunDirection(nazas, time), moonDirection(nazas, time)) < 0.6);
  near(sunDirection(nazas, time).altitude, 69.8, 1);
});

test("na lua cheia, a lua nasce do lado oposto ao sol", () => {
  // Eclipse lunar total de 14 de março de 2025.
  const place = { latitude: -23.55, longitude: -46.63 };
  const time = Date.parse("2025-03-14T06:59:00Z");
  near(apart(sunDirection(place, time), moonDirection(place, time)), 180, 2);
});

test("ao meio-dia o sol fica ao norte em Porto Alegre no inverno, e à tarde vai para o oeste", () => {
  const place = { latitude: -30.03, longitude: -51.2 };
  assert.equal(compassName(sunDirection(place, Date.parse("2026-06-21T15:27:00Z")).azimuth), "norte");
  assert.equal(compassName(sunDirection(place, Date.parse("2026-06-21T20:00:00Z")).azimuth), "noroeste");
  near(sunDirection(place, Date.parse("2026-06-21T15:27:00Z")).altitude, 36.5, 0.5);
});

test("o Cruzeiro do Sul gira em volta do polo sul e nunca se põe em Porto Alegre", () => {
  for (let hour = 0; hour < 24; hour += 1) {
    const { altitude } = starDirection({ latitude: -35, longitude: -51 }, Date.UTC(2026, 0, 1, hour), 12.443, -63.099);
    assert.ok(altitude > 5 && altitude < 65);
  }
  near(starDirection({ latitude: 50, longitude: 10 }, Date.now(), 2.53, 89.264).altitude, 50, 0.8);
});

test("a Estação em cima da cidade fica no alto; longe, some no horizonte", () => {
  const place = { latitude: -5.8, longitude: -35.2 };
  near(overheadDirection(place, { ...place, altitudeKm: 420 }).altitude, 90, 0.01);
  const north = overheadDirection(place, { latitude: 4.2, longitude: -35.2, altitudeKm: 420 });
  assert.equal(compassName(north.azimuth), "norte");
  assert.ok(north.altitude > 10 && north.altitude < 20);
  assert.ok(overheadDirection(place, { latitude: 40, longitude: 140, altitudeKm: 420 }).altitude < -45);
});

test("o sensor vira a vista: deitado olha para o chão, em pé olha para a frente", () => {
  near(toDirection(viewFrom(0, 0, 0, 0).look).altitude, -90, 0.01);
  near(toDirection(viewFrom(0, 0, 0, 0).up).azimuth, 0, 0.01);
  const standing = viewFrom(0, 90, 0, 0);
  near(standing.look[1], 1, 1e-9);
  near(standing.up[2], 1, 1e-9);
  // O giro do aparelho cresce no sentido anti-horário: 90 graus é o oeste.
  assert.equal(compassName(toDirection(viewFrom(90, 90, 0, 0).look).azimuth), "oeste");
  near(toDirection(viewFrom(0, 130, 0, 0).look).altitude, 40, 0.01);
  // Com o aparelho em pé e girado de lado, "para cima" continua sendo para cima na tela.
  near(viewFrom(0, 0, -90, 90).up[2], 1, 1e-9);
});

test("o que está à direita do olhar cai à direita na tela, e o mais alto cai em cima", () => {
  const view = viewTo({ azimuth: 90, altitude: 10 });
  assert.ok(project(view, toVector({ azimuth: 100, altitude: 10 })).x > 0);
  assert.ok(project(view, toVector({ azimuth: 90, altitude: 20 })).y < 0);
  assert.ok(project(view, toVector({ azimuth: 270, altitude: 0 })).ahead < 0);
});

test("a correção da bússola vale para o Brasil", () => {
  const { decl } = geomagnetism.model(new Date("2026-12-26"), { allowOutOfBoundsModel: true }).point([-23.55, -46.63]);
  assert.ok(decl < -19 && decl > -25, String(decl));
});
