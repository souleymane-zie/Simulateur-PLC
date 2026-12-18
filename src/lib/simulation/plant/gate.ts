import type { Terminal } from "../../hardware/addressing";
import type { PlcMemory } from "../../plc/memory";
import {
  clamp,
  writeDigitalSensor,
  type GatePlantState,
  type GateSceneConfig,
  type PlantSensorDescriptor,
  type PlantSimulation,
} from "./types";

const GATE_SPEED = 0.28; // ~3,6 s pour course complète

export class GatePlant implements PlantSimulation {
  readonly config: GateSceneConfig;
  readonly sensors: readonly PlantSensorDescriptor[];

  private position = 0; // 0 = fermé, 1 = ouvert
  private opening = false;
  private closing = false;
  private warningLight = false;
  private obstacle = false;

  constructor(config: GateSceneConfig) {
    this.config = config;
    this.sensors = [
      { address: config.openedLimitAddress, label: "FC Ouvert", kind: "DI" },
      { address: config.closedLimitAddress, label: "FC Fermé", kind: "DI" },
    ];
  }

  writeSensors(memory: PlcMemory, terminals: ReadonlyMap<string, Terminal>): void {
    const { openedLimit, closedLimit } = this.computeLimits();
    writeDigitalSensor(memory, terminals, this.config.openedLimitAddress, openedLimit);
    writeDigitalSensor(memory, terminals, this.config.closedLimitAddress, closedLimit);
  }

  step(dtMs: number, memory: PlcMemory): void {
    const dt = Math.max(0, dtMs) / 1000;
    this.opening = memory.getBit(this.config.openMotorAddress);
    this.closing = memory.getBit(this.config.closeMotorAddress);
    this.warningLight = memory.getBit(this.config.warningLightAddress);
    this.obstacle = memory.getBit(this.config.safetyBeamAddress);

    if (this.opening && !this.closing) {
      this.position = clamp(0, 1, this.position + GATE_SPEED * dt);
    } else if (this.closing && !this.opening) {
      this.position = clamp(0, 1, this.position - GATE_SPEED * dt);
    }
  }

  getState(): GatePlantState {
    const { openedLimit, closedLimit } = this.computeLimits();
    return {
      kind: "gate",
      position: this.position,
      opening: this.opening,
      closing: this.closing,
      warningLight: this.warningLight,
      openedLimit,
      closedLimit,
      obstacle: this.obstacle,
    };
  }

  triggerAction(): void {
    // La cellule obstacle est pilotée par l'appareil de terrain interactif (b3).
  }

  reset(): void {
    this.position = 0;
    this.opening = false;
    this.closing = false;
    this.warningLight = false;
    this.obstacle = false;
  }

  private computeLimits() {
    return {
      openedLimit: this.position >= 0.99,
      closedLimit: this.position <= 0.01,
    };
  }
}
