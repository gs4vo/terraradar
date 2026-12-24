import { Injectable } from "@nestjs/common";
import { HttpClientService } from "../../common/http/http-client.service";
import { translatePlace } from "./translate";
import { WorldEvent } from "./world.types";

/** Os dois centros oficiais dos Estados Unidos: América do Norte, e Pacífico com Caribe. */
const FEEDS = ["https://www.tsunami.gov/events/xml/PAAQAtom.xml", "https://www.tsunami.gov/events/xml/PHEBAtom.xml"];
const VISIBLE_MS = 86_400_000;
const SAME_PLACE_DEGREES = 2;

@Injectable()
export class TsunamiProvider {
  constructor(private readonly http: HttpClientService) {}

  async getTsunamis(): Promise<WorldEvent[]> {
    const feeds = await Promise.all(FEEDS.map((url) => this.http.getText(url, { timeoutMs: 15_000 })));
    if (!feeds.every((feed) => feed.includes("<feed"))) {
      throw new Error("O tsunami.gov respondeu em um formato desconhecido");
    }
    const events = feeds.flatMap((feed) => toTsunamis(feed)).sort((a, b) => b.level! - a.level!);
    // Os dois centros costumam avisar sobre o mesmo terremoto: fica o aviso mais grave.
    return events.filter(
      (event, index) =>
        !events
          .slice(0, index)
          .some(
            (other) =>
              Math.abs(other.latitude - event.latitude) < SAME_PLACE_DEGREES &&
              Math.abs(other.longitude - event.longitude) < SAME_PLACE_DEGREES
          )
    );
  }
}

/** A maioria dos boletins só informa que não há perigo. Aqui ficam os que alertam para um tsunami. */
export function toTsunamis(feed: string, now = Date.now()): WorldEvent[] {
  const bulletin = tag(feed.split("<entry>")[0]!, "title");
  return feed
    .split("<entry>")
    .slice(1)
    .flatMap((entry): WorldEvent[] => {
      const category = /Category:<\/strong>\s*([^<]*)/i.exec(entry)?.[1]?.trim() ?? "";
      const status = `${category} ${bulletin}`;
      const time = Date.parse(tag(entry, "updated"));
      const latitude = Number.parseFloat(tag(entry, "geo:lat"));
      const longitude = Number.parseFloat(tag(entry, "geo:long"));
      if (
        !/warning|threat|watch|advisory/i.test(status) ||
        /cancel|final|no tsunami/i.test(status) ||
        !(now - time < VISIBLE_MS) ||
        Number.isNaN(latitude + longitude)
      ) {
        return [];
      }

      const grave = /warning|threat/i.test(status);
      const url = /https:\/\/www\.tsunami\.gov\/events\/[^"\s]+\.txt/.exec(entry)?.[0];
      const magnitude = Number.parseFloat(/Magnitude:\s*<\/strong>\s*([\d.]+)/i.exec(entry)?.[1] ?? "");
      return [
        {
          id: `tsunami-${latitude}-${longitude}`,
          kind: "tsunami",
          title: grave ? "Alerta de tsunami" : "Possível tsunami",
          place: translatePlace(capitalize(tag(entry, "title"))),
          time: new Date(time).toISOString(),
          latitude,
          longitude,
          level: grave ? 3 : 2,
          magnitude: Number.isNaN(magnitude) ? undefined : magnitude,
          url: url ?? "https://www.tsunami.gov/"
        }
      ];
    });
}

const tag = (xml: string, name: string) => new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1]?.trim() ?? "";

/** Um dos centros escreve tudo em maiúsculas. */
const capitalize = (text: string) =>
  text === text.toUpperCase()
    ? text.toLowerCase().replace(/(^|[\s-])(?!of\b|the\b)(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
    : text;
