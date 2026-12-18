"use client";

import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ANALOG_FULL_SCALE, type DeviceInstance, type LampColor } from "@/lib/simulation/devices";
import type { Wire } from "@/lib/simulation/project";
import { useSimulatorStore } from "@/store/simulatorStore";

const LAMP_HEX: Record<LampColor, string> = {
  green: "#22c55e",
  red: "#ef4444",
  orange: "#f59e0b",
  blue: "#3b82f6",
  white: "#f8fafc",
};

const COLOR_DARK_SLATE = new THREE.Color("#1e293b");
const COLOR_GREEN = new THREE.Color("#22c55e");
const COLOR_AMBER = new THREE.Color("#f59e0b");
const COLOR_OFF = new THREE.Color("#0f172a");

export const DESK_TOP_Y = 0.96;
export const DESK_TILT_X = 0.24; // inclinaison ergonomique du pupitre

export interface DeskSlotLayout {
  device: DeviceInstance;
  localX: number;
  localZ: number;
}

/** Calcule les emplacements locaux sur le plateau du pupitre pour chaque appareil. */
export function computeDeskLayout(devices: readonly DeviceInstance[]): {
  width: number;
  depth: number;
  slots: DeskSlotLayout[];
} {
  const count = devices.length;
  const cols = Math.min(4, Math.max(1, count));
  const rows = Math.max(1, Math.ceil(count / 4));
  const stepX = 0.72;
  const stepZ = 0.68;
  const width = Math.max(1.8, cols * stepX + 0.5);
  const depth = Math.max(1.1, rows * stepZ + 0.45);

  const slots: DeskSlotLayout[] = devices.map((device, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rowCount = row === rows - 1 ? count - row * cols : cols;
    const localX = (col - (rowCount - 1) / 2) * stepX;
    const localZ = (row - (rows - 1) / 2) * stepZ;
    return { device, localX, localZ };
  });

  return { width, depth, slots };
}

function setPointerCursor(pointer: boolean) {
  if (typeof document !== "undefined") {
    document.body.style.cursor = pointer ? "pointer" : "auto";
  }
}

function Pushbutton3D({ device }: { device: DeviceInstance }) {
  const capRef = useRef<THREE.Mesh>(null);
  const isNC = device.props?.contact === "NC";
  const color = isNC ? "#dc2626" : "#16a34a";
  const pressingRef = useRef(false);

  useEffect(() => {
    const release = () => {
      if (pressingRef.current) {
        pressingRef.current = false;
        useSimulatorStore.getState().setDeviceInput(device.id, false);
      }
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      setPointerCursor(false);
    };
  }, [device.id]);

  useFrame((_, delta) => {
    const sim = useSimulatorStore.getState().simulator;
    const pressed = sim.getDeviceInput(device.id) === true;
    const cap = capRef.current;
    if (cap) {
      const targetY = pressed ? 0.045 : 0.095;
      cap.position.y = THREE.MathUtils.lerp(cap.position.y, targetY, Math.min(1, delta * 22));
    }
  });

  const handleDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    pressingRef.current = true;
    useSimulatorStore.getState().setDeviceInput(device.id, true);
  };

  return (
    <group>
      <mesh position={[0, 0.025, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.17, 0.05, 24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.6} />
      </mesh>
      <mesh
        ref={capRef}
        position={[0, 0.095, 0]}
        castShadow
        onPointerDown={handleDown}
        onPointerOver={(e) => {
          e.stopPropagation();
          setPointerCursor(true);
        }}
        onPointerOut={() => setPointerCursor(false)}
      >
        <cylinderGeometry args={[0.115, 0.12, 0.08, 24]} />
        <meshStandardMaterial color={color} roughness={0.3} metalness={0.1} />
      </mesh>
    </group>
  );
}

function Switch3D({ device }: { device: DeviceInstance }) {
  const leverRef = useRef<THREE.Group>(null);
  const dotRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => () => setPointerCursor(false), []);

  useFrame((_, delta) => {
    const on = useSimulatorStore.getState().simulator.getDeviceInput(device.id) === true;
    if (leverRef.current) {
      const targetRot = on ? -0.55 : 0.55;
      leverRef.current.rotation.x = THREE.MathUtils.lerp(leverRef.current.rotation.x, targetRot, Math.min(1, delta * 18));
    }
    if (dotRef.current) {
      dotRef.current.color.copy(on ? COLOR_GREEN : COLOR_DARK_SLATE);
      dotRef.current.emissive.copy(on ? COLOR_GREEN : COLOR_OFF);
      dotRef.current.emissiveIntensity = on ? 1.5 : 0;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const store = useSimulatorStore.getState();
    const current = store.simulator.getDeviceInput(device.id) === true;
    store.setDeviceInput(device.id, !current);
  };

  return (
    <group
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setPointerCursor(true);
      }}
      onPointerOut={() => setPointerCursor(false)}
    >
      {/* Embase */}
      <mesh position={[0, 0.025, 0]} castShadow>
        <boxGeometry args={[0.24, 0.05, 0.24]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.5} />
      </mesh>
      {/* Écrou de serrage */}
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.03, 6]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.85} />
      </mesh>
      {/* Levier basculant */}
      <group ref={leverRef} position={[0, 0.06, 0]}>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.028, 0.2, 12]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.25} metalness={0.9} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial color="#0f766e" roughness={0.3} />
        </mesh>
      </group>
      {/* Voyant témoin position */}
      <mesh position={[0, 0.055, 0.09]}>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshStandardMaterial ref={dotRef} color="#1e293b" emissive="#0f172a" />
      </mesh>
    </group>
  );
}

