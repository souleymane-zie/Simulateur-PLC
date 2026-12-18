import { describe, expect, it } from "vitest";
import { validateRack } from "../hardware/addressing";
import { Simulator } from "../simulation/simulator";
import { EXAMPLES, analogSupervision, partCounter, startStopMotor, trafficLight } from "./index";

function run(sim: Simulator, ms: number, dt = 10) {
  for (let t = 0; t < ms; t += dt) sim.step(dt);
}

describe("exemples", () => {
  it.each(EXAMPLES.map((e) => [e.id, e] as const))("%s : rack valide et câblage cohérent", (_, ex) => {
    expect(validateRack(ex.project.modules)).toEqual([]);
    const sim = new Simulator(ex.project);
    for (const d of ex.project.devices) expect(sim.wiredAddresses(d.id).length).toBeGreaterThan(0);
  });

  it("marche/arrêt moteur avec auto-maintien", () => {
    const sim = new Simulator(startStopMotor.project);
    sim.cpu.run();
    run(sim, 20);
    expect(sim.deviceOutput("km1")).toBe(false);
    expect(sim.deviceOutput("h2")).toBe(true);
    sim.setDeviceInput("s1", true);
    run(sim, 20);
    sim.setDeviceInput("s1", false);
    run(sim, 20);
    expect(sim.deviceOutput("km1")).toBe(true);
    expect(sim.deviceOutput("h1")).toBe(true);
    sim.setDeviceInput("s2", true); // appui sur arrêt (NC → ouvre)
    run(sim, 20);
    expect(sim.deviceOutput("km1")).toBe(false);
  });

  it("feu tricolore : vert → orange → rouge → vert", () => {
    const sim = new Simulator(trafficLight.project);
    sim.cpu.run();
    sim.setDeviceInput("s1", true);
    run(sim, 100);
    expect(sim.deviceOutput("green")).toBe(true);
    run(sim, 5000);
    expect(sim.deviceOutput("orange")).toBe(true);
    expect(sim.deviceOutput("green")).toBe(false);
    run(sim, 2000);
    expect(sim.deviceOutput("red")).toBe(true);
    run(sim, 5100);
    expect(sim.deviceOutput("green")).toBe(true);
  });

  it("comptage de pièces", () => {
    const sim = new Simulator(partCounter.project);
    sim.cpu.run();
    for (let i = 0; i < 5; i++) {
      expect(sim.deviceOutput("h1")).toBe(false);
      sim.setDeviceInput("b1", true);
      run(sim, 20);
      sim.setDeviceInput("b1", false);
      run(sim, 20);
    }
    expect(sim.deviceOutput("h1")).toBe(true);
    sim.setDeviceInput("s2", true);
    run(sim, 20);
    expect(sim.deviceOutput("h1")).toBe(false);
  });

  it("supervision analogique sur modules d'extension", () => {
    const sim = new Simulator(analogSupervision.project);
    sim.cpu.run();
    sim.setDeviceInput("p1", 25000);
    run(sim, 20);
    expect(sim.deviceOutput("g1")).toBe(25000);
    expect(sim.deviceOutput("hh")).toBe(true);
    expect(sim.deviceOutput("hl")).toBe(false);
    sim.setDeviceInput("p1", 1000);
    run(sim, 20);
    expect(sim.deviceOutput("hh")).toBe(false);
    expect(sim.deviceOutput("hl")).toBe(true);
  });
});
