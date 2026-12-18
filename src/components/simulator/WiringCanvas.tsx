"use client";

import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Connection,
  type Edge,
  type IsValidConnection,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useMemo } from "react";
import { moduleTerminals } from "@/lib/hardware/addressing";
import { getDeviceDefinition, isInputDevice } from "@/lib/simulation/devices";
import { useSimulationVersion, useSimulatorStore } from "@/store/simulatorStore";
import { DeviceNode, type DeviceNodeType } from "./nodes/DeviceNode";
import { ModuleNode, type ModuleNodeType } from "./nodes/ModuleNode";

const nodeTypes = { module: ModuleNode, device: DeviceNode };

type AppNode = ModuleNodeType | DeviceNodeType;

/**
 * Vue 2D : modules du rack + appareils de terrain + fils.
 * Le projet du store est la source de vérité ; les nœuds/arêtes React Flow en sont dérivés.
 */
export function WiringCanvas() {
  useSimulationVersion();
  const project = useSimulatorStore((s) => s.project);
  const simulator = useSimulatorStore((s) => s.simulator);
  const moveNode = useSimulatorStore((s) => s.moveNode);
  const connect = useSimulatorStore((s) => s.connect);
  const disconnect = useSimulatorStore((s) => s.disconnect);

  // Adresse → (id du module, type de borne)
  const terminalIndex = useMemo(() => {
    const index = new Map<string, { moduleId: string; kind: string }>();
    for (const m of project.modules) for (const t of moduleTerminals(m)) index.set(t.address, { moduleId: m.id, kind: t.kind });
    return index;
  }, [project.modules]);

  const nodes: AppNode[] = useMemo(
    () => [
      ...project.modules.map<ModuleNodeType>((m) => ({
        id: m.id,
        type: "module",
        position: project.layout[m.id] ?? { x: (m.slot - 1) * 250, y: 0 },
        data: { moduleId: m.id },
      })),
      ...project.devices.map<DeviceNodeType>((d) => ({
        id: d.id,
        type: "device",
        position: project.layout[d.id] ?? { x: -300, y: 0 },
        data: { deviceId: d.id },
      })),
    ],
    [project.modules, project.devices, project.layout],
  );

  const edges: Edge[] = project.wires.flatMap((w) => {
    const terminal = terminalIndex.get(w.address);
    const device = project.devices.find((d) => d.id === w.deviceId);
    if (!terminal || !device) return [];
    const active = simulator.deviceOutput(device.id);
    const energized = active === true || (typeof active === "number" && active > 0);
    const style = { stroke: energized ? "#4ade80" : "#94a3b8", strokeWidth: 2 };
    return isInputDevice(device.kind)
      ? [{ id: w.id, source: device.id, sourceHandle: "io", target: terminal.moduleId, targetHandle: w.address, animated: energized, style }]
      : [{ id: w.id, source: terminal.moduleId, sourceHandle: w.address, target: device.id, targetHandle: "io", animated: energized, style }];
  });

  const resolve = useCallback(
    (c: Connection | Edge) => {
      const sourceDevice = project.devices.find((d) => d.id === c.source);
      const targetDevice = project.devices.find((d) => d.id === c.target);
      const device = sourceDevice ?? targetDevice;
      const address = sourceDevice ? c.targetHandle : c.sourceHandle;
      if (!device || !address) return null;
      const terminal = terminalIndex.get(address);
      if (!terminal || terminal.kind !== getDeviceDefinition(device.kind).terminal) return null;
      return { deviceId: device.id, address };
    },
    [project.devices, terminalIndex],
  );

  const isValidConnection: IsValidConnection = useCallback((c) => resolve(c) !== null, [resolve]);

  const onConnect = useCallback(
    (c: Connection) => {
      const r = resolve(c);
      if (r) connect(r.deviceId, r.address);
    },
    [resolve, connect],
  );

  const onNodesChange: OnNodesChange<AppNode> = useCallback(
    (changes) => {
      for (const ch of changes.getByType("position")) if (ch.position) moveNode(ch.id, ch.position);
    },
    [moveNode],
  );

  return (
    <ReactFlow<AppNode, Edge>
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onConnect={onConnect}
      isValidConnection={isValidConnection}
      onEdgeDoubleClick={(_, edge) => disconnect(edge.id)}
      fitView
      minZoom={0.2}
    >
      <Background gap={20} />
      <Controls />
      <MiniMap pannable zoomable />
    </ReactFlow>
  );
}
