import type { Terminal } from "../../hardware/addressing";
import type { PlcMemory } from "../../plc/memory";
import {
  clamp,
  writeDigitalSensor,
  type ConveyorItem,
  type ConveyorPlantState,
  type ConveyorSceneConfig,
  type PlantSensorDescriptor,
  type PlantSimulation,
} from "./types";

const BELT_SPEED = 0.24; // unités normalisées / s (parcourt le convoyeur en ~4,2 s)
const AUTO_SPAWN_INTERVAL_S = 2.8;
const INITIAL_SPAWN_TIMER_S = 2.5; // premier auto-spawn après 0,3 s de marche
const SPAWN_SEQUENCE = [false, true, false, true, true] as const;
const MAX_STORED_FINISHED = 8;

export class ConveyorPlant implements PlantSimulation {
  readonly config: ConveyorSceneConfig;
  readonly sensors: readonly PlantSensorDescriptor[];

  private running = false;
  private beltOffset = 0;
  private diverterPosition = 0;
  private entrySensor = false;
  private metalSensor = false;
  private endSensor = false;
  private items: ConveyorItem[] = [];
  private standardCount = 0;
  private divertedCount = 0;
  private nextId = 1;
  private spawnTimer = INITIAL_SPAWN_TIMER_S;
  private spawnIndex = 0;

  constructor(config: ConveyorSceneConfig) {
    this.config = config;
    this.sensors = [
      { address: config.entrySensorAddress, label: "Capteur entrée", kind: "DI" },
      { address: config.metalSensorAddress, label: "Capteur inductif métal", kind: "DI" },
      { address: config.endSensorAddress, label: "Capteur zone de tri", kind: "DI" },
    ];
  }

  writeSensors(memory: PlcMemory, terminals: ReadonlyMap<string, Terminal>): void {
    writeDigitalSensor(memory, terminals, this.config.entrySensorAddress, this.entrySensor);
    writeDigitalSensor(memory, terminals, this.config.metalSensorAddress, this.metalSensor);
    writeDigitalSensor(memory, terminals, this.config.endSensorAddress, this.endSensor);
  }

  step(dtMs: number, memory: PlcMemory): void {
    const dt = Math.max(0, dtMs) / 1000;
    this.running = memory.getBit(this.config.motorAddress);
    const divertCmd = memory.getBit(this.config.diverterAddress);

    this.diverterPosition = divertCmd
      ? clamp(0, 1, this.diverterPosition + 4.5 * dt)
      : clamp(0, 1, this.diverterPosition - 3.5 * dt);

    if (this.running) {
      this.beltOffset = (this.beltOffset + BELT_SPEED * dt) % 1;

      if (this.config.autoSpawn !== false) {
        this.spawnTimer += dt;
        if (this.spawnTimer >= AUTO_SPAWN_INTERVAL_S) {
          const blockedAtEntry = this.items.some((it) => it.state === "belt" && it.progress < 0.22);
          if (!blockedAtEntry) {
            const metallic = SPAWN_SEQUENCE[this.spawnIndex % SPAWN_SEQUENCE.length] ?? false;
            this.spawnIndex++;
            this.spawnItem(metallic);
            this.spawnTimer = 0;
          }
        }
      }
    }

    for (const item of this.items) {
      if (item.state === "belt") {
        if (this.running) {
          item.progress += BELT_SPEED * dt;
        }
        if (item.progress >= 0.68 && item.progress <= 0.8 && (this.diverterPosition > 0.35 || divertCmd)) {
          item.state = "diverted";
          item.divertProgress = 0;
          this.divertedCount++;
        } else if (item.progress >= 1) {
          item.progress = 1;
          item.state = "standard";
          this.standardCount++;
        }
      } else if (item.state === "diverted" && item.divertProgress < 1) {
        item.divertProgress = clamp(0, 1, item.divertProgress + 2.0 * dt);
      }
    }

    this.pruneFinishedItems();
    this.updateSensors();
  }

  getState(): ConveyorPlantState {
    return {
      kind: "conveyor",
      running: this.running,
      beltOffset: this.beltOffset,
      diverterPosition: this.diverterPosition,
      entrySensor: this.entrySensor,
      metalSensor: this.metalSensor,
      endSensor: this.endSensor,
      items: this.items.map((it) => ({ ...it })),
      standardCount: this.standardCount,
      divertedCount: this.divertedCount,
    };
  }

  triggerAction(action: string): void {
    if (action === "spawnStandard") {
      this.spawnItem(false);
    } else if (action === "spawnMetal") {
      this.spawnItem(true);
    }
  }

  reset(): void {
    this.running = false;
    this.beltOffset = 0;
    this.diverterPosition = 0;
    this.entrySensor = false;
    this.metalSensor = false;
    this.endSensor = false;
    this.items = [];
    this.standardCount = 0;
    this.divertedCount = 0;
    this.nextId = 1;
    this.spawnTimer = INITIAL_SPAWN_TIMER_S;
    this.spawnIndex = 0;
  }

  private spawnItem(metallic: boolean): void {
    this.items.push({
      id: this.nextId++,
      progress: 0.02,
      metallic,
      state: "belt",
      divertProgress: 0,
    });
    this.spawnTimer = 0;
    this.updateSensors();
  }

  private updateSensors(): void {
    const onBelt = this.items.filter((it) => it.state === "belt");
    this.entrySensor = onBelt.some((it) => it.progress >= 0.22 && it.progress <= 0.34);
    this.metalSensor = onBelt.some((it) => it.metallic && it.progress >= 0.46 && it.progress <= 0.58);
    this.endSensor = onBelt.some((it) => it.progress >= 0.68 && it.progress <= 0.78);
  }

  private pruneFinishedItems(): void {
    const belt = this.items.filter((it) => it.state === "belt");
    const diverted = this.items.filter((it) => it.state === "diverted").slice(-MAX_STORED_FINISHED);
    const standard = this.items.filter((it) => it.state === "standard").slice(-MAX_STORED_FINISHED);
    this.items = [...belt, ...diverted, ...standard];
  }
}
