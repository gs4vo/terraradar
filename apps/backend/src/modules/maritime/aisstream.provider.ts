import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BoundingBox } from "../../common/utils/bbox";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { MaritimeProvider, Vessel } from "./maritime.types";

const AIS_STREAM_URL = "wss://stream.aisstream.io/v0/stream";
const COLLECTION_WINDOW_MS = 5000;
const REQUEST_TIMEOUT_MS = 6500;

interface AisEnvelope {
  MessageType?: string;
  MetaData?: Record<string, unknown>;
  Message?: Record<string, unknown>;
}

@Injectable()
export class AisStreamProvider implements MaritimeProvider {
  constructor(private readonly config: ConfigService) {}

  async getVessels(bounds: BoundingBox): Promise<Vessel[]> {
    const apiKey = this.config.get<string>("AISSTREAM_API_KEY");
    if (!apiKey) {
      return [];
    }

    return this.collectFromStream(apiKey, bounds);
  }

  private collectFromStream(apiKey: string, bounds: BoundingBox): Promise<Vessel[]> {
    return new Promise((resolve, reject) => {
      const vessels = new Map<string, Vessel>();
      let finished = false;
      let opened = false;
      let collectionTimer: ReturnType<typeof setTimeout> | undefined;
      let socket: WebSocket;

      const finish = (error?: Error) => {
        if (finished) {
          return;
        }
        finished = true;
        if (collectionTimer) clearTimeout(collectionTimer);
        clearTimeout(timeoutTimer);
        if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
          socket.close();
        }
        if (error) {
          reject(error);
        } else {
          resolve([...vessels.values()]);
        }
      };

      try {
        socket = new WebSocket(AIS_STREAM_URL);
      } catch (error) {
        finish(error instanceof Error ? error : new Error("Não foi possível abrir a conexão AISStream."));
        return;
      }

      socket.addEventListener("open", () => {
        opened = true;
        socket.send(
          JSON.stringify({
            APIKey: apiKey,
            BoundingBoxes: [[[bounds.north, bounds.west], [bounds.south, bounds.east]]],
            FilterMessageTypes: ["PositionReport"]
          })
        );
        collectionTimer = setTimeout(() => finish(), COLLECTION_WINDOW_MS);
      });

      socket.addEventListener("message", (event) => {
        void parseWebSocketMessage(event.data).then((payload) => {
          if (finished || !payload) {
            return;
          }
          const vessel = normalizeVessel(payload);
          if (vessel) {
            vessels.set(vessel.id, vessel);
          }
        });
      });

      socket.addEventListener("error", () => {
        if (!opened) {
          finish(new Error("A conexão com a fonte AISStream falhou."));
        } else {
          finish();
        }
      });

      socket.addEventListener("close", () => {
        if (!finished && opened) {
          finish();
        }
      });

      const timeoutTimer = setTimeout(() => {
        finish(
          vessels.size > 0
            ? undefined
            : new Error("A fonte AISStream não respondeu dentro do tempo esperado.")
        );
      }, REQUEST_TIMEOUT_MS);
    });
  }
}

async function parseWebSocketMessage(data: unknown): Promise<AisEnvelope | undefined> {
  let text: string | undefined;
  if (typeof data === "string") {
    text = data;
  } else if (data instanceof ArrayBuffer) {
    text = new TextDecoder().decode(data);
  } else if (ArrayBuffer.isView(data)) {
    text = new TextDecoder().decode(data);
  } else if (typeof Blob !== "undefined" && data instanceof Blob) {
    text = await data.text();
  }

  if (!text) {
    return undefined;
  }

  try {
    return JSON.parse(text) as AisEnvelope;
  } catch {
    return undefined;
  }
}

function normalizeVessel(envelope: AisEnvelope): Vessel | undefined {
  if (!envelope.MessageType?.includes("PositionReport")) {
    return undefined;
  }

  const metadata = envelope.MetaData ?? {};
  const position = asRecord(envelope.Message?.PositionReport);
  const mmsi = valueAsString(metadata.MMSI) ?? valueAsString(position?.UserID);
  const latitude = optionalNumber(metadata.Latitude) ?? optionalNumber(position?.Latitude);
  const longitude = optionalNumber(metadata.Longitude) ?? optionalNumber(position?.Longitude);
  if (!mmsi || typeof latitude !== "number" || typeof longitude !== "number") {
    return undefined;
  }

  return {
    id: `ais-${mmsi}`,
    mmsi,
    name: trimOptional(optionalString(metadata.ShipName)),
    type: trimOptional(optionalString(metadata.VesselType)),
    latitude,
    longitude,
    speedKnots: optionalNumber(position?.Sog),
    headingDegrees: optionalNumber(position?.TrueHeading),
    courseDegrees: optionalNumber(position?.Cog),
    destination: trimOptional(optionalString(metadata.Destination)),
    updatedAt: new Date().toISOString(),
    source: "AISStream"
  };
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

function valueAsString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

function trimOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}
