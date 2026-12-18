import { describe, expect, it } from "vitest";
import { validateRack } from "../hardware/addressing";
import { Simulator } from "../simulation/simulator";
import {
  EXAMPLES,
  analogSupervision,
  conveyorSorting,
  elevator3F,
  garageGate,
  intersectionLights,
  partCounter,
  startStopMotor,
  tankLevel,
  trafficLight,
} from "./index";

function run(sim: Simulator, ms: number, dt = 20) {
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

  it("convoyeur 3D : tri des pièces métalliques et comptage de lot", () => {
    const sim = new Simulator(conveyorSorting.project);
    sim.cpu.run();

    // Démarrage tapis via S1
    sim.setDeviceInput("s1", true);
    run(sim, 40);
    sim.setDeviceInput("s1", false);
    run(sim, 40);
    expect(sim.deviceOutput("h1")).toBe(true);

    // Injecter 1 pièce standard puis 1 pièce métallique espacée
    sim.plant?.triggerAction("spawnStandard");
    run(sim, 1600);
    sim.plant?.triggerAction("spawnMetal");
    run(sim, 4500);

    const state = sim.plant?.getState();
    expect(state?.kind).toBe("conveyor");
    if (state?.kind === "conveyor") {
      expect(state.standardCount).toBeGreaterThanOrEqual(1);
      expect(state.divertedCount).toBeGreaterThanOrEqual(1);
    }

    // Laisser défiler 5+ pièces pour allumer H2 (lot complet)
    run(sim, 10000);
    expect(sim.deviceOutput("h2")).toBe(true);

    // RAZ compteur via S3
    sim.setDeviceInput("s3", true);
    run(sim, 40);
    sim.setDeviceInput("s3", false);
    expect(sim.deviceOutput("h2")).toBe(false);
  });

  it("cuve 3D : régulation hystérésis et protection marche à sec", () => {
    const sim = new Simulator(tankLevel.project);
    sim.cpu.run();
    run(sim, 40);
    expect(sim.deviceOutput("h3")).toBe(true); // niveau initial 10 % → niveau bas

    // Protection marche à sec : en vidange à 10 %, la vanne Q0.1 reste fermée
    sim.setDeviceInput("s2", true);
    run(sim, 100);
    expect(sim.cpu.memory.getBit("Q0.1")).toBe(false);
    sim.setDeviceInput("s2", false);

    // Mode Auto : remplit jusqu'au niveau haut (>= 85 %) puis arrête la pompe
    sim.setDeviceInput("s1", true);
    run(sim, 200);
    expect(sim.deviceOutput("h1")).toBe(true);
    run(sim, 4500);
    expect(sim.deviceOutput("h2")).toBe(true);
    expect(sim.deviceOutput("h1")).toBe(false);
    expect(Number(sim.deviceOutput("g1"))).toBeGreaterThan(23000);

    // Vidange manuelle : baisse jusqu'au niveau bas (15 %) puis s'arrête
    sim.setDeviceInput("s1", false);
    sim.setDeviceInput("s2", true);
    run(sim, 6000);
    expect(sim.deviceOutput("h3")).toBe(true);
    expect(sim.cpu.memory.getBit("Q0.1")).toBe(false);
  });

  it("portail 3D : ouverture, fermeture automatique et réouverture sur obstacle", () => {
    const sim = new Simulator(garageGate.project);
    sim.cpu.run();
    run(sim, 40);
    expect(sim.deviceOutput("h3")).toBe(true); // fermé au départ

    // Impulsion S1 → ouverture jusqu'au FC ouvert
    sim.setDeviceInput("s1", true);
    run(sim, 40);
    sim.setDeviceInput("s1", false);
    run(sim, 200);
    expect(sim.deviceOutput("h1")).toBe(true); // gyrophare actif
    run(sim, 4000);
    expect(sim.deviceOutput("h2")).toBe(true); // ouvert
    expect(sim.deviceOutput("h1")).toBe(false);

    // Attente tempo fermeture auto (5 s) + début fermeture
    run(sim, 5800);
    expect(sim.cpu.memory.getBit("Q0.1")).toBe(true);

    // Obstacle détecté pendant la fermeture → réouverture immédiate jusqu'en haut
    sim.setDeviceInput("b3", true);
    run(sim, 60);
    expect(sim.cpu.memory.getBit("Q0.0")).toBe(true);
    expect(sim.cpu.memory.getBit("Q0.1")).toBe(false);
    run(sim, 2000);
    expect(sim.deviceOutput("h2")).toBe(true);
  });

  it("carrefour 3D : séquence complète et exclusion mutuelle NS / EO", () => {
    const sim = new Simulator(intersectionLights.project);
    sim.cpu.run();
    sim.setDeviceInput("s1", true);

    // Phase 1 : NS Vert / EO Rouge
    run(sim, 1000);
    expect(sim.deviceOutput("ns_g")).toBe(true);
    expect(sim.deviceOutput("ew_r")).toBe(true);

    // Phase 2 : NS Orange / EO Rouge
    run(sim, 4000);
    expect(sim.deviceOutput("ns_o")).toBe(true);
    expect(sim.deviceOutput("ew_r")).toBe(true);

    // Phase 3 : Tout rouge (1 s)
    run(sim, 1500);
    expect(sim.deviceOutput("ns_r")).toBe(true);
    expect(sim.deviceOutput("ew_r")).toBe(true);

    // Phase 4 : NS Rouge / EO Vert
    run(sim, 1500);
    expect(sim.deviceOutput("ns_r")).toBe(true);
    expect(sim.deviceOutput("ew_g")).toBe(true);

    // Phase 5 : NS Rouge / EO Orange
    run(sim, 4000);
    expect(sim.deviceOutput("ns_r")).toBe(true);
    expect(sim.deviceOutput("ew_o")).toBe(true);

    // Vérifier qu'à aucun instant sur un cycle complet NS et EO ne sont verts/orange ensemble
    for (let t = 0; t < 15000; t += 100) {
      run(sim, 100);
      const nsGo = sim.deviceOutput("ns_g") === true || sim.deviceOutput("ns_o") === true;
      const ewGo = sim.deviceOutput("ew_g") === true || sim.deviceOutput("ew_o") === true;
      expect(nsGo && ewGo).toBe(false);
    }
  });

  it("ascenseur 3D : trajets RDC → 2e → 1er → RDC avec porte automatique", () => {
    const sim = new Simulator(elevator3F.project);
    sim.cpu.run();
    run(sim, 40);
    expect(sim.deviceOutput("h1")).toBe(true); // au RDC

    // Appel 2e étage
    sim.setDeviceInput("b3", true);
    run(sim, 40);
    sim.setDeviceInput("b3", false);
    run(sim, 4000);
    expect(sim.deviceOutput("h3")).toBe(true);
    expect(sim.cpu.memory.getBit("Q0.2")).toBe(true); // porte ouverte à l'arrivée

    // Attendre fermeture porte (~2,5 s TOF + ~0,9 s fermeture), appeler au 1er
    run(sim, 3600);
    sim.setDeviceInput("b2", true);
    run(sim, 40);
    sim.setDeviceInput("b2", false);
    run(sim, 3000);
    expect(sim.deviceOutput("h2")).toBe(true);

    // Attendre fermeture porte puis retour RDC
    run(sim, 3600);
    sim.setDeviceInput("b1", true);
    run(sim, 40);
    sim.setDeviceInput("b1", false);
    run(sim, 3000);
    expect(sim.deviceOutput("h1")).toBe(true);
  });
});
