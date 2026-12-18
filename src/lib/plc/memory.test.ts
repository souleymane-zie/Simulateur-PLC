import { describe, expect, it } from "vitest";
import { parseAddress } from "./address";
import { PlcMemory } from "./memory";

describe("adresses", () => {
  it("parse bits et mots", () => {
    expect(parseAddress("I0.7")).toEqual({ kind: "bit", area: "I", byte: 0, bit: 7 });
    expect(parseAddress("qw80")).toEqual({ kind: "word", area: "Q", byte: 80 });
    expect(() => parseAddress("I0.8")).toThrow();
    expect(() => parseAddress("X1")).toThrow();
  });
});

describe("PlcMemory", () => {
  it("les bits d'un même octet sont indépendants", () => {
    const m = new PlcMemory();
    m.setBit("M1.0", true);
    m.setBit("M1.7", true);
    m.setBit("M1.0", false);
    expect(m.getBit("M1.0")).toBe(false);
    expect(m.getBit("M1.7")).toBe(true);
  });

  it("mots big-endian signés et partage avec les bits", () => {
    const m = new PlcMemory();
    m.setWord("MW10", 0x0102);
    expect(m.areas.M[10]).toBe(1);
    expect(m.areas.M[11]).toBe(2);
    expect(m.getBit("M11.1")).toBe(true);
    m.setWord("MW10", -5);
    expect(m.getWord("MW10")).toBe(-5);
    m.setWord("MW10", 100000);
    expect(m.getWord("MW10")).toBe(32767);
  });
});
