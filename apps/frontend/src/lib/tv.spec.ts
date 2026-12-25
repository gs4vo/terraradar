import assert from "node:assert/strict";
import test from "node:test";
import { find, loadChannels, placeOf, surpriseChannel, TV_FILTERS, TvChannel } from "./tv";

test("a lista de canais está completa e sem repetição", async () => {
  const channels = await loadChannels();
  const unique = (value: (channel: TvChannel) => unknown) => new Set(channels.map(value)).size;
  assert.equal(unique(({ id }) => id), channels.length);
  assert.equal(unique(({ stream }) => stream), channels.length);
  assert.equal(unique(({ latitude, longitude }) => `${latitude},${longitude}`), channels.length);
  for (const channel of channels) {
    assert.match(channel.stream, /^https:.+\.m3u8/, channel.id);
    assert.match(channel.url, /^https?:/, channel.id);
    assert.match(channel.country, /^[A-Z]{2}$/, channel.id);
    assert.ok(channel.id.startsWith("tv-") && channel.name, channel.id);
    assert.ok(Math.abs(channel.latitude) <= 85 && Math.abs(channel.longitude) <= 180, channel.id);
  }
  for (const [filter] of TV_FILTERS) assert.ok(find(channels, filter).length > 0, filter);
});

const channel = (id: string, country: string, change: Partial<TvChannel> = {}): TvChannel => ({
  id, country, name: id, latitude: 0, longitude: 0, stream: "", url: "", ...change
});
const LIST = [channel("NHK", "JP", { city: "Tóquio", language: "inglês", kind: "news" }), channel("DW", "DE", { language: "alemão" }), channel("TV Câmara", "BR", { city: "Brasília" })];

test("busca por nome, país ou língua, sem ligar para acentos", () => {
  const ids = (...query: [Parameters<typeof find>[1], string?]) => find(LIST, ...query).map(({ id }) => id);
  assert.deepEqual(ids("all"), ["TV Câmara", "DW", "NHK"]);
  assert.deepEqual(ids("all", "japao"), ["NHK"]);
  assert.deepEqual(ids("all", " camara brasilia "), ["TV Câmara"]);
  assert.deepEqual(ids("all", "alemao"), ["DW"]);
  assert.deepEqual(ids("news"), ["NHK"]);
  assert.deepEqual(ids("BR", "tóquio"), []);
  assert.equal(placeOf(LIST[1]!), "Alemanha");
});

test("a surpresa não repete o canal atual", () => {
  assert.equal(surpriseChannel(LIST, "TV Câmara", () => 0.99)?.id, "DW");
  assert.equal(surpriseChannel([]), undefined);
});
