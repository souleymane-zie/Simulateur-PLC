import type { Terminal } from "../../hardware/addressing";
import type { PlcMemory } from "../../plc/memory";
import {
  clamp,
  writeDigitalSensor,
  type ElevatorPlantState,
  type ElevatorSceneConfig,
  type PlantSensorDescriptor,
  type PlantSimulation,
} from "./types";

const CABIN_SPEED = 0.55; // étages / s
const DOOR_SPEED = 1.2; // course complète en ~0,83 s

export class ElevatorPlant implements PlantSimulation {
  readonly config: ElevatorSceneConfig;
  readonly sensors: readonly PlantSensorDescriptor[];

  private position = 0; // 0 = RDC, 1 = 1er, 2 = 2e
  private doorOpen = 0; // 0 = fermée, 1 = ouverte
  private movingUp = false;
  private movingDown = false;
  private doorCmd = false;

  constructor(config: ElevatorSceneConfig) {
    this.config = config;
    this.sensors = [
      { address: config.floor1SensorAddress, label: "Capteur RDC", kind: "DI" },
      { address: config.floor2SensorAddress, label: "Capteur 1er", kind: "DI" },
      { address: config.floor3SensorAddress, label: "Capteur 2e", kind: "DI" },
    ];
  }

  writeSensors(memory: PlcMemory, terminals: ReadonlyMap<string, Terminal>): void {
    const [f1, f2, f3] = this.computeFloorSensors();
    writeDigitalSensor(memory, terminals, this.config.floor1SensorAddress, f1);
    writeDigitalSensor(memory, terminals, this.config.floor2SensorAddress, f2);
    writeDigitalSensor(memory, terminals, this.config.floor3SensorAddress, f3);
  }

  step(dtMs: number, memory: PlcMemory): void {
    const dt = Math.max(0, dtMs) / 1000;
    this.movingUp = memory.getBit(this.config.motorUpAddress);
    this.movingDown = memory.getBit(this.config.motorDownAddress);
    this.doorCmd = memory.getBit(this.config.doorOpenAddress);

    this.doorOpen = this.doorCmd
      ? clamp(0, 1, this.doorOpen + DOOR_SPEED * dt)
      : clamp(0, 1, this.doorOpen - DOOR_SPEED * dt);

    if (this.doorOpen < 0.05 && this.movingUp !== this.movingDown) {
      const dir = this.movingUp ? 1 : -1;
      this.position = clamp(0, 2, this.position + dir * CABIN_SPEED * dt);
    }
  }

  getState(): ElevatorPlantState {
    const floorSensors = this.computeFloorSensors();
    const currentFloor = (Math.round(this.position) + 1) as 1 | 2 | 3;
    return {
      kind: "elevator",
      position: this.position,
      doorOpen: this.doorOpen,
      movingUp: this.movingUp,
      movingDown: this.movingDown,
      doorCmd: this.doorCmd,
      floorSensors,
      currentFloor,
    };
  }

  triggerAction(): void {
    // Les appels étages se font via les boutons poussoirs (b1, b2, b3).
  }

  reset(): void {
    this.position = 0;
    this.doorOpen = 0;
    this.movingUp = false;
    this.movingDown = false;
    this.doorCmd = false;
  }

  private computeFloorSensors(): [boolean, boolean, boolean] {
    return [
      Math.abs(this.position - 0) < 0.03,
      Math.abs(this.position - 1) < 0.03,
      Math.abs(this.position - 2) < 0.03,
    ];
  }
}
