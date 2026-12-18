"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { moduleTerminals, type ModuleInstance, type Terminal } from "@/lib/hardware/addressing";
import { getModuleDefinition, type ModuleDefinition } from "@/lib/hardware/catalog";
import { ANALOG_FULL_SCALE } from "@/lib/simulation/devices";
import { useSimulatorStore } from "@/store/simulatorStore";
import { createModuleFaceTexture } from "./textures";

const MODULE_HEIGHT = 1.28;
const MODULE_DEPTH = 0.78;
const CPU_WIDTH = 1.16;
const SM_WIDTH = 0.62;
const MODULE_GAP = 0.03;

const COLOR_LED_OFF = new THREE.Color("#1e293b");
const COLOR_LED_GREEN = new THREE.Color("#22c55e");
const COLOR_LED_AMBER = new THREE.Color("#f59e0b");
const COLOR_LED_RED = new THREE.Color("#ef4444");
const COLOR_ANALOG_ON = new THREE.Color("#fbbf24");
const COLOR_ANALOG_OFF = new THREE.Color("#334155");

export interface RackModuleLayout {
  module: ModuleInstance;
  def: ModuleDefinition;
  x: number;
  width: number;
  terminals: Terminal[];
}

/** Calcule les positions X centrées sur le rail DIN pour tous les modules du rack. */
export function computeRackLayout(modules: readonly ModuleInstance[]): {
  totalWidth: number;
  entries: RackModuleLayout[];
} {
  const sorted = [...modules].sort((a, b) => a.slot - b.slot);
  let cursor = 0;
  const raw: RackModuleLayout[] = [];

  for (const mod of sorted) {
    const def = getModuleDefinition(mod.catalogId);
    const width = def.family === "cpu" ? CPU_WIDTH : SM_WIDTH;
    const x = cursor + width / 2;
    cursor += width + MODULE_GAP;
    raw.push({
      module: mod,
      def,
      x,
      width,
      terminals: moduleTerminals(mod),
    });
  }

  const totalWidth = Math.max(1.4, cursor - MODULE_GAP);
  const offset = totalWidth / 2;
  return {
    totalWidth,
    entries: raw.map((e) => ({ ...e, x: e.x - offset })),
  };
}

