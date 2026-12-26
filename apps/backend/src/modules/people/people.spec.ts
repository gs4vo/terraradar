import assert from "node:assert/strict";
import { test } from "node:test";
import { PeopleService } from "./people.service";

const ANA = "a".repeat(24);
const BIA = "b".repeat(24);

test("quem aparece vê os outros, em um lugar aproximado e sem o segredo", () => {
  const people = new PeopleService();
  people.arrive(ANA, -23.55, -46.63, 0);
  const { people: seen } = people.arrive(BIA, 35.68, 139.69, 1000);
  assert.equal(seen.length, 1);
  assert.ok(Math.abs(seen[0]!.latitude + 23.5) <= 0.21);
  assert.notEqual(seen[0]!.latitude, -23.55);
  assert.ok(!JSON.stringify(seen).includes(ANA));
});

test("o aceno chega uma vez, e não dá para repetir seguido", () => {
  const people = new PeopleService();
  const ana = people.arrive(ANA, 0, 0, 0).you;
  const bia = people.arrive(BIA, 10, 10, 0).you;
  assert.deepEqual(people.wave(ANA, bia, 30_000), { sent: true });
  assert.deepEqual(people.wave(ANA, bia, 31_000), { sent: false });
  assert.deepEqual(people.wave(ANA, ana, 31_000), { sent: false });
  assert.equal(people.arrive(BIA, 10, 10, 32_000).waves[0]!.id, ana);
  assert.equal(people.arrive(BIA, 10, 10, 33_000).waves.length, 0);
});

test("quem fecha o app some, e quem não aparece não acena", () => {
  const people = new PeopleService();
  const { you } = people.arrive(ANA, 0, 0, 0);
  assert.deepEqual(people.wave(BIA, you, 10), { sent: false });
  assert.equal(people.look(60_000).people.length, 0);
  people.arrive(ANA, 0, 0, 70_000);
  people.leave(ANA);
  assert.equal(people.look(70_001).people.length, 0);
});

test("a chuva contada vale por uma hora e uma vez por aparelho", () => {
  const people = new PeopleService();
  people.tellRain(ANA, -23.55, -46.63, true, 0);
  people.tellRain(ANA, -23.55, -46.63, false, 1000);
  people.tellRain(BIA, -23.6, -46.7, true, 1000);
  people.tellRain("c".repeat(24), 40, 40, true, 1000);
  assert.deepEqual(people.rainNear(-23.5, -46.6, 2000), { yes: 1, no: 1 });
  assert.equal(people.rainNow(3_700_000).length, 0);
});
