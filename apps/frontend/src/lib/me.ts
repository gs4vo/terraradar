import { useSyncExternalStore } from "react";
import { Me, validMe } from "../scene/me";
import { readStored, writeStored } from "./storage";

const listeners = new Set<() => void>();
let me = validMe(readStored("me"));

export const currentMe = () => me;

export function saveMe(next: Me | undefined): void {
  me = next;
  writeStored("me", next ?? null);
  listeners.forEach((listener) => listener());
}

export const useMe = () =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, currentMe);
