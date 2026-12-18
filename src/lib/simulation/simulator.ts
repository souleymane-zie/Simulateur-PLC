import { moduleTerminals, type Terminal } from "../hardware/addressing";
import { PlcCpu } from "../plc/cpu";
import { getDeviceDefinition, isInputDevice, type DeviceInstance } from "./devices";
import { createPlant, type PlantSimulation } from "./plant";
import type { Project } from "./project";

/** État d'entrée d'un appareil piloté par l'utilisateur (appui, position, valeur). */
export type DeviceInputValue = boolean | number;

/**
 * Relie le CPU simulé aux appareils de terrain et à l'éventuelle partie opérative
 * via le câblage du projet.
 *
 * `step(dtMs)` = lecture des appareils et capteurs → image des entrées → cycle CPU → évolution physique.
 * L'état des actionneurs se lit ensuite avec `deviceOutput()` ou `plant.getState()`.
 *
 * Pur TypeScript, sans React : utilisable dans les tests, un Web Worker ou la vue 3D.
 */
export class Simulator {
  readonly cpu: PlcCpu;
  plant: PlantSimulation | null = null;
  private project: Project;
  private terminals = new Map<string, Terminal>();
  private inputs = new Map<string, DeviceInputValue>();

  constructor(project: Project) {
    this.project = project;
    this.cpu = new PlcCpu(project.program);
    this.indexTerminals();
    this.plant = project.scene3d ? createPlant(project.scene3d) : null;
    if (this.plant) this.writeInputImage();
  }

  /** Met à jour le projet (câblage, appareils, programme, scène) sans perdre l'état des entrées. */
  setProject(project: Project): void {
    const programChanged = project.program !== this.project.program;
    const sceneChanged = JSON.stringify(project.scene3d) !== JSON.stringify(this.project.scene3d);
    this.project = project;
    this.indexTerminals();
    if (sceneChanged) {
      this.plant = project.scene3d ? createPlant(project.scene3d) : null;
      if (this.plant) this.writeInputImage();
    }
    if (programChanged) this.cpu.loadProgram(project.program);
  }

  getProject(): Project {
    return this.project;
  }

  setDeviceInput(deviceId: string, value: DeviceInputValue): void {
    this.inputs.set(deviceId, value);
  }

  getDeviceInput(deviceId: string): DeviceInputValue | undefined {
    return this.inputs.get(deviceId);
  }

  /** Avance la simulation de `dtMs` millisecondes (un cycle de scrutation + physique). */
  step(dtMs: number): void {
    this.writeInputImage();
    this.cpu.scan(dtMs);
    this.plant?.step(dtMs, this.cpu.memory);
  }

  /** Réinitialise la partie opérative et met à jour l'image des entrées. */
  resetPlant(): void {
    this.plant?.reset();
    this.writeInputImage();
  }

  /** Adresses câblées à un appareil. */
  wiredAddresses(deviceId: string): string[] {
    return this.project.wires.filter((w) => w.deviceId === deviceId).map((w) => w.address);
  }

  /**
   * Valeur vue par un actionneur : booléen (DQ) ou entier (AQ).
   * Pour un capteur, renvoie le signal qu'il applique sur sa borne.
   */
  deviceOutput(deviceId: string): DeviceInputValue {
    const device = this.project.devices.find((d) => d.id === deviceId);
    if (!device) return false;
    if (isInputDevice(device.kind)) return this.deviceSignal(device);
    const addresses = this.wiredAddresses(deviceId).filter((a) => this.terminals.has(a));
    const terminal = getDeviceDefinition(device.kind).terminal;
    if (terminal === "AQ") {
      const a = addresses[0];
      return a ? this.cpu.memory.getWord(a) : 0;
    }
    return addresses.some((a) => this.cpu.memory.getBit(a));
  }

  /** Signal électrique appliqué par un capteur sur sa borne. */
  deviceSignal(device: DeviceInstance): DeviceInputValue {
    const raw = this.inputs.get(device.id);
    switch (device.kind) {
      case "pushbutton": {
        const pressed = raw === true;
        return device.props?.contact === "NC" ? !pressed : pressed;
      }
      case "switch":
        return raw === true;
      case "potentiometer":
        return typeof raw === "number" ? raw : 0;
      default:
        return false;
    }
  }

  private indexTerminals(): void {
    this.terminals.clear();
    for (const m of this.project.modules) {
      for (const t of moduleTerminals(m)) this.terminals.set(t.address, t);
    }
  }

  /** Recalcule entièrement l'image des entrées à partir des capteurs câblés et de la partie opérative. */
  private writeInputImage(): void {
    const mem = this.cpu.memory;
    mem.clear("I");
    for (const device of this.project.devices) {
      if (!isInputDevice(device.kind)) continue;
      const signal = this.deviceSignal(device);
      for (const address of this.wiredAddresses(device.id)) {
        const terminal = this.terminals.get(address);
        if (!terminal) continue;
        if (terminal.kind === "DI" && typeof signal === "boolean") {
          // Plusieurs capteurs sur la même entrée = câblage en parallèle (OU).
          if (signal) mem.setBit(address, true);
        } else if (terminal.kind === "AI" && typeof signal === "number") {
          mem.setWord(address, signal);
        }
      }
    }
    this.plant?.writeSensors(mem, this.terminals);
  }
}