function Potentiometer3D({ device }: { device: DeviceInstance }) {
  const knobRef = useRef<THREE.Group>(null);

  useEffect(() => () => setPointerCursor(false), []);

  useFrame((_, delta) => {
    const raw = useSimulatorStore.getState().simulator.getDeviceInput(device.id);
    const ratio = typeof raw === "number" ? raw / ANALOG_FULL_SCALE : 0;
    if (knobRef.current) {
      // -135° à +135° autour de Y (rotation horaire vue de dessus)
      const targetAngle = 2.35 - ratio * 4.7;
      knobRef.current.rotation.y = THREE.MathUtils.lerp(knobRef.current.rotation.y, targetAngle, Math.min(1, delta * 14));
    }
  });

  const adjust = (stepPct: number) => {
    const store = useSimulatorStore.getState();
    const raw = store.simulator.getDeviceInput(device.id);
    const currentPct = typeof raw === "number" ? Math.round((raw / ANALOG_FULL_SCALE) * 100) : 0;
    let nextPct = currentPct + stepPct;
    if (nextPct > 100) nextPct = 0;
    if (nextPct < 0) nextPct = 100;
    store.setDeviceInput(device.id, Math.round((nextPct / 100) * ANALOG_FULL_SCALE));
  };

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        adjust(e.shiftKey ? -10 : 10);
      }}
      onContextMenu={(e) => {
        e.stopPropagation();
        e.nativeEvent.preventDefault();
        adjust(-10);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setPointerCursor(true);
      }}
      onPointerOut={() => setPointerCursor(false)}
    >
      <mesh position={[0, 0.015, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.2, 0.03, 24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>
      <group ref={knobRef} position={[0, 0.03, 0]}>
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.125, 0.135, 0.12, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.4} />
        </mesh>
        {/* Index repère ambre */}
        <mesh position={[0, 0.125, -0.06]}>
          <boxGeometry args={[0.022, 0.015, 0.08]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function Lamp3D({ device }: { device: DeviceInstance }) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const lampHex = LAMP_HEX[device.props?.color ?? "green"];
  const onColor = useMemo(() => new THREE.Color(lampHex), [lampHex]);

  useFrame(() => {
    const out = useSimulatorStore.getState().simulator.deviceOutput(device.id);
    const on = out === true;
    const mat = matRef.current;
    if (!mat) return;
    mat.color.copy(on ? onColor : COLOR_DARK_SLATE);
    mat.emissive.copy(on ? onColor : COLOR_OFF);
    mat.emissiveIntensity = on ? 2.2 : 0.05;
  });

  return (
    <group>
      <mesh position={[0, 0.025, 0]} castShadow>
        <cylinderGeometry args={[0.145, 0.16, 0.05, 24]} />
        <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.7} />
      </mesh>
      <mesh position={[0, 0.07, 0]} castShadow>
        <sphereGeometry args={[0.115, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial ref={matRef} color="#1e293b" emissive="#0f172a" roughness={0.2} metalness={0.1} />
      </mesh>
    </group>
  );
}

function Motor3D({ device }: { device: DeviceInstance }) {
  const shaftRef = useRef<THREE.Group>(null);
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);
  const speedRef = useRef(0);

  useFrame((_, delta) => {
    const running = useSimulatorStore.getState().simulator.deviceOutput(device.id) === true;
    speedRef.current = THREE.MathUtils.lerp(speedRef.current, running ? 14 : 0, Math.min(1, delta * 5));
    if (shaftRef.current) {
      shaftRef.current.rotation.z -= speedRef.current * delta;
    }
    if (ledRef.current) {
      ledRef.current.color.copy(running ? COLOR_GREEN : COLOR_DARK_SLATE);
      ledRef.current.emissive.copy(running ? COLOR_GREEN : COLOR_OFF);
      ledRef.current.emissiveIntensity = running ? 1.8 : 0;
    }
  });

  return (
    <group>
      {/* Socle moteur */}
      <mesh position={[0, 0.025, 0]} castShadow>
        <boxGeometry args={[0.34, 0.05, 0.36]} />
        <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.6} />
      </mesh>
      {/* Carcasse cylindrique */}
      <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.145, 0.145, 0.3, 20]} />
        <meshStandardMaterial color="#0f766e" roughness={0.45} metalness={0.5} />
      </mesh>
      {/* Boîte à bornes supérieure */}
      <mesh position={[0, 0.32, -0.02]} castShadow>
        <boxGeometry args={[0.13, 0.07, 0.13]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.4} />
      </mesh>
      {/* Voyant marche */}
      <mesh position={[0.09, 0.32, 0.045]}>
        <sphereGeometry args={[0.02, 10, 10]} />
        <meshStandardMaterial ref={ledRef} color="#1e293b" emissive="#0f172a" />
      </mesh>
      {/* Arbre et hélice frontale */}
      <group ref={shaftRef} position={[0, 0.17, 0.17]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.08, 12]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.9} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]} position={[0, 0, 0.03]}>
            <boxGeometry args={[0.04, 0.24, 0.015]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.6} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Gauge3D({ device }: { device: DeviceInstance }) {
  const barRef = useRef<THREE.Mesh>(null);
  const barMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    const out = useSimulatorStore.getState().simulator.deviceOutput(device.id);
    const ratio = typeof out === "number" ? Math.max(0.02, Math.min(1, out / ANALOG_FULL_SCALE)) : 0.02;
    if (barRef.current) {
      barRef.current.scale.x = ratio;
      barRef.current.position.x = -0.19 * (1 - ratio);
    }
    if (barMatRef.current) {
      barMatRef.current.emissive.copy(ratio > 0.04 ? COLOR_AMBER : COLOR_OFF);
      barMatRef.current.emissiveIntensity = ratio > 0.04 ? 1.2 : 0;
    }
  });

  return (
    <group>
      {/* Boîtier afficheur */}
      <mesh position={[0, 0.09, 0]} castShadow>
        <boxGeometry args={[0.46, 0.18, 0.22]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.4} />
      </mesh>
      {/* Fond écran */}
      <mesh position={[0, 0.182, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.4, 0.12]} />
        <meshStandardMaterial color="#020617" />
      </mesh>
      {/* Barre lumineuse proportionnelle */}
      <mesh ref={barRef} position={[0, 0.186, 0]}>
        <boxGeometry args={[0.38, 0.01, 0.08]} />
        <meshStandardMaterial ref={barMatRef} color="#fbbf24" emissive="#0f172a" />
      </mesh>
    </group>
  );
}

