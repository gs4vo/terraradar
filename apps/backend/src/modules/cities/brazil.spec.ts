import assert from "node:assert/strict";
import test from "node:test";
import { searchBrazil } from "./brazil";
import { mergeCities } from "./cities.service";

const names = (query: string) => mergeCities(searchBrazil(query), [], query).map((city) => `${city.name}/${city.region}`);

test("acha a cidade já pelo começo do nome", () => {
  assert.equal(names("grama")[0], "Gramado/Rio Grande do Sul");
  assert.equal(names("curi")[0], "Curitiba/Paraná");
  assert.equal(names("sao jo")[0]?.startsWith("São Jo"), true);
});

test("aceita sem acento, com apóstrofo e com a sigla do estado", () => {
  assert.equal(names("florianopolis")[0], "Florianópolis/Santa Catarina");
  assert.equal(names("alta floresta d'oeste")[0], "Alta Floresta D'Oeste/Rondônia");
  assert.deepEqual([names("toledo pr")[0], names("toledo mg")[0]], ["Toledo/Paraná", "Toledo/Minas Gerais"]);
});

test("cidade grande de fora não some atrás de uma pequena daqui", () => {
  const paris = { id: "p", name: "Paris", countryCode: "FR", latitude: 48.85, longitude: 2.35, population: 2_138_551 };
  assert.equal(mergeCities(searchBrazil("paris"), [paris], "paris")[0]?.id, "p");
});

test("a mesma cidade nas duas listas aparece uma vez", () => {
  const [gramado] = searchBrazil("gramado");
  const merged = mergeCities(searchBrazil("gramado"), [{ ...gramado!, id: "outro" }], "gramado");
  assert.equal(merged.filter((city) => city.name === "Gramado" && city.region === "Rio Grande do Sul").length, 1);
});