function ModuleMesh3D({ entry, showLabels }: { entry: RackModuleLayout; showLabels: boolean }) {
  const { module, def, x, width, terminals } = entry;
  const isCpu = def.family === "cpu";

  const diTerminals = useMemo(() => terminals.filter((t) => t.kind === "DI"), [terminals]);
  const dqTerminals = useMemo(() => terminals.filter((t) => t.kind === "DQ"), [terminals]);
  const aiTerminals = useMemo(() => terminals.filter((t) => t.kind === "AI"), [terminals]);
  const aqTerminals = useMemo(() => terminals.filter((t) => t.kind === "AQ"), [terminals]);

  const faceTexture = useMemo(
    () =>
      createModuleFaceTexture({
        name: def.name.replace(" DC/DC/DC", ""),
        orderNumber: def.orderNumber,
        isCpu,
        slot: module.slot,
      }),
    [def.name, def.orderNumber, isCpu, module.slot],
  );

  useEffect(() => () => faceTexture.dispose(), [faceTexture]);

  const runLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const errLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const diLedRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const dqLedRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const aiBarRefs = useRef<(THREE.Mesh | null)[]>([]);
  const aqBarRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const cpu = useSimulatorStore.getState().simulator.cpu;

    if (runLedRef.current) {
      const running = cpu.mode === "RUN";
      runLedRef.current.color.copy(running ? COLOR_LED_GREEN : COLOR_LED_AMBER);
      runLedRef.current.emissive.copy(running ? COLOR_LED_GREEN : COLOR_LED_AMBER);
      runLedRef.current.emissiveIntensity = running ? 1.8 : 1.1;
    }

    if (errLedRef.current) {
      const hasErr = Boolean(cpu.lastError);
      const blink = Math.sin(clock.elapsedTime * 8) > 0;
      const lit = hasErr && blink;
      errLedRef.current.color.copy(lit ? COLOR_LED_RED : COLOR_LED_OFF);
      errLedRef.current.emissive.copy(lit ? COLOR_LED_RED : COLOR_LED_OFF);
      errLedRef.current.emissiveIntensity = lit ? 2.2 : 0;
    }

    diTerminals.forEach((t, i) => {
      const mat = diLedRefs.current[i];
      if (!mat) return;
      const on = cpu.memory.getBit(t.address);
      mat.color.copy(on ? COLOR_LED_GREEN : COLOR_LED_OFF);
      mat.emissive.copy(on ? COLOR_LED_GREEN : COLOR_LED_OFF);
      mat.emissiveIntensity = on ? 1.8 : 0;
    });

    dqTerminals.forEach((t, i) => {
      const mat = dqLedRefs.current[i];
      if (!mat) return;
      const on = cpu.memory.getBit(t.address);
      mat.color.copy(on ? COLOR_LED_GREEN : COLOR_LED_OFF);
      mat.emissive.copy(on ? COLOR_LED_GREEN : COLOR_LED_OFF);
      mat.emissiveIntensity = on ? 1.8 : 0;
    });

    aiTerminals.forEach((t, i) => {
      const mesh = aiBarRefs.current[i];
      if (!mesh) return;
      const ratio = Math.max(0.05, Math.min(1, cpu.memory.getWord(t.address) / ANALOG_FULL_SCALE));
      mesh.scale.x = ratio;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissive.copy(ratio > 0.06 ? COLOR_ANALOG_ON : COLOR_ANALOG_OFF);
      mat.emissiveIntensity = ratio > 0.06 ? 0.9 : 0;
    });

    aqTerminals.forEach((t, i) => {
      const mesh = aqBarRefs.current[i];
      if (!mesh) return;
      const ratio = Math.max(0.05, Math.min(1, cpu.memory.getWord(t.address) / ANALOG_FULL_SCALE));
      mesh.scale.x = ratio;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissive.copy(ratio > 0.06 ? COLOR_ANALOG_ON : COLOR_ANALOG_OFF);
      mat.emissiveIntensity = ratio > 0.06 ? 0.9 : 0;
    });
  });

  const frontZ = MODULE_DEPTH / 2;
  const ledRowSpan = width - 0.14;

  return (
    <group position={[x, 0, 0]}>
      {/* Boîtier principal S7-1200 */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, MODULE_HEIGHT, MODULE_DEPTH]} />
        <meshStandardMaterial color="#475569" roughness={0.55} metalness={0.25} />
      </mesh>

      {/* Capot supérieur (bornier entrées) */}
      <mesh position={[0, MODULE_HEIGHT / 2 - 0.13, 0.02]} castShadow>
        <boxGeometry args={[width - 0.04, 0.22, MODULE_DEPTH - 0.04]} />
        <meshStandardMaterial color="#334155" roughness={0.65} metalness={0.2} />
      </mesh>

      {/* Capot inférieur (bornier sorties) */}
      <mesh position={[0, -MODULE_HEIGHT / 2 + 0.13, 0.02]} castShadow>
        <boxGeometry args={[width - 0.04, 0.22, MODULE_DEPTH - 0.04]} />
        <meshStandardMaterial color="#334155" roughness={0.65} metalness={0.2} />
      </mesh>

      {/* Plaque frontale avec sérigraphie */}
      <mesh position={[0, 0.02, frontZ + 0.004]}>
        <planeGeometry args={[width - 0.08, 0.56]} />
        <meshStandardMaterial map={faceTexture} roughness={0.45} metalness={0.1} />
      </mesh>

      {/* LEDs système CPU / DIAG module */}
      {isCpu ? (
        <group position={[-width / 2 + 0.18, -0.04, frontZ + 0.015]}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.024, 12, 12]} />
            <meshStandardMaterial ref={runLedRef} color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1} />
          </mesh>
          <mesh position={[0.14, 0, 0]}>
            <sphereGeometry args={[0.024, 12, 12]} />
            <meshStandardMaterial ref={errLedRef} color="#1e293b" emissive="#1e293b" emissiveIntensity={0} />
          </mesh>
          <mesh position={[0.28, 0, 0]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          {/* Port Ethernet RJ45 */}
          <mesh position={[0.14, -0.17, -0.005]}>
            <boxGeometry args={[0.16, 0.12, 0.02]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.6} />
          </mesh>
        </group>
      ) : (
        <mesh position={[-width / 2 + 0.14, -0.04, frontZ + 0.015]}>
          <sphereGeometry args={[0.022, 12, 12]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.2} />
        </mesh>
      )}

      {/* Rangée LEDs Entrées TOR (haut) */}
      {diTerminals.map((t, i) => {
        const cols = Math.min(8, diTerminals.length);
        const col = i % 8;
        const row = Math.floor(i / 8);
        const lx = -ledRowSpan / 2 + (cols > 1 ? (col / (cols - 1)) * ledRowSpan : ledRowSpan / 2);
        const ly = MODULE_HEIGHT / 2 - 0.31 - row * 0.055;
        return (
          <mesh key={t.address} position={[lx, ly, frontZ + 0.014]}>
            <boxGeometry args={[0.04, 0.026, 0.018]} />
            <meshStandardMaterial
              ref={(el) => {
                diLedRefs.current[i] = el;
              }}
              color="#1e293b"
              emissive="#1e293b"
              emissiveIntensity={0}
            />
          </mesh>
        );
      })}

      {/* Rangée LEDs Sorties TOR (bas) */}
      {dqTerminals.map((t, i) => {
        const cols = Math.min(8, dqTerminals.length);
        const col = i % 8;
        const row = Math.floor(i / 8);
        const lx = -ledRowSpan / 2 + (cols > 1 ? (col / (cols - 1)) * ledRowSpan : ledRowSpan / 2);
        const ly = -MODULE_HEIGHT / 2 + 0.31 + row * 0.055;
        return (
          <mesh key={t.address} position={[lx, ly, frontZ + 0.014]}>
            <boxGeometry args={[0.04, 0.026, 0.018]} />
            <meshStandardMaterial
              ref={(el) => {
                dqLedRefs.current[i] = el;
              }}
              color="#1e293b"
              emissive="#1e293b"
              emissiveIntensity={0}
            />
          </mesh>
        );
      })}

      {/* Barres analogiques AI (haut) */}
      {aiTerminals.map((t, i) => (
        <group key={t.address} position={[0, MODULE_HEIGHT / 2 - 0.06 - i * 0.055, frontZ + 0.025]}>
          <mesh>
            <boxGeometry args={[width - 0.16, 0.028, 0.01]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh
            ref={(el) => {
              aiBarRefs.current[i] = el;
            }}
            position={[0, 0, 0.008]}
          >
            <boxGeometry args={[width - 0.18, 0.022, 0.01]} />
            <meshStandardMaterial color="#f59e0b" emissive="#334155" emissiveIntensity={0} />
          </mesh>
        </group>
      ))}

      {/* Barres analogiques AQ (bas) */}
      {aqTerminals.map((t, i) => (
        <group key={t.address} position={[0, -MODULE_HEIGHT / 2 + 0.06 + i * 0.055, frontZ + 0.025]}>
          <mesh>
            <boxGeometry args={[width - 0.16, 0.028, 0.01]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh
            ref={(el) => {
              aqBarRefs.current[i] = el;
            }}
            position={[0, 0, 0.008]}
          >
            <boxGeometry args={[width - 0.18, 0.022, 0.01]} />
            <meshStandardMaterial color="#f59e0b" emissive="#334155" emissiveIntensity={0} />
          </mesh>
        </group>
      ))}

      {showLabels && (
        <Html position={[0, MODULE_HEIGHT / 2 + 0.22, 0]} center distanceFactor={9}>
          <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-teal-200 ring-1 ring-teal-500/40">
            {def.name.replace(" DC/DC/DC", "")} (S{module.slot})
          </div>
        </Html>
      )}
    </group>
  );
}

