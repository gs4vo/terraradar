import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { arrive, leavePeople } from "./api";
import { defaultCity } from "./cities";
import { readStored, writeStored } from "./storage";
import { City } from "./types";

const listeners = new Set<() => void>();
let visible = readStored<boolean>("visible") ?? false;

/** Um código sorteado por este aparelho. Não diz quem é: só serve para receber acenos. */
export function deviceToken(): string {
  const stored = readStored<string>("token");
  if (stored) return stored;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  writeStored("token", token);
  return token;
}

/** Aparecer no globo é uma escolha: enquanto não for feita, nada é enviado. */
export function setVisible(next: boolean): void {
  visible = next;
  writeStored("visible", next);
  if (!next) leavePeople(deviceToken()).catch(() => undefined);
  listeners.forEach((listener) => listener());
}

export const useVisible = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => visible
  );

const BEAT = 12_000;

/** Enquanto o app está aberto e a pessoa quis aparecer, mantém o ponto dela no globo e busca os acenos. */
export function usePresence() {
  const shown = useVisible();
  return useQuery({
    queryKey: ["presence"],
    queryFn: () => arrive(deviceToken(), readStored<City>("city") ?? defaultCity()),
    enabled: shown,
    refetchInterval: BEAT,
    staleTime: BEAT,
    // Cada resposta traz acenos novos, mesmo que pareça igual à anterior.
    structuralSharing: false
  });
}
