import assert from "node:assert/strict";
import test from "node:test";
import { groupEvents, highlights } from "./grouping";
import { WorldEvent } from "./types";

const now = Date.parse("2026-12-28T12:00:00Z");
const quake = (id: string, longitude: number, magnitude = 4.5): WorldEvent => ({
  id, kind: "quake", title: "Terremoto", time: "2026-12-28T10:00:00Z", latitude: 0, longitude, url: "", magnitude
});

test("junta os vizinhos e deixa os fortes e o escolhido de fora", () => {
  const events = [quake("forte", 0, 6.8), ...["a", "b", "c", "d", "e"].map((id, i) => quake(id, i)), quake("longe", 90)];
  const groups = groupEvents(events, 10, "a");
  assert.equal(groups.reduce((sum, { items }) => sum + items.length, 0), events.length);
  assert.equal(groups.find(({ lead }) => lead.id === "forte")!.items.length, 1);
  assert.equal(groups.find(({ lead }) => lead.id === "a")!.items.length, 1);
  assert.deepEqual(groups.find(({ items }) => items.length > 1)!.items.map(({ id }) => id), ["b", "c", "d", "e"]);
});

test("poucos vizinhos continuam separados, e de perto também", () => {
  assert.equal(groupEvents([quake("a", 0), quake("b", 1), quake("c", 2)], 10).length, 3);
  assert.equal(groupEvents(["a", "b", "c", "d"].map((id, i) => quake(id, i)), 0.5).length, 4);
});

test("um destaque por tipo, do mais importante para o menos", () => {
  const storm: WorldEvent = { ...quake("s", 9), kind: "storm", windKmh: 150, magnitude: undefined };
  const later: WorldEvent = { ...quake("w", 9), kind: "alert", level: 3, starts: "2026-12-29T12:00:00Z", ends: "2026-12-30T12:00:00Z" };
  const list = highlights([quake("x", 1, 5), quake("y", 2, 6), storm, later], now);
  assert.deepEqual(list.map(({ event }) => event.id), ["s", "y"]);
});
