"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ModuleInstance } from "@/lib/hardware/addressing";
import type { DeviceInstance } from "@/lib/simulation/devices";
import type { Wire } from "@/lib/simulation/project";
import { useSimulatorStore } from "@/store/simulatorStore";
import { DESK_TILT_X, DESK_TOP_Y, computeDeskLayout } from "./FieldDevices3D";
import { computeRackLayout } from "./PlcRack3D";

const COLOR_IDLE = new THREE.Color("#64748b");
const COLOR_ENERGIZED = new THREE.Color("#22c55e");
const COLOR_EMISSIVE_OFF = new THREE.Color("#000000");

interface WireMeshData {
  id: string;
  deviceId: string;
  geometry: THREE.TubeGeometry;
}

export interface Wiring3DProps {
  modules: readonly ModuleInstance[];
  devices: readonly DeviceInstance[];
  wires: readonly Wire[];
  rackPos: [number, number, number];
  rackRot: [number, number, number];
  rackRailHeight?: number;
  deskPos: [number, number, number];
  deskRot: [number, number, number];
  visible: boolean;
}

/** Fils 3D courbes reliant les bornes du rack S7-1200 aux appareils du pupitre. */
export function Wiring3D({
  modules,
  devices,
  wires,
  rackPos,
  rackRot,
  rackRailHeight = 1.65,
  deskPos,
  deskRot,
  visible,
}: Wiring3DProps) {
  const matRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const wireGeometries = useMemo<WireMeshData[]>(() => {
    if (!visible || wires.length === 0) return [];

    const rackLayout = computeRackLayout(modules);
    const deskLayout = computeDeskLayout(devices);
    const rackEuler = new THREE.Euler(...rackRot);
    const deskEuler = new THREE.Euler(...deskRot);
    const rackOrigin = new THREE.Vector3(...rackPos);
    const deskOrigin = new THREE.Vector3(...deskPos);

    // Index des bornes sur le rack
    const terminalPositions = new Map<string, THREE.Vector3>();
    for (const entry of rackLayout.entries) {
      const inputs = entry.terminals.filter((t) => t.kind === "DI" || t.kind === "AI");
      const outputs = entry.terminals.filter((t) => t.kind === "DQ" || t.kind === "AQ");

      const placeGroup = (list: typeof inputs, isTop: boolean) => {
        list.forEach((t, i) => {
          const span = Math.max(0.2, entry.width - 0.16);
          const lx = list.length > 1 ? -span / 2 + (i / (list.length - 1)) * span : 0;
          const ly = isTop ? rackRailHeight + 0.52 : rackRailHeight - 0.52;
          const pt = new THREE.Vector3(entry.x + lx, ly, 0.34).applyEuler(rackEuler).add(rackOrigin);
          terminalPositions.set(t.address, pt);
        });
      };
      placeGroup(inputs, true);
      placeGroup(outputs, false);
    }

    // Index des appareils sur le pupitre
    const devicePositions = new Map<string, THREE.Vector3>();
    for (const slot of deskLayout.slots) {
      const localOnDesk = new THREE.Vector3(slot.localX, -0.02, slot.localZ)
        .applyEuler(new THREE.Euler(DESK_TILT_X, 0, 0))
        .add(new THREE.Vector3(0, DESK_TOP_Y, 0));
      const world = localOnDesk.applyEuler(deskEuler).add(deskOrigin);
      devicePositions.set(slot.device.id, world);
    }

    const result: WireMeshData[] = [];
    wires.forEach((w, idx) => {
      const start = devicePositions.get(w.deviceId);
      const end = terminalPositions.get(w.address);
      if (!start || !end) return;

      const mid1 = new THREE.Vector3().lerpVectors(start, end, 0.32);
      mid1.y = Math.min(start.y, end.y) - 0.35 - (idx % 3) * 0.06;
      const mid2 = new THREE.Vector3().lerpVectors(start, end, 0.72);
      mid2.y = Math.min(start.y, end.y) - 0.25 + (idx % 2) * 0.08;

      const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
      const geometry = new THREE.TubeGeometry(curve, 22, 0.014, 8, false);
      result.push({ id: w.id, deviceId: w.deviceId, geometry });
    });

    return result;
  }, [visible, wires, modules, devices, rackPos, rackRot, rackRailHeight, deskPos, deskRot]);

  useEffect(() => {
    return () => {
      for (const w of wireGeometries) w.geometry.dispose();
    };
  }, [wireGeometries]);

  useFrame(() => {
    if (!visible) return;
    const sim = useSimulatorStore.getState().simulator;
    wireGeometries.forEach((w, i) => {
      const mat = matRefs.current[i];
      if (!mat) return;
      const val = sim.deviceOutput(w.deviceId);
      const energized = val === true || (typeof val === "number" && val > 0);
      mat.color.copy(energized ? COLOR_ENERGIZED : COLOR_IDLE);
      mat.emissive.copy(energized ? COLOR_ENERGIZED : COLOR_EMISSIVE_OFF);
      mat.emissiveIntensity = energized ? 0.9 : 0;
    });
  });

  if (!visible || wireGeometries.length === 0) return null;

  return (
    <group>
      {wireGeometries.map((w, i) => (
        <mesh key={w.id} geometry={w.geometry}>
          <meshStandardMaterial
            ref={(el) => {
              matRefs.current[i] = el;
            }}
            color="#64748b"
            roughness={0.5}
          />
        </mesh>
      ))}
    </group>
  );
}
