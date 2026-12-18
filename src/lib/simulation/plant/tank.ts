import type { Terminal } from "../../hardware/addressing";
import type { PlcMemory } from "../../plc/memory";
import { ANALOG_FULL_SCALE } from "../devices";
import {
  clamp,
  writeAnalogSensor,
  writeDigitalSensor,
  type PlantSensorDescriptor,
  type PlantSimulation,
  type TankPlantState,
  type TankSceneConfig,
} from "./types";

const INITIAL_LEVEL = 0.1;

export class TankPlant implements PlantSimulation {
  readonly config: TankSceneConfig;
  readonly sensors: readonly PlantSensorDescriptor[];

  private level = INITIAL_LEVEL;
  private filling = false;
  private draining = false;
  private continuousDrain = false;

  constructor(config: TankSceneConfig) {
    this.config = config;
    this.sensors = [
      { address: config.levelSensorAddress, label: "Niveau cuve (AI)", kind: "AI" },
      { address: config.highSwitchAddress, label: "Niveau haut", kind: "DI" },
      { address: config.lowSwitchAddress, label: "Niveau bas", kind: "DI" },
    ];
  }

  writeSensors(memory: PlcMemory, terminals: ReadonlyMap<string, Terminal>): void {
    const { analogValue, highSwitch, lowSwitch } = this.computeReadings();
    writeAnalogSensor(memory, terminals, this.config.levelSensorAddress, analogValue);
    writeDigitalSensor(memory, terminals, this.config.highSwitchAddress, highSwitch);
    writeDigitalSensor(memory, terminals, this.config.lowSwitchAddress, lowSwitch);
  }

  step(dtMs: number, memory: PlcMemory): void {
    const dt = Math.max(0, dtMs) / 1000;
    this.filling = memory.getBit(this.config.fillValveAddress);
    this.draining = memory.getBit(this.config.drainValveAddress);

    let delta = 0;
    if (this.filling) delta += 0.18 * dt;
    if (this.draining) delta -= 0.14 * dt;
    if (this.continuousDrain) delta -= 0.05 * dt;

    this.level = clamp(0, 1, this.level + delta);
  }

  getState(): TankPlantState {
    const { analogValue, highSwitch, lowSwitch } = this.computeReadings();
    return {
      kind: "tank",
      level: this.level,
      analogValue,
      filling: this.filling,
      draining: this.draining,
      continuousDrain: this.continuousDrain,
      highSwitch,
      lowSwitch,
    };
  }

  triggerAction(action: string): void {
    if (action === "toggleDrain") {
      this.continuousDrain = !this.continuousDrain;
    }
  }

  reset(): void {
    this.level = INITIAL_LEVEL;
    this.filling = false;
    this.draining = false;
    this.continuousDrain = false;
  }

  private computeReadings() {
    return {
      analogValue: Math.round(this.level * ANALOG_FULL_SCALE),
      highSwitch: this.level >= 0.85,
      lowSwitch: this.level <= 0.15,
    };
  }
}
