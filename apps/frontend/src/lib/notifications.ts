import { fetchPushKey, removeSubscription, saveSubscription } from "./api";
import { readStored, writeStored } from "./storage";
import { City } from "./types";

export interface NotificationChoice {
  city: Pick<City, "name" | "latitude" | "longitude" | "countryCode">;
  rain: boolean;
  alerts: boolean;
  /** Escolhas antigas não têm. */
  waves?: boolean;
}

const KEY = "notifications";

export const savedChoice = (): NotificationChoice | undefined => {
  const saved = readStored<NotificationChoice>(KEY);
  return saved?.city?.name && "Notification" in window && Notification.permission === "granted" ? saved : undefined;
};

/** No iPhone, o Safari só permite notificações para sites colocados na tela de início. */
export function pushSupport(): "ready" | "install" | "none" {
  if ("PushManager" in window && "serviceWorker" in navigator && "Notification" in window) return "ready";
  const iphone = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return iphone && !matchMedia("(display-mode: standalone)").matches ? "install" : "none";
}

function registration(): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("O app ainda está se preparando. Tente de novo.")), 10_000))
  ]);
}

const toBase64 = (buffer: ArrayBuffer | null) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer ?? new ArrayBuffer(0)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const toBytes = (base64: string) =>
  Uint8Array.from(atob(base64.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));

async function send(choice: NotificationChoice): Promise<void> {
  const [{ pushManager }, { publicKey }] = await Promise.all([registration(), fetchPushKey()]);
  let subscription = await pushManager.getSubscription();
  // Se o servidor perdeu as chaves antigas, a inscrição feita com elas não serve mais.
  if (subscription && toBase64(subscription.options.applicationServerKey) !== publicKey) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) });
  await saveSubscription({
    endpoint: subscription.endpoint,
    keys: { p256dh: toBase64(subscription.getKey("p256dh")), auth: toBase64(subscription.getKey("auth")) },
    city: { name: choice.city.name, latitude: choice.city.latitude, longitude: choice.city.longitude },
    rain: choice.rain,
    alerts: choice.alerts,
    waves: choice.waves ?? false
  });
}

export async function turnOn(choice: NotificationChoice): Promise<void> {
  if ((await Notification.requestPermission()) !== "granted") {
    throw new Error("As notificações estão bloqueadas para este site. Libere nas configurações do navegador.");
  }
  try {
    await send(choice);
  } catch (error) {
    throw new Error("Não foi possível ligar as notificações agora. Tente de novo daqui a pouco.", { cause: error });
  }
  writeStored(KEY, choice);
}

export async function turnOff(): Promise<void> {
  const subscription = await (await registration()).pushManager.getSubscription();
  if (subscription) {
    // Sem a inscrição no aparelho nada mais chega, mesmo que o servidor não responda agora.
    await subscription.unsubscribe();
    await removeSubscription(subscription.endpoint).catch(() => undefined);
  }
  writeStored(KEY, null);
}

/** Ao abrir o app, confirma a inscrição: o navegador pode ter trocado o endereço dela. */
export async function refreshSubscription(): Promise<void> {
  const choice = savedChoice();
  if (choice && pushSupport() === "ready") await send(choice);
}
