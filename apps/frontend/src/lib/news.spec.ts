import assert from "node:assert/strict";
import test from "node:test";
import { ago, searchStories, Story, unseenFirst } from "./news";

const story = (id: string, extra: Partial<Story> = {}): Story => ({ id, title: id, summary: "", topics: [], at: 0, reports: [], ...extra });

test("o que ainda não foi visto vem primeiro, na mesma ordem", () => {
  const ids = unseenFirst(["a", "b", "c", "d"].map((id) => story(id)), new Set(["a", "c"])).map(({ id }) => id);
  assert.deepEqual(ids, ["b", "d", "a", "c"]);
});

test("a busca ignora acentos e põe o lugar antes de quem só cita", () => {
  const list = [story("x", { summary: "Aviões do Japão" }), story("y", { place: "Japão" }), story("z")];
  assert.deepEqual(searchStories(list, " japao ").map(({ id }) => id), ["y", "x"]);
});

test("o tempo aparece como a gente fala", () => {
  const now = 100 * 3600_000;
  assert.equal(ago(now, now), "há 1 min");
  assert.equal(ago(now - 3 * 3600_000, now), "há 3 h");
  assert.equal(ago(now - 30 * 3600_000, now), "ontem");
});
