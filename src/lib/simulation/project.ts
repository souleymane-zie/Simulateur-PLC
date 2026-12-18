import type { ModuleInstance } from "../hardware/addressing";
import type { Program } from "../plc/program";
import type { DeviceInstance } from "./devices";
import type { Scene3dConfig } from "./plant/types";

/** Un fil relie un appareil de terrain à une borne (adresse) d'un module. */
export interface Wire {
  id: string;
  deviceId: string;
  /** Adresse de la borne, ex. "I0.0", "Q0.1", "IW64". */
  address: string;
}

export interface Position {
  x: number;
  y: number;
}

/**
 * Projet complet, 100 % sérialisable en JSON.
 * C'est le format échangé entre l'éditeur, la simulation, les exemples,
 * la sauvegarde (localStorage / fichier) et la vue 3D.
 */
export interface Project {
  /** Version du schéma, à incrémenter en cas de changement incompatible. */
  schemaVersion: 1;
  name: string;
  description?: string;
  modules: ModuleInstance[];
  devices: DeviceInstance[];
  wires: Wire[];
  program: Program;
  /** Positions 2D des nœuds (modules et appareils) par identifiant. */
  layout: Record<string, Position>;
  /** Configuration optionnelle d'une partie opérative 3D. */
  scene3d?: Scene3dConfig;
}

export function emptyProject(): Project {
  return {
    schemaVersion: 1,
    name: "Nouveau projet",
    modules: [{ id: "cpu", catalogId: "cpu-1214c-dc", slot: 1 }],
    devices: [],
    wires: [],
    program: { name: "Main [OB1]", rungs: [] },
    layout: { cpu: { x: 0, y: 0 } },
  };
}
