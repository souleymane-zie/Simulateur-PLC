import type { PlcMemory } from "../../plc/memory";
import type {
  IntersectionCar,
  IntersectionPlantState,
  IntersectionSceneConfig,
  PlantSensorDescriptor,
  PlantSimulation,
} from "./types";

const TRACK_MIN = -12;
const TRACK_MAX = 12;
const TRACK_LEN = TRACK_MAX - TRACK_MIN;
const STOP_ZONE_MIN = -3.6;
const STOP_ZONE_MAX = -2.5;
const SAFE_FOLLOW_DIST = 2.8;

function createInitialCars(): IntersectionCar[] {
  return [
    { id: 1, lane: "N", pos: -5.2, speed: 4.5, color: "#38bdf8", braking: false },
    { id: 2, lane: "N", pos: -10.4, speed: 4.3, color: "#f8fafc", braking: false },
    { id: 3, lane: "S", pos: -4.6, speed: 4.6, color: "#f59e0b", braking: false },
    { id: 4, lane: "S", pos: -9.8, speed: 4.2, color: "#94a3b8", braking: false },
    { id: 5, lane: "E", pos: -4.2, speed: 4.4, color: "#ef4444", braking: false },
    { id: 6, lane: "E", pos: -9.4, speed: 4.5, color: "#22c55e", braking: false },
    { id: 7, lane: "W", pos: -5.5, speed: 4.7, color: "#a855f7", braking: false },
    { id: 8, lane: "W", pos: -10.8, speed: 4.3, color: "#e2e8f0", braking: false },
  ];
}

export class IntersectionPlant implements PlantSimulation {
  readonly config: IntersectionSceneConfig;
  readonly sensors: readonly PlantSensorDescriptor[] = [];

  private ns = { green: false, orange: false, red: false };
  private ew = { green: false, orange: false, red: false };
  private cars: IntersectionCar[] = createInitialCars();

  constructor(config: IntersectionSceneConfig) {
    this.config = config;
  }

  writeSensors(): void {
    // Aucun capteur : les feux tricolores sont des actionneurs purs.
  }

  step(dtMs: number, memory: PlcMemory): void {
    const dt = Math.max(0, dtMs) / 1000;
    this.ns = {
      green: memory.getBit(this.config.nsGreenAddress),
      orange: memory.getBit(this.config.nsOrangeAddress),
      red: memory.getBit(this.config.nsRedAddress),
    };
    this.ew = {
      green: memory.getBit(this.config.ewGreenAddress),
      orange: memory.getBit(this.config.ewOrangeAddress),
      red: memory.getBit(this.config.ewRedAddress),
    };

    const nextPositions = new Map<number, { pos: number; braking: boolean }>();

    for (const car of this.cars) {
      const axisGreen = car.lane === "N" || car.lane === "S" ? this.ns.green : this.ew.green;
      const inStopZone = car.pos >= STOP_ZONE_MIN && car.pos <= STOP_ZONE_MAX;

      let blockedAhead = false;
      for (const other of this.cars) {
        if (other.id === car.id || other.lane !== car.lane) continue;
        const dist = (other.pos - car.pos + TRACK_LEN) % TRACK_LEN;
        if (dist > 0 && dist < SAFE_FOLLOW_DIST) {
          blockedAhead = true;
          break;
        }
      }

      const mustStopAtLight = inStopZone && !axisGreen;
      const braking = mustStopAtLight || blockedAhead;
      let pos = car.pos;
      if (!braking) {
        pos += car.speed * dt;
        if (pos > TRACK_MAX) pos -= TRACK_LEN;
      }
      nextPositions.set(car.id, { pos, braking });
    }

    for (const car of this.cars) {
      const next = nextPositions.get(car.id);
      if (next) {
        car.pos = next.pos;
        car.braking = next.braking;
      }
    }
  }

  getState(): IntersectionPlantState {
    return {
      kind: "intersection",
      ns: { ...this.ns },
      ew: { ...this.ew },
      cars: this.cars.map((c) => ({ ...c })),
    };
  }

  triggerAction(): void {
    // Pas d'action manuelle sur le carrefour.
  }

  reset(): void {
    this.ns = { green: false, orange: false, red: false };
    this.ew = { green: false, orange: false, red: false };
    this.cars = createInitialCars();
  }
}
