import { useSyncExternalStore } from "react";
import { placeOf, RadioStation } from "./radios";

export interface RadioState {
  station?: RadioStation;
  status: "stopped" | "loading" | "playing" | "failed";
  /** A rádio escolhida que não estava no ar, quando toca outra no lugar. */
  skipped?: string;
}

/** Sem som depois deste tempo, a rádio conta como fora do ar. */
const PATIENCE = 12_000;

/** Um tocador só, fora do React: a rádio continua enquanto a tela muda. */
class RadioPlayer {
  private state: RadioState = { status: "stopped" };
  private readonly listeners = new Set<() => void>();
  private audio?: HTMLAudioElement;
  private timer?: number;
  private backups: RadioStation[] = [];

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  readonly read = () => this.state;

  /** Se a rádio não tocar, tenta as reservas em ordem. */
  play(station: RadioStation, backups: RadioStation[] = []): void {
    this.backups = backups;
    this.start(station);
  }

  resume(): void {
    if (this.state.station) this.start(this.state.station);
  }

  stop(): void {
    if (this.state.status === "stopped") return;
    this.silence();
    this.update({ station: this.state.station, status: "stopped" });
  }

  close(): void {
    this.silence();
    this.update({ status: "stopped" });
  }

  private start(station: RadioStation, skipped?: string): void {
    const audio = (this.audio ??= this.create());
    this.update({ station, status: "loading", skipped });
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.next(), PATIENCE);
    audio.src = station.stream;
    audio.play().catch((error: unknown) => {
      // O navegador não deixou tocar sem um toque: fica parada, pronta para o botão.
      if (error instanceof DOMException && error.name === "NotAllowedError") this.stop();
    });
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: station.name, artist: placeOf(station), album: "Terra Radar" });
    }
  }

  private next(): void {
    const { station, skipped } = this.state;
    const backup = this.backups.shift();
    if (backup) return this.start(backup, skipped ?? station?.name);
    this.silence();
    this.update({ station, status: "failed" });
  }

  /** Rádio ao vivo não se pausa: solta a conexão para não gastar internet. */
  private silence(): void {
    clearTimeout(this.timer);
    this.audio?.pause();
    this.audio?.removeAttribute("src");
    this.audio?.load();
  }

  private create(): HTMLAudioElement {
    const audio = new Audio();
    audio.addEventListener("playing", () => {
      clearTimeout(this.timer);
      this.update({ ...this.state, status: "playing" });
    });
    const lost = () => {
      if (audio.hasAttribute("src")) this.next();
    };
    audio.addEventListener("error", lost);
    audio.addEventListener("ended", lost);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.setActionHandler("play", () => this.resume());
      navigator.mediaSession.setActionHandler("pause", () => this.stop());
      navigator.mediaSession.setActionHandler("stop", () => this.stop());
    }
    return audio;
  }

  private update(state: RadioState): void {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}

export const radio = new RadioPlayer();
export const useRadio = () => useSyncExternalStore(radio.subscribe, radio.read);
