import assert from "node:assert/strict";
import test from "node:test";
import { ConfigService } from "@nestjs/config";
import { CacheService } from "./cache.service";

const create = () => new CacheService({ get: () => undefined } as unknown as ConfigService);
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

test("chamadas simultâneas fazem uma única busca externa", async () => {
  const cache = create();
  let calls = 0;
  const loader = async () => {
    calls += 1;
    await tick();
    return calls;
  };
  const values = await Promise.all([1, 2, 3].map(() => cache.staleWhileRevalidate("a", 60, 120, loader)));
  assert.deepEqual(values, [1, 1, 1]);
});

test("valor vencido é devolvido na hora e renovado em segundo plano", async () => {
  const cache = create();
  let value = "antigo";
  const read = () => cache.staleWhileRevalidate("b", -1, 120, async () => value);
  assert.equal(await read(), "antigo");
  value = "novo";
  assert.equal(await read(), "antigo");
  await tick();
  assert.equal(await read(), "novo");
});

test("fonte fora do ar não derruba quem já tem valor guardado", async () => {
  const cache = create();
  await cache.staleWhileRevalidate("c", -1, 120, async () => 1);
  assert.equal(await cache.staleWhileRevalidate("c", -1, 120, () => Promise.reject(new Error("fora"))), 1);
  await assert.rejects(cache.staleWhileRevalidate("d", 1, 1, () => Promise.reject(new Error("fora"))));
});
