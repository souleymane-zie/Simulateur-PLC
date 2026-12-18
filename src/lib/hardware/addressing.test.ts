import { describe, expect, it } from "vitest";
import { moduleTerminals, validateRack } from "./addressing";

describe("adressage S7-1200", () => {
  it("CPU 1214C : I0.0–I1.5, Q0.0–Q1.1, IW64/IW66", () => {
    const t = moduleTerminals({ id: "cpu", catalogId: "cpu-1214c-dc", slot: 1 });
    const di = t.filter((x) => x.kind === "DI").map((x) => x.address);
    const dq = t.filter((x) => x.kind === "DQ").map((x) => x.address);
    const ai = t.filter((x) => x.kind === "AI").map((x) => x.address);
    expect(di).toHaveLength(14);
    expect(di[0]).toBe("I0.0");
    expect(di.at(-1)).toBe("I1.5");
    expect(dq.at(-1)).toBe("Q1.1");
    expect(ai).toEqual(["IW64", "IW66"]);
  });

  it("modules d'extension : octet 8 + 4×(slot−2), mot 96 + 16×(slot−2)", () => {
    const di = moduleTerminals({ id: "a", catalogId: "sm-1221-di8", slot: 2 });
    expect(di[0]?.address).toBe("I8.0");
    const dq = moduleTerminals({ id: "b", catalogId: "sm-1222-dq16", slot: 3 });
    expect(dq[0]?.address).toBe("Q12.0");
    expect(dq.at(-1)?.address).toBe("Q13.7");
    const aq = moduleTerminals({ id: "c", catalogId: "sm-1232-aq2", slot: 4 });
    expect(aq.map((x) => x.address)).toEqual(["QW128", "QW130"]);
  });

  it("valide la configuration du rack", () => {
    expect(validateRack([{ id: "cpu", catalogId: "cpu-1214c-dc", slot: 1 }])).toEqual([]);
    expect(validateRack([])).not.toEqual([]);
    const tooMany = [
      { id: "cpu", catalogId: "cpu-1212c-dc", slot: 1 },
      { id: "a", catalogId: "sm-1221-di8", slot: 2 },
      { id: "b", catalogId: "sm-1221-di8", slot: 3 },
      { id: "c", catalogId: "sm-1221-di8", slot: 4 },
    ];
    expect(validateRack(tooMany).join()).toMatch(/Trop de modules/);
  });
});
