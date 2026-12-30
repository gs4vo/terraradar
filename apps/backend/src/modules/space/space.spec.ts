import assert from "node:assert/strict";
import test from "node:test";
import { toAntennas } from "./antennas";
import { toCrews } from "./crew";
import { toEarthPhotos } from "./earth";
import { toLaunches } from "./launches";
import { orbitTrack, positionAt, toElements } from "./orbits";

const raw = (change: object = {}) => ({
  id: "a1",
  name: "Falcon 9 Block 5 | Starlink Group 1",
  net: "2027-01-04T00:11:00Z",
  net_precision: { abbrev: "MIN" },
  status: { id: 1 },
  launch_service_provider: { name: "SpaceX" },
  rocket: { configuration: { name: "Falcon 9" } },
  mission: { name: "Starlink Group 1", type: "Communications" },
  pad: { latitude: 34.632, longitude: -120.611, location: { name: "Vandenberg SFB, CA, USA" } },
  vid_urls: [
    { url: "https://www.youtube.com/watch?v=naooficial1", priority: 1, type: { name: "Unofficial Webcast" } },
    { url: "https://x.com/SpaceX/status/1", priority: 2, type: { name: "Official Webcast" } },
    { url: "https://www.youtube.com/watch?v=abcdefghijk", priority: 9, type: { name: "Official Webcast" } }
  ],
  ...change
});

test("lançamento vem em português, com o vídeo oficial", () => {
  const [launch] = toLaunches({ results: [raw()] });
  assert.equal(launch?.place, "Vandenberg, Califórnia");
  assert.equal(launch?.about, "Satélites de internet da Starlink");
  assert.equal(launch?.precision, "time");
  assert.equal(launch?.status, "go");
  assert.equal(launch?.video, "abcdefghijk");
});

test("data sem hora certa não vira hora, e lançamento sem lugar é ignorado", () => {
  const list = toLaunches({ results: [raw({ net_precision: { abbrev: "DAY" } }), raw({ net_precision: { abbrev: "M" } }), raw({ net_precision: null }), raw({ pad: {} })] });
  assert.deepEqual(list.map(({ precision }) => precision), ["day", "month", "later"]);
  assert.throws(() => toLaunches({ detail: "Request was throttled" }));
});

test("astronautas: comandante primeiro, sem repetir na troca de turma", () => {
  const person = (id: number, role: string, more = {}) => ({ role: { role }, astronaut: { id, name: `Pessoa ${id}`, nationality: [{ alpha_2_code: "US" }], image: { thumbnail_url: "https://outro.site/x.jpg" }, ...more } });
  const crews = toCrews({
    results: [
      { spacestation: { name: "International Space Station" }, crew: [person(1, "Flight Engineer"), person(2, "Commander")] },
      { spacestation: { name: "International Space Station" }, crew: [person(1, "Flight Engineer"), person(4, "Flight Engineer", { in_space: false })] },
      { spacestation: { name: "Tiangong space station" }, crew: [person(3, "Commander")] }
    ]
  });
  assert.deepEqual(crews.map(({ station, people }) => [station, people.map(({ id }) => id)]), [["iss", [2, 1]], ["tiangong", [3]]]);
  assert.equal(crews[0]!.people[0]!.photo, undefined);
});

test("a órbita volta ao mesmo ponto depois de uma volta e não passa da inclinação", () => {
  const elements = toElements([{ EPOCH: "2026-12-30T00:00:00.000000", MEAN_MOTION: 15.5, MEAN_MOTION_DOT: 0, ECCENTRICITY: 0.0005, INCLINATION: 41.5, RA_OF_ASC_NODE: 100, ARG_OF_PERICENTER: 20, MEAN_ANOMALY: 0 }]);
  const start = positionAt(elements, elements.epoch).position;
  const lap = positionAt(elements, elements.epoch + 86_400_000 / 15.5).position;
  assert.ok(Math.hypot(...start.map((value, i) => value - lap[i]!)) < 60);
  const track = orbitTrack(elements, elements.epoch);
  assert.ok(track.every(({ latitude, altitudeKm, speedKmh }) => Math.abs(latitude) < 42 && altitudeKm > 350 && altitudeKm < 450 && speedKmh > 27_000 && speedKmh < 28_000));
  assert.throws(() => toElements("No GP data found"));
});

test("foto da Terra inteira aponta para o arquivo do dia", () => {
  const [photo] = toEarthPhotos([{ image: "epic_1b_20261228010436", date: "2026-12-28 01:00:00", centroid_coordinates: { lat: -20.123, lon: 160 } }]);
  assert.equal(photo?.image, "https://epic.gsfc.nasa.gov/archive/natural/2026/12/28/jpg/epic_1b_20261228010436.jpg");
  assert.equal(photo?.time, "2026-12-28T01:00:00.000Z");
  assert.throws(() => toEarthPhotos([]));
});

test("antenas: só as naves conhecidas, com quem fala e quem escuta", () => {
  const sites = toAntennas(`<dsn><station name="gdscc" friendlyName="Goldstone"/><dish name="DSS14"><upSignal active="false" spacecraft="VGR1"/><downSignal active="true" spacecraft="VGR1"/><target name="VGR1"/><target name="DSN"/></dish><station name="mdscc"/><dish name="DSS63"><upSignal active="true" spacecraft="JNO"/><target name="JNO"/></dish></dsn>`);
  assert.deepEqual(sites.map(({ id, talks }) => [id, talks.map(({ dish, craft, receiving, sending }) => [dish, craft, receiving, sending])]), [
    ["goldstone", [["14", "Voyager 1", true, false]]],
    ["madrid", [["63", "Juno", false, true]]]
  ]);
});
