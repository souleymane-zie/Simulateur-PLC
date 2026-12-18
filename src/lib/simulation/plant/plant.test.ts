import { describe, expect, it } from "vitest";
import { moduleTerminals, type Terminal } from "../../hardware/addressing";
import { PlcMemory } from "../../plc/memory";
import { ANALOG_FULL_SCALE } from "../devices";
import { ConveyorPlant, ElevatorPlant, GatePlant, IntersectionPlant, TankPlant, createPlant } from "./index";

function cpu1214Terminals(): Map<string, Terminal> {
  const map = new Map<string, Terminal>();
  for (const t of moduleTerminals({ id: "cpu", catalogId: "cpu-1214c-dc", slot: 1 })) {
    map.set(t.address, t);
  }
  return map;
}

describe("moteurs de partie opérative (plant)", () => {
  it("convoyeur : détection entrée/métal/fin, tri par vérin et comptage", () => {
    const plant = new ConveyorPlant({
      kind: "conveyor",
      motorAddress: "Q0.0",
      diverterAddress: "Q0.1",
      entrySensorAddress: "I0.2",
      metalSensorAddress: "I0.3",
      endSensorAddress: "I0.4",
      autoSpawn: false,
    });
    const mem = new PlcMemory();
    const terminals = cpu1214Terminals();

    // Injecter une pièce standard et la faire avancer jusqu'au bout sans vérin
    plant.triggerAction("spawnStandard");
    mem.setBit("Q0.0", true);
    let sawEntry = false;
    let sawEnd = false;
    for (let i = 0; i < 60; i++) {
      plant.step(100, mem);
      plant.writeSensors(mem, terminals);
      if (mem.getBit("I0.2")) sawEntry = true;
      expect(mem.getBit("I0.3")).toBe(false); // pas de métal
      if (mem.getBit("I0.4")) sawEnd = true;
    }
    expect(sawEntry).toBe(true);
    expect(sawEnd).toBe(true);
    expect(plant.getState().standardCount).toBe(1);
    expect(plant.getState().divertedCount).toBe(0);

    // Injecter une pièce métal et activer le vérin en zone de tri
    plant.triggerAction("spawnMetal");
    let sawMetal = false;
    for (let i = 0; i < 45; i++) {
      plant.step(100, mem);
      mem.clear("I");
      plant.writeSensors(mem, terminals);
      if (mem.getBit("I0.3")) sawMetal = true;
      if (mem.getBit("I0.4")) mem.setBit("Q0.1", true);
    }
    expect(sawMetal).toBe(true);
    expect(plant.getState().divertedCount).toBe(1);

    plant.reset();
    expect(plant.getState().items).toHaveLength(0);
    expect(plant.getState().standardCount).toBe(0);
  });

  it("cuve : niveau initial 10%, remplissage, vidange et soutirage continu", () => {
    const plant = new TankPlant({
      kind: "tank",
      fillValveAddress: "Q0.0",
      drainValveAddress: "Q0.1",
      levelSensorAddress: "IW64",
      highSwitchAddress: "I0.2",
      lowSwitchAddress: "I0.3",
    });
    const mem = new PlcMemory();
    const terminals = cpu1214Terminals();

    plant.writeSensors(mem, terminals);
    expect(mem.getBit("I0.3")).toBe(true); // 10 % <= 15 %
    expect(mem.getBit("I0.2")).toBe(false);
    expect(mem.getWord("IW64")).toBe(Math.round(0.1 * ANALOG_FULL_SCALE));

    mem.setBit("Q0.0", true);
    for (let i = 0; i < 50; i++) plant.step(100, mem); // +0.90 -> saturé à 1.0
    mem.clear("I");
    plant.writeSensors(mem, terminals);
    expect(plant.getState().level).toBe(1);
    expect(mem.getBit("I0.2")).toBe(true);
    expect(mem.getBit("I0.3")).toBe(false);
    expect(mem.getWord("IW64")).toBe(ANALOG_FULL_SCALE);

    // Soutirage continu
    mem.setBit("Q0.0", false);
    plant.triggerAction("toggleDrain");
    expect(plant.getState().continuousDrain).toBe(true);
    for (let i = 0; i < 20; i++) plant.step(100, mem);
    expect(plant.getState().level).toBeLessThan(0.95);

    plant.reset();
    expect(plant.getState().level).toBeCloseTo(0.1, 5);
    expect(plant.getState().continuousDrain).toBe(false);
  });

  it("portail : fins de course et respect des bornes configurées", () => {
    const plant = new GatePlant({
      kind: "gate",
      openMotorAddress: "Q0.0",
      closeMotorAddress: "Q0.1",
      warningLightAddress: "Q0.2",
      openedLimitAddress: "I0.2",
      closedLimitAddress: "I0.3",
      safetyBeamAddress: "I0.4",
    });
    const mem = new PlcMemory();
    const terminals = cpu1214Terminals();

    plant.writeSensors(mem, terminals);
    expect(mem.getBit("I0.3")).toBe(true);
    expect(mem.getBit("I0.2")).toBe(false);

    mem.setBit("Q0.0", true);
    for (let i = 0; i < 40; i++) plant.step(100, mem);
    mem.clear("I");
    plant.writeSensors(mem, terminals);
    expect(plant.getState().position).toBe(1);
    expect(mem.getBit("I0.2")).toBe(true);
    expect(mem.getBit("I0.3")).toBe(false);

    // Vérifier que writeSensors ignore une borne inexistante (ex. I99.0)
    const partialPlant = createPlant({
      kind: "gate",
      openMotorAddress: "Q0.0",
      closeMotorAddress: "Q0.1",
      warningLightAddress: "Q0.2",
      openedLimitAddress: "I99.0",
      closedLimitAddress: "I99.1",
      safetyBeamAddress: "I0.4",
    });
    expect(() => partialPlant.writeSensors(mem, terminals)).not.toThrow();
  });

  it("carrefour : les voitures freinent au feu rouge et avancent au feu vert", () => {
    const plant = new IntersectionPlant({
      kind: "intersection",
      nsGreenAddress: "Q0.0",
      nsOrangeAddress: "Q0.1",
      nsRedAddress: "Q0.2",
      ewGreenAddress: "Q0.3",
      ewOrangeAddress: "Q0.4",
      ewRedAddress: "Q0.5",
    });
    const mem = new PlcMemory();
    // NS rouge, EO vert
    mem.setBit("Q0.2", true);
    mem.setBit("Q0.3", true);

    for (let i = 0; i < 30; i++) plant.step(100, mem);
    const state = plant.getState();
    const nsCars = state.cars.filter((c) => c.lane === "N" || c.lane === "S");
    const ewCars = state.cars.filter((c) => c.lane === "E" || c.lane === "W");
    // Les voitures NS doivent s'arrêter avant la ligne (-2.5) et freiner
    expect(nsCars.some((c) => c.braking && c.pos <= -2.5)).toBe(true);
    // Les voitures EO continuent d'avancer sans blocage au feu vert
    expect(ewCars.some((c) => c.pos > -2.5)).toBe(true);

    plant.reset();
    expect(plant.getState().cars[0]?.pos).toBeCloseTo(-5.2, 5);
  });

  it("ascenseur : verrouillage porte et détection d'étages", () => {
    const plant = new ElevatorPlant({
      kind: "elevator",
      motorUpAddress: "Q0.0",
      motorDownAddress: "Q0.1",
      doorOpenAddress: "Q0.2",
      floor1SensorAddress: "I0.3",
      floor2SensorAddress: "I0.4",
      floor3SensorAddress: "I0.5",
    });
    const mem = new PlcMemory();
    const terminals = cpu1214Terminals();

    plant.writeSensors(mem, terminals);
    expect(mem.getBit("I0.3")).toBe(true);

    // Ouvrir la porte puis tenter de monter : la cabine reste verrouillée
    mem.setBit("Q0.2", true);
    for (let i = 0; i < 10; i++) plant.step(100, mem);
    mem.setBit("Q0.0", true);
    plant.step(500, mem);
    expect(plant.getState().position).toBe(0);

    // Fermer la porte et monter jusqu'au 1er étage
    mem.setBit("Q0.2", false);
    for (let i = 0; i < 15; i++) plant.step(100, mem); // porte se ferme (~0,83s) puis monte
    expect(plant.getState().position).toBeGreaterThan(0);

    // Monter jusqu'au 2e étage (position = 2)
    for (let i = 0; i < 40; i++) plant.step(100, mem);
    mem.clear("I");
    plant.writeSensors(mem, terminals);
    expect(plant.getState().position).toBe(2);
    expect(mem.getBit("I0.5")).toBe(true);
    expect(plant.getState().currentFloor).toBe(3);

    plant.reset();
    expect(plant.getState().position).toBe(0);
    expect(plant.getState().doorOpen).toBe(0);
  });
});
