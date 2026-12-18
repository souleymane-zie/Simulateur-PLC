import { type Address, type MemoryArea, parseAddress } from "./address";

/** Taille de chaque zone mémoire en octets (largement suffisant pour un S7-1200 simulé). */
export const AREA_SIZE = 1024;

/**
 * Mémoire image du process : entrées (I), sorties (Q) et mémentos (M).
 * Les mots sont stockés en big-endian (octet de poids fort à l'adresse basse), comme sur S7.
 */
export class PlcMemory {
  readonly areas: Record<MemoryArea, Uint8Array> = {
    I: new Uint8Array(AREA_SIZE),
    Q: new Uint8Array(AREA_SIZE),
    M: new Uint8Array(AREA_SIZE),
  };

  getBit(addr: string | Address): boolean {
    const a = typeof addr === "string" ? parseAddress(addr) : addr;
    if (a.kind !== "bit") throw new Error(`Adresse bit attendue, reçu ${JSON.stringify(a)}`);
    const area = this.areas[a.area];
    this.checkRange(a.byte, 1);
    return ((area[a.byte] ?? 0) & (1 << a.bit)) !== 0;
  }

  setBit(addr: string | Address, value: boolean): void {
    const a = typeof addr === "string" ? parseAddress(addr) : addr;
    if (a.kind !== "bit") throw new Error(`Adresse bit attendue, reçu ${JSON.stringify(a)}`);
    const area = this.areas[a.area];
    this.checkRange(a.byte, 1);
    const cur = area[a.byte] ?? 0;
    area[a.byte] = value ? cur | (1 << a.bit) : cur & ~(1 << a.bit);
  }

  /** Lit un mot signé 16 bits (INT). */
  getWord(addr: string | Address): number {
    const a = typeof addr === "string" ? parseAddress(addr) : addr;
    if (a.kind !== "word") throw new Error(`Adresse mot attendue, reçu ${JSON.stringify(a)}`);
    const area = this.areas[a.area];
    this.checkRange(a.byte, 2);
    const raw = ((area[a.byte] ?? 0) << 8) | (area[a.byte + 1] ?? 0);
    return raw & 0x8000 ? raw - 0x10000 : raw;
  }

  /** Écrit un mot signé 16 bits (INT), saturé à [-32768, 32767]. */
  setWord(addr: string | Address, value: number): void {
    const a = typeof addr === "string" ? parseAddress(addr) : addr;
    if (a.kind !== "word") throw new Error(`Adresse mot attendue, reçu ${JSON.stringify(a)}`);
    const area = this.areas[a.area];
    this.checkRange(a.byte, 2);
    const v = Math.max(-32768, Math.min(32767, Math.round(value))) & 0xffff;
    area[a.byte] = (v >> 8) & 0xff;
    area[a.byte + 1] = v & 0xff;
  }

  clear(area?: MemoryArea): void {
    if (area) this.areas[area].fill(0);
    else for (const a of Object.values(this.areas)) a.fill(0);
  }

  private checkRange(byte: number, len: number): void {
    if (byte < 0 || byte + len > AREA_SIZE) {
      throw new Error(`Adresse hors limites : octet ${byte}`);
    }
  }
}
