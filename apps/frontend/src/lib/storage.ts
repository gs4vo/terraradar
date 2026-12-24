const PREFIX = "terraradar:";

/** O armazenamento pode estar cheio ou bloqueado (aba anônima): o app funciona igual sem ele. */
export function readStored<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Sem armazenamento, só perdemos a abertura instantânea.
  }
}
