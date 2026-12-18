import type { ModuleInstance } from "../hardware/addressing";
import type { Program } from "../plc/program";
import type { DeviceInstance } from "../simulation/devices";
import type { Scene3dConfig } from "../simulation/plant/types";
import type { Position, Project, Wire } from "../simulation/project";

export interface ExampleDevice extends DeviceInstance {
  /** Adresse sur laquelle l'appareil est câblé. */
  address: string;
}

export interface ExampleSpec {
  id: string;
  name: string;
  description: string;
  modules: Omit<ModuleInstance, "id">[];
  inputs: ExampleDevice[];
  outputs: ExampleDevice[];
  program: Program;
  scene3d?: Scene3dConfig;
}

export interface Example {
  id: string;
  name: string;
  description: string;
  project: Project;
}

const MODULE_SPACING = 250;
const DEVICE_SPACING = 150;

/** Construit un projet complet (câblage + disposition 2D + scène 3D optionnelle) à partir d'une description compacte. */
export function buildExample(spec: ExampleSpec): Example {
  const modules: ModuleInstance[] = spec.modules.map((m) => ({
    ...m,
    id: m.slot === 1 ? "cpu" : `sm${m.slot}`,
  }));
  const layout: Record<string, Position> = {};
  for (const m of modules) layout[m.id] = { x: (m.slot - 1) * MODULE_SPACING, y: 0 };

  const rackWidth = modules.length * MODULE_SPACING;
  const devices: DeviceInstance[] = [];
  const wires: Wire[] = [];
  const place = (list: ExampleDevice[], x: number) =>
    list.forEach(({ address, ...device }, i) => {
      devices.push(device);
      wires.push({ id: `w-${device.id}`, deviceId: device.id, address });
      layout[device.id] = { x, y: i * DEVICE_SPACING };
    });
  place(spec.inputs, -260);
  place(spec.outputs, rackWidth + 40);

  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    project: {
      schemaVersion: 1,
      name: spec.name,
      description: spec.description,
      modules,
      devices,
      wires,
      program: spec.program,
      layout,
      ...(spec.scene3d ? { scene3d: spec.scene3d } : {}),
    },
  };
}
