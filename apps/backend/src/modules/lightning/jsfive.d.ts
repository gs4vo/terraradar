/** Só o que usamos: a biblioteca não traz os tipos. */
declare module "jsfive" {
  export class File {
    constructor(buffer: ArrayBuffer, name?: string);
    get(name: string): { value: ArrayLike<number> } | null;
  }
}
