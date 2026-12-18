import { describe, expect, it } from "vitest";
import { PlcCpu } from "./cpu";
import { NC, NO, type Rung, coil, compare, ctu, parallel, resetCoil, series, setCoil, tof, ton } from "./program";

function cpuWith(rungs: Rung[]) {
  const cpu = new PlcCpu({ name: "test", rungs });
  cpu.run();
  return cpu;
}

describe("PlcCpu – logique de base", () => {
  it("contact NO → bobine", () => {
    const cpu = cpuWith([{ id: "r", condition: NO("I0.0"), outputs: [coil("Q0.0")] }]);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(false);
    cpu.memory.setBit("I0.0", true);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(true);
  });

  it("série = ET, parallèle = OU, NC = NON", () => {
    const cpu = cpuWith([
      { id: "and", condition: series(NO("I0.0"), NO("I0.1")), outputs: [coil("Q0.0")] },
      { id: "or", condition: parallel(NO("I0.0"), NO("I0.1")), outputs: [coil("Q0.1")] },
      { id: "not", condition: NC("I0.0"), outputs: [coil("Q0.2")] },
    ]);
    cpu.memory.setBit("I0.0", true);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(false);
    expect(cpu.memory.getBit("Q0.1")).toBe(true);
    expect(cpu.memory.getBit("Q0.2")).toBe(false);
  });

  it("set / reset mémorisent l'état", () => {
    const cpu = cpuWith([
      { id: "s", condition: NO("I0.0"), outputs: [setCoil("M0.0")] },
      { id: "r", condition: NO("I0.1"), outputs: [resetCoil("M0.0")] },
    ]);
    cpu.memory.setBit("I0.0", true);
    cpu.scan(10);
    cpu.memory.setBit("I0.0", false);
    cpu.scan(10);
    expect(cpu.memory.getBit("M0.0")).toBe(true);
    cpu.memory.setBit("I0.1", true);
    cpu.scan(10);
    expect(cpu.memory.getBit("M0.0")).toBe(false);
  });

  it("ne fait rien en STOP et met les sorties à 0 au passage en STOP", () => {
    const cpu = cpuWith([{ id: "r", condition: series(), outputs: [coil("Q0.0")] }]);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(true);
    cpu.stop();
    expect(cpu.memory.getBit("Q0.0")).toBe(false);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(false);
  });

  it("passe en STOP avec une erreur si le programme écrit sur une entrée", () => {
    const cpu = cpuWith([{ id: "r", condition: series(), outputs: [coil("I0.0")] }]);
    cpu.scan(10);
    expect(cpu.mode).toBe("STOP");
    expect(cpu.lastError).toMatch(/entrée/);
  });
});

describe("PlcCpu – temporisations et compteurs", () => {
  it("TON : Q passe à 1 après la durée de preset", () => {
    const cpu = cpuWith([
      { id: "t", condition: NO("I0.0"), outputs: [ton("T1", 100)] },
      { id: "o", condition: NO("T1"), outputs: [coil("Q0.0")] },
    ]);
    cpu.memory.setBit("I0.0", true);
    for (let i = 0; i < 10; i++) cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(false);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(true);
    cpu.memory.setBit("I0.0", false);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(false);
  });

  it("TOF : Q reste à 1 pendant la durée après retombée de l'entrée", () => {
    const cpu = cpuWith([{ id: "t", condition: NO("I0.0"), outputs: [tof("T1", 50)] }]);
    cpu.memory.setBit("I0.0", true);
    cpu.scan(10);
    expect(cpu.readBool("T1")).toBe(true);
    cpu.memory.setBit("I0.0", false);
    for (let i = 0; i < 4; i++) cpu.scan(10);
    expect(cpu.readBool("T1")).toBe(true);
    cpu.scan(10);
    expect(cpu.readBool("T1")).toBe(false);
  });

  it("CTU compte les fronts montants", () => {
    const cpu = cpuWith([{ id: "c", condition: NO("I0.0"), outputs: [ctu("C1", 3)] }]);
    for (let i = 0; i < 3; i++) {
      cpu.memory.setBit("I0.0", true);
      cpu.scan(10);
      cpu.scan(10); // maintenu : ne compte pas deux fois
      cpu.memory.setBit("I0.0", false);
      cpu.scan(10);
    }
    expect(cpu.counters.get("C1")?.value).toBe(3);
    expect(cpu.readBool("C1")).toBe(true);
  });

  it("comparateur sur mot analogique", () => {
    const cpu = cpuWith([{ id: "c", condition: compare(">=", "IW64", 1000), outputs: [coil("Q0.0")] }]);
    cpu.memory.setWord("IW64", 999);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(false);
    cpu.memory.setWord("IW64", 1000);
    cpu.scan(10);
    expect(cpu.memory.getBit("Q0.0")).toBe(true);
  });
});