export interface PlcRack3DProps {
  modules: readonly ModuleInstance[];
  position?: [number, number, number];
  rotation?: [number, number, number];
  showLabels?: boolean;
  /** Hauteur du centre du rail par rapport au sol local (support pied inclus). */
  railHeight?: number;
}

/** Rack S7-1200 sur rail DIN TS35 et support industriel. */
export function PlcRack3D({
  modules,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  showLabels = false,
  railHeight = 1.65,
}: PlcRack3DProps) {
  const { totalWidth, entries } = useMemo(() => computeRackLayout(modules), [modules]);
  const plateWidth = totalWidth + 0.6;

  return (
    <group position={position} rotation={rotation}>
      {/* Platine arrière de montage */}
      <mesh position={[0, railHeight, -MODULE_DEPTH / 2 - 0.12]} castShadow receiveShadow>
        <boxGeometry args={[plateWidth, MODULE_HEIGHT + 0.6, 0.06]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} metalness={0.5} />
      </mesh>

      {/* Rail DIN TS35 aluminium */}
      <mesh position={[0, railHeight, -MODULE_DEPTH / 2 - 0.05]} castShadow>
        <boxGeometry args={[plateWidth - 0.16, 0.22, 0.07]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.85} />
      </mesh>

      {/* Pied support métallique jusqu'au sol */}
      <mesh position={[0, railHeight / 2, -MODULE_DEPTH / 2 - 0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.16, railHeight, 0.12]} />
        <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.7} />
      </mesh>
      <mesh position={[0, 0.03, -MODULE_DEPTH / 2 - 0.14]} receiveShadow>
        <boxGeometry args={[Math.min(plateWidth, 1.4), 0.06, 0.7]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} metalness={0.6} />
      </mesh>

      {/* Modules CPU et SM */}
      <group position={[0, railHeight, 0]}>
        {entries.map((entry) => (
          <ModuleMesh3D key={entry.module.id} entry={entry} showLabels={showLabels} />
        ))}
      </group>
    </group>
  );
}
