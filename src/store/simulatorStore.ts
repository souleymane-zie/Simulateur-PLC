"use client";

import { create } from "zustand";
import { getModuleDefinition } from "@/lib/hardware/catalog";
import { moduleTerminals } from "@/lib/hardware/addressing";
import { getExample } from "@/lib/examples";
import { getDeviceDefinition, type DeviceKind } from "@/lib/simulation/devices";
import { emptyProject, type Position, type Project } from "@/lib/simulation/project";
import { Simulator, type DeviceInputValue } from "@/lib/simulation/simulator";

/**
 * État global de l'UI du simulateur.
 *
 * - `project` est la source de vérité (immuable : toujours remplacer, ne jamais muter).
 * - `simulator` contient l'état d'exécution (mémoire CPU, tempos…) ; il est mutable
 *   et avance à chaque `tick`. `version` est incrémenté pour déclencher le rendu.
 */
export type ViewMode = "2d" | "3d";

interface SimulatorState {
  project: Project;
  simulator: Simulator;
  version: number;
  error: string | null;
  viewMode: ViewMode;

  loadProject: (project: Project) => void;
  loadExample: (id: string) => void;
  newProject: () => void;
  setViewMode: (mode: ViewMode) => void;

  run: () => void;
  stop: () => void;
  resetCpu: () => void;
  resetPlant: () => void;
  triggerPlantAction: (action: string) => void;
  tick: (dtMs: number) => void;

  setDeviceInput: (deviceId: string, value: DeviceInputValue) => void;
  moveNode: (id: string, position: Position) => void;
  addModule: (catalogId: string) => void;
  removeModule: (moduleId: string) => void;
  addDevice: (kind: DeviceKind) => void;
  removeDevice: (deviceId: string) => void;
  connect: (deviceId: string, address: string) => void;
  disconnect: (wireId: string) => void;
}

let idCounter = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

export const useSimulatorStore = create<SimulatorState>((set, get) => {
  /** Remplace le projet et le propage au simulateur. */
  const update = (fn: (p: Project) => Project) => {
    const project = fn(get().project);
    get().simulator.setProject(project);
    set((s) => ({ project, version: s.version + 1 }));
  };

  const initial = emptyProject();

  return {
    project: initial,
    simulator: new Simulator(initial),
    version: 0,
    error: null,
    viewMode: "2d",

    loadProject: (project) => set({ project, simulator: new Simulator(project), version: 0, error: null }),
    loadExample: (id) => {
      const ex = getExample(id);
      if (ex) get().loadProject(structuredClone(ex.project));
    },
    newProject: () => get().loadProject(emptyProject()),
    setViewMode: (viewMode) => set({ viewMode }),

    run: () => {
      get().simulator.cpu.run();
      set((s) => ({ version: s.version + 1, error: null }));
    },
    stop: () => {
      get().simulator.cpu.stop();
      set((s) => ({ version: s.version + 1 }));
    },
    resetCpu: () => {
      const cpu = get().simulator.cpu;
      cpu.stop();
      cpu.resetRuntime();
      set((s) => ({ version: s.version + 1, error: null }));
    },
    resetPlant: () => {
      get().simulator.resetPlant();
      set((s) => ({ version: s.version + 1 }));
    },
    triggerPlantAction: (action) => {
      get().simulator.plant?.triggerAction(action);
      set((s) => ({ version: s.version + 1 }));
    },
    tick: (dtMs) => {
      const { simulator } = get();
      simulator.step(dtMs);
      set((s) => ({ version: s.version + 1, error: simulator.cpu.lastError }));
    },

    setDeviceInput: (deviceId, value) => {
      get().simulator.setDeviceInput(deviceId, value);
      set((s) => ({ version: s.version + 1 }));
    },

    moveNode: (id, position) => update((p) => ({ ...p, layout: { ...p.layout, [id]: position } })),

    addModule: (catalogId) =>
      update((p) => {
        const def = getModuleDefinition(catalogId);
        if (def.family === "cpu") {
          // Remplacer le CPU existant en gardant son emplacement et sa position.
          return { ...p, modules: p.modules.map((m) => (m.slot === 1 ? { ...m, catalogId } : m)) };
        }
        const cpu = p.modules.find((m) => m.slot === 1);
        const max = cpu ? (getModuleDefinition(cpu.catalogId).maxSignalModules ?? 0) : 0;
        const used = new Set(p.modules.map((m) => m.slot));
        const slot = [2, 3, 4, 5, 6, 7, 8, 9].find((s) => !used.has(s) && s - 1 <= max);
        if (slot === undefined) {
          set({ error: `Ce CPU accepte au maximum ${max} module(s) d'extension.` });
          return p;
        }
        const id = uid("sm");
        return {
          ...p,
          modules: [...p.modules, { id, catalogId, slot }],
          layout: { ...p.layout, [id]: { x: (slot - 1) * 250, y: 0 } },
        };
      }),

    removeModule: (moduleId) =>
      update((p) => {
        const mod = p.modules.find((m) => m.id === moduleId);
        if (!mod || mod.slot === 1) return p;
        const addresses = new Set(moduleTerminals(mod).map((t) => t.address));
        return {
          ...p,
          modules: p.modules.filter((m) => m.id !== moduleId),
          wires: p.wires.filter((w) => !addresses.has(w.address)),
        };
      }),

    addDevice: (kind) =>
      update((p) => {
        const id = uid(kind);
        const def = getDeviceDefinition(kind);
        const count = p.devices.filter((d) => d.kind === kind).length + 1;
        const isInput = def.terminal === "DI" || def.terminal === "AI";
        return {
          ...p,
          devices: [
            ...p.devices,
            { id, kind, label: `${def.name} ${count}`, props: kind === "lamp" ? { color: "green" } : kind === "pushbutton" ? { contact: "NO" } : undefined },
          ],
          layout: { ...p.layout, [id]: { x: isInput ? -300 : 800, y: 300 + p.devices.length * 30 } },
        };
      }),

    removeDevice: (deviceId) =>
      update((p) => ({
        ...p,
        devices: p.devices.filter((d) => d.id !== deviceId),
        wires: p.wires.filter((w) => w.deviceId !== deviceId),
      })),

    connect: (deviceId, address) =>
      update((p) => {
        if (p.wires.some((w) => w.deviceId === deviceId && w.address === address)) return p;
        // Un appareil = une borne : on remplace le câblage existant de l'appareil.
        const wires = p.wires.filter((w) => w.deviceId !== deviceId);
        return { ...p, wires: [...wires, { id: uid("w"), deviceId, address }] };
      }),

    disconnect: (wireId) => update((p) => ({ ...p, wires: p.wires.filter((w) => w.id !== wireId) })),
  };
});

/** Hook de commodité : force le re-rendu à chaque cycle de simulation. */
export function useSimulationVersion(): number {
  return useSimulatorStore((s) => s.version);
}
