import assert from "node:assert/strict";
import test from "node:test";
import { CHANNELS, LISTED, surpriseChannel } from "./tv";

test("a seleção de canais está completa e sem repetição", () => {
  assert.equal(new Set(CHANNELS.map(({ id }) => id)).size, CHANNELS.length);
  assert.equal(new Set(CHANNELS.map(({ stream }) => stream)).size, CHANNELS.length);
  assert.equal(new Set(CHANNELS.map(({ latitude, longitude }) => `${latitude},${longitude}`)).size, CHANNELS.length);
  for (const channel of CHANNELS) {
    assert.match(channel.stream, /^https:.+\.m3u8/, channel.id);
    assert.match(channel.url, /^https:/, channel.id);
    assert.ok(channel.name && channel.place && channel.language, channel.id);
  }
});

test("os do Brasil vêm primeiro e a surpresa não repete o atual", () => {
  assert.equal(LISTED[0]!.country, "BR");
  assert.equal(LISTED.length, CHANNELS.length);
  assert.notEqual(surpriseChannel(CHANNELS[0]!.id, 0).id, CHANNELS[0]!.id);
});
