import type { Terminal } from "../../hardware/addressing";
import { ANALOG_FULL_SCALE } from "../devices";
import type { PlcMemory } from "../../plc/memory";

/**
 * Configuration sérialisable de la scène 3D (partie opérative).
 * Chaque variante associe les actionneurs et capteurs physiques aux adresses PLC.
 */
export interface ConveyorSceneConfig {
  kind: "conveyor";
  motorAddress: string;
  diverterAddress: string;
  entrySensorAddress: string;
  metalSensorAddress: string;
  endSensorAddress: string;
  autoSpawn?: boolean;
}

export interface TankSceneConfig {
  kind: "tank";
  fillValveAddress: string;
  drainValveAddress: string;
  levelSensorAddress: string;
  highSwitchAddress: string;
  lowSwitchAddress: string;
}

export interface GateSceneConfig {
  kind: "gate";
  openMotorAddress: string;
  closeMotorAddress: string;
  warningLightAddress: string;
  openedLimitAddress: string;
  closedLimitAddress: string;
  safetyBeamAddress: string;
}

export interface IntersectionSceneConfig {
  kind: "intersection";
  nsGreenAddress: string;
  nsOrangeAddress: string;
  nsRedAddress: string;
  ewGreenAddress: string;
  ewOrangeAddress: string;
  ewRedAddress: string;
}

export interface ElevatorSceneConfig {
  kind: "elevator";
  motorUpAddress: string;
  motorDownAddress: string;
  doorOpenAddress: string;
  floor1SensorAddress: string;
  floor2SensorAddress: string;
  floor3SensorAddress: string;
}

export type Scene3dConfig =
  | ConveyorSceneConfig
  | TankSceneConfig
  | GateSceneConfig
  | IntersectionSceneConfig
  | ElevatorSceneConfig;

export interface PlantSensorDescriptor {
  address: string;
  label: string;
  kind: "DI" | "AI";
}

export interface ConveyorItem {
  id: number;
  progress: number;
  metallic: boolean;
  state: "belt" | "diverted" | "standard";
  divertProgress: number;
}

export interface ConveyorPlantState {
  kind: "conveyor";
  running: boolean;
  beltOffset: number;
  diverterPosition: number;
  entrySensor: boolean;
  metalSensor: boolean;
  endSensor: boolean;
  items: ConveyorItem[];
  standardCount: number;
  divertedCount: number;
}

export interface TankPlantState {
  kind: "tank";
  level: number;
  analogValue: number;
  filling: boolean;
  draining: boolean;
  continuousDrain: boolean;
  highSwitch: boolean;
  lowSwitch: boolean;
}

export interface GatePlantState {
  kind: "gate";
  position: number;
  opening: boolean;
  closing: boolean;
  warningLight: boolean;
  openedLimit: boolean;
  closedLimit: boolean;
  obstacle: boolean;
}

export interface IntersectionCar {
  id: number;
  lane: "N" | "S" | "E" | "W";
  pos: number;
  speed: number;
  color: string;
  braking: boolean;
}

export interface IntersectionPlantState {
  kind: "intersection";
  ns: { green: boolean; orange: boolean; red: boolean };
  ew: { green: boolean; orange: boolean; red: boolean };
  cars: IntersectionCar[];
}

export interface ElevatorPlantState {
  kind: "elevator";
  position: number;
  doorOpen: number;
  movingUp: boolean;
  movingDown: boolean;
  doorCmd: boolean;
  floorSensors: [boolean, boolean, boolean];
  currentFloor: 1 | 2 | 3;
}

export type PlantState =
  | ConveyorPlantState
  | TankPlantState
  | GatePlantState
  | IntersectionPlantState
  | ElevatorPlantState;

export interface PlantSimulation {
  readonly config: Scene3dConfig;
  readonly sensors: readonly PlantSensorDescriptor[];
  writeSensors(memory: PlcMemory, terminals: ReadonlyMap<string, Terminal>): void;
  step(dtMs: number, memory: PlcMemory): void;
  getState(): PlantState;
  triggerAction(action: string): void;
  reset(): void;
}

/** Écrit une entrée TOR dans l'image des entrées en respectant le câblage matériel (OU logique). */
export function writeDigitalSensor(
  memory: PlcMemory,
  terminals: ReadonlyMap<string, Terminal>,
  address: string,
  value: boolean,
): void {
  const terminal = terminals.get(address);
  if (!terminal || terminal.kind !== "DI") return;
  if (value) memory.setBit(address, true);
}

/** Écrit une entrée analogique (0–27648) dans l'image des entrées si la borne AI existe. */
export function writeAnalogSensor(
  memory: PlcMemory,
  terminals: ReadonlyMap<string, Terminal>,
  address: string,
  value: number,
): void {
  const terminal = terminals.get(address);
  if (!terminal || terminal.kind !== "AI") return;
  const clamped = Math.max(0, Math.min(ANALOG_FULL_SCALE, Math.round(value)));
  memory.setWord(address, clamped);
}

export function clamp(min: number, max: number, value: number): number {
  return Math.max(min, Math.min(max, value));
}
