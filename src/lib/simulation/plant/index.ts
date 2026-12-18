import { ConveyorPlant } from "./conveyor";
import { ElevatorPlant } from "./elevator";
import { GatePlant } from "./gate";
import { IntersectionPlant } from "./intersection";
import { TankPlant } from "./tank";
import type { PlantSimulation, Scene3dConfig } from "./types";

export function createPlant(config: Scene3dConfig): PlantSimulation {
  switch (config.kind) {
    case "conveyor":
      return new ConveyorPlant(config);
    case "tank":
      return new TankPlant(config);
    case "gate":
      return new GatePlant(config);
    case "intersection":
      return new IntersectionPlant(config);
    case "elevator":
      return new ElevatorPlant(config);
  }
}

export * from "./types";
export { ConveyorPlant } from "./conveyor";
export { TankPlant } from "./tank";
export { GatePlant } from "./gate";
export { IntersectionPlant } from "./intersection";
export { ElevatorPlant } from "./elevator";
