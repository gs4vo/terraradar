import assert from "node:assert/strict";
import { test } from "node:test";
import { readSong, spread } from "./songs";

const song = (title: string, station = "Rádio Teste") => readSong(Buffer.from(`StreamTitle='${title}';StreamUrl='';\0\0`), station);

test("separa artista e música, sem gritar", () => {
  assert.deepEqual(song("Elis Regina - Águas de Março"), { artist: "Elis Regina", title: "Águas de Março" });
  assert.deepEqual(song("ROUPA NOVA - WHISKY A GO-GO"), { artist: "Roupa Nova", title: "Whisky A Go-Go" });
  assert.deepEqual(readSong(Buffer.from("StreamTitle='João - Canção';", "latin1"), "X"), { artist: "João", title: "Canção" });
  assert.deepEqual(song("Guns N' Roses - Don't Cry"), { artist: "Guns N' Roses", title: "Don't Cry" });
});

test("propaganda, nome da rádio e texto solto não são música", () => {
  for (const title of ["", "Só o nome", "Rádio Teste - Ao vivo", "www.radio.com - Peça já", "Commercial - Spot 3", "A - B - C - D", "<b>x</b> - teste"]) assert.equal(song(title), undefined, title);
});

test("poucas por país", () => {
  const stations = ["BR", "BR", "BR", "JP", "FR"].map((country) => ({ country }));
  assert.deepEqual(spread(stations, 2, 3).map(({ country }) => country), ["BR", "BR", "JP"]);
});