function DeviceMesh3D({
  device,
  address,
  position,
  showLabels,
}: {
  device: DeviceInstance;
  address?: string;
  position: [number, number, number];
  showLabels: boolean;
}) {
  return (
    <group position={position}>
      {device.kind === "pushbutton" && <Pushbutton3D device={device} />}
      {device.kind === "switch" && <Switch3D device={device} />}
      {device.kind === "potentiometer" && <Potentiometer3D device={device} />}
      {device.kind === "lamp" && <Lamp3D device={device} />}
      {device.kind === "motor" && <Motor3D device={device} />}
      {device.kind === "gauge" && <Gauge3D device={device} />}

      {showLabels && (
        <Html position={[0, 0.42, 0]} center distanceFactor={8}>
          <div className="pointer-events-none rounded bg-slate-900/90 px-1.5 py-0.5 text-center text-[10px] leading-tight whitespace-nowrap text-slate-100 ring-1 ring-slate-600">
            <div className="font-semibold">{device.label}</div>
            {address && <div className="font-mono text-[9px] text-amber-300">{address}</div>}
          </div>
        </Html>
      )}
    </group>
  );
}

export interface FieldDevices3DProps {
  devices: readonly DeviceInstance[];
  wires: readonly Wire[];
  position?: [number, number, number];
  rotation?: [number, number, number];
  showLabels?: boolean;
}

/** Pupitre opérateur industriel regroupant les appareils de terrain interactifs. */
export function FieldDevices3D({
  devices,
  wires,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  showLabels = false,
}: FieldDevices3DProps) {
  const { width, depth, slots } = useMemo(() => computeDeskLayout(devices), [devices]);

  if (devices.length === 0) return null;

  return (
    <group position={position} rotation={rotation}>
      {/* Pieds du pupitre */}
      <mesh position={[-width / 2 + 0.16, DESK_TOP_Y / 2 - 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, DESK_TOP_Y - 0.08, depth * 0.7]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.7} />
      </mesh>
      <mesh position={[width / 2 - 0.16, DESK_TOP_Y / 2 - 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, DESK_TOP_Y - 0.08, depth * 0.7]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.7} />
      </mesh>

      {/* Plateau incliné */}
      <group position={[0, DESK_TOP_Y, 0]} rotation={[DESK_TILT_X, 0, 0]}>
        <mesh position={[0, -0.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, 0.1, depth]} />
          <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.45} />
        </mesh>
        {/* Bandeau avant jaune/pétrole */}
        <mesh position={[0, -0.05, depth / 2 + 0.005]}>
          <boxGeometry args={[width - 0.08, 0.04, 0.02]} />
          <meshStandardMaterial color="#0f766e" roughness={0.4} />
        </mesh>

        {slots.map(({ device, localX, localZ }) => {
          const address = wires.find((w) => w.deviceId === device.id)?.address;
          return (
            <DeviceMesh3D
              key={device.id}
              device={device}
              address={address}
              position={[localX, 0, localZ]}
              showLabels={showLabels}
            />
          );
        })}
      </group>
    </group>
  );
}
