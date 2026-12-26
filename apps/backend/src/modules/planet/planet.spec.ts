import assert from "node:assert/strict";
import { test } from "node:test";
import { buoyName, toBuoys } from "./buoys";
import { byTitle, toTop } from "./curiosity";
import { toAsteroids, toFireballs } from "./space";

const NOW = Date.parse("2026-12-26T21:00:00Z");

test("o nome da boia vira um lugar em português", () => {
  assert.deepEqual(buoyName("EDISTO - 41 NM Southeast of Charleston, SC"), { title: "Mar a 76 km de Charleston", place: "Carolina do Sul, Estados Unidos" });
  assert.deepEqual(buoyName("WESTERN  HAWAII - 205 NM SW of Honolulu, HI"), { title: "Mar a 380 km de Honolulu", place: "Havaí, Estados Unidos" });
  assert.deepEqual(buoyName("NORTHERN HAWAII ONE - 245NM NE of Honolulu HI").place, "Havaí, Estados Unidos");
  assert.equal(buoyName("CENTRAL ALEUTIANS 230 NM SW Dutch Harbor").title, "Mar a 430 km de Dutch Harbor");
  assert.equal(buoyName("NANTUCKET SOUND").title, "Nantucket Sound");
});

test("só entra boia com foto recente, junto com as medições dela", () => {
  const table = "#STN LAT LON YYYY MM DD hh mm WDIR WSPD GST WVHT ATMP WTMP\n#text deg deg yr mo day hr mn degT m/s m/s m degC degC\n41004 32.5 -79 2026 12 26 19 00 90 5.0 6 1.2 MM 21.5\n";
  const camera = (id: string, img: string) => ({ id, name: "X", lat: 1, lng: 2, img });
  const buoys = toBuoys([camera("41004", "Z20A_2026_12_26_2010.jpg"), camera("1", "Z20A_2026_12_20_2010.jpg"), camera("2", "../x.jpg"), { id: "3" }], table, NOW);
  assert.equal(buoys.length, 1);
  assert.equal(buoys[0]!.waveMeters, 1.2);
  assert.equal(buoys[0]!.windKmh, 18);
  assert.equal(buoys[0]!.airCelsius, undefined);
  assert.equal(buoys[0]!.takenAt, "2026-12-26T20:10:00.000Z");
});

test("asteroides e meteoros da NASA com distância, tamanho e lado certo do mapa", () => {
  const [rock] = toAsteroids({ fields: ["des", "cd", "dist", "v_rel", "h"], data: [["2026 YP", "2026-Dec-27 10:05", "0.00363128811550881", "2.32", "29.404"]] });
  assert.deepEqual([rock!.km, rock!.from, rock!.to, rock!.time], [543_000, 3, 8, "2026-12-27T10:05:00.000Z"]);
  const fields = ["date", "energy", "impact-e", "lat", "lat-dir", "lon", "lon-dir", "alt", "vel"];
  const [fire, ...others] = toFireballs({ fields, data: [["2026-10-04 03:14:45", "5.4", "0.18", "41.8", "S", "173.1", "W", "26.9", null], ["2026-10-04 03:14:45", "5", "0.1", null, null, null, null, null, null]] });
  assert.deepEqual([fire!.latitude, fire!.longitude, fire!.speedKmh], [-41.8, -173.1, undefined]);
  assert.equal(others.length, 0);
  assert.deepEqual(toAsteroids({ count: "0" }), []);
});

test("a curiosidade do país deixa de fora páginas de serviço e conteúdo adulto", () => {
  const article = (project: string, name: string, views_ceil: number) => ({ project, article: name, views_ceil });
  const answer = {
    items: [
      {
        articles: [
          article("ja.wikipedia", "メインページ", 900),
          article("ja.wikipedia", "特別:検索", 500),
          article("ja.wikipedia", "富士山", 300),
          article("ja.wikipedia", "Avengers:_Doomsday", 200),
          article("en.wikipedia", "Pornhub", 5000),
          article("en.wikipedia", "Main_Page", 5000),
          article("zh.wikibooks", "Livro", 9000)
        ]
      }
    ]
  };
  assert.deepEqual(toTop(answer, { jawiki: "メインページ" }), { project: "ja.wikipedia", titles: ["富士山", "Avengers: Doomsday"] });
  assert.equal(toTop(undefined, {}), undefined);
});

test("a tradução é achada mesmo quando a Wikipédia redireciona o título", () => {
  const found = byTitle({ query: { redirects: [{ from: "Fuji", to: "富士山" }], pages: [{ title: "富士山", langlinks: [{ lang: "pt", title: "Monte Fuji" }] }] } });
  assert.equal(found.get("Fuji")!.translated, "Monte Fuji");
});
