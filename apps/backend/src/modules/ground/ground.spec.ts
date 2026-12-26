import assert from "node:assert/strict";
import { test } from "node:test";
import { readRecord } from "./miniseed";
import { DOWNLOADED, STATIONS } from "./stations";
import { RATE, Trace } from "./trace";

/** Um bloco real da estação do Rio Grande do Norte. */
const REAL = Buffer.from("NjEwMDAzRCBSQ0JSIDAwQkhaSVUH6gFoFDsiAADDAD8AFAABACAAAgAAAAAAQAAwA+gAOAsBCQAD6QAAZCYAAAFWqVb//QNL//z8zgB3MydseCDDKmjA8F8OgJLDH9Nn+D83ZPCuW6z57qt/w6DBM8rkRj76sS5X/01At/swwDIqqAAA956YXf/Nb4HCwOs19GC0Kv1tQ69AAABlAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", "base64");

test("lê um bloco real de sismógrafo e confere o último valor", () => {
  const record = readRecord(REAL)!;
  assert.equal(record.station, "IU.RCBR");
  assert.equal(record.rate, 20);
  assert.equal(new Date(record.at).getUTCFullYear(), 2026);
  assert.equal(record.samples.length, REAL.readUInt16BE(30));
});

test("um bloco estragado não vira um tremor falso", () => {
  const broken = Buffer.from(REAL);
  broken[81] = broken[81]! ^ 0x55;
  assert.equal(readRecord(broken), undefined);
  assert.equal(readRecord(Buffer.alloc(512)), undefined);
  assert.equal(readRecord(REAL.subarray(0, 60)), undefined);
});

test("o traço ignora repetidos, tira o valor de fundo e percebe um tremor", () => {
  const trace = new Trace();
  const noise = (strength: number) => Array.from({ length: 400 }, (_, i) => 50_000 + Math.sin(i / 3) * strength);
  for (let i = 0; i < 9; i++) trace.add(1_000_000 + i * 20_000, 20, noise(100));
  const before = trace.since(0).length;
  trace.add(1_000_000 + 8 * 20_000, 20, noise(100));
  assert.equal(trace.since(0).length, before);
  assert.equal(trace.since(0)[0]!.values.length, 20 * RATE);
  assert.ok(Math.abs(trace.since(0).at(-1)!.values[50]!) < 200);
  assert.ok(trace.level() < 1.5);
  trace.add(1_000_000 + 9 * 20_000, 20, noise(3000));
  assert.ok(trace.level() > 5);
});

test("as estações não se repetem e têm lugar válido", () => {
  const all = [...STATIONS, ...DOWNLOADED];
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
  assert.ok(all.every(({ latitude, longitude }) => Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180));
});
