/**
 * Adressage Siemens S7 (notation allemande/anglaise SIMATIC "I/Q/M").
 *
 * Formats supportés :
 *  - bit  : I0.0, Q1.7, M10.3
 *  - mot  : IW64, QW80, MW20 (16 bits, big-endian comme sur S7)
 *
 * Les temporisations (T1, T2…) et compteurs (C1, C2…) ne sont PAS des adresses
 * mémoire : ce sont des instances nommées gérées par le CPU (voir cpu.ts).
 */

export type MemoryArea = "I" | "Q" | "M";

export interface BitAddress {
  kind: "bit";
  area: MemoryArea;
  byte: number;
  bit: number;
}

export interface WordAddress {
  kind: "word";
  area: MemoryArea;
  byte: number;
}

export type Address = BitAddress | WordAddress;

const BIT_RE = /^([IQM])(\d+)\.([0-7])$/;
const WORD_RE = /^([IQM])W(\d+)$/;

export function parseAddress(text: string): Address {
  const s = text.trim().toUpperCase();
  const bit = BIT_RE.exec(s);
  if (bit) {
    return { kind: "bit", area: bit[1] as MemoryArea, byte: Number(bit[2]), bit: Number(bit[3]) };
  }
  const word = WORD_RE.exec(s);
  if (word) {
    return { kind: "word", area: word[1] as MemoryArea, byte: Number(word[2]) };
  }
  throw new Error(`Adresse invalide : "${text}"`);
}

export function isBitAddress(text: string): boolean {
  return BIT_RE.test(text.trim().toUpperCase());
}

export function isWordAddress(text: string): boolean {
  return WORD_RE.test(text.trim().toUpperCase());
}

export function formatBit(area: MemoryArea, byte: number, bit: number): string {
  return `${area}${byte}.${bit}`;
}

export function formatWord(area: MemoryArea, byte: number): string {
  return `${area}W${byte}`;
}

/** Identifiants d'instances de temporisation / compteur : T1, C3… */
export const TIMER_RE = /^T\d+$/;
export const COUNTER_RE = /^C\d+$/;
