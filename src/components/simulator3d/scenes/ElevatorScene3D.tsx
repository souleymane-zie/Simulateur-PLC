"use client";

import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useSimulatorStore } from "@/store/simulatorStore";

const FLOOR_STEP = 1.75;
const CABIN_BASE_Y = 0.08;

const COLOR_OFF = new THREE.Color("#1e293b");
const COLOR_GREEN = new THREE.Color("#22c55e");
const COLOR_AMBER = new THREE.Color("#f59e0b");

function setPointer(on: boolean) {
  if (typeof document !== "undefined") document.body.style.cursor = on ? "pointer" : "auto";
}

function CallButton3D({
  deviceId,
  position,
  label,
  showLabels,
}: {
  deviceId: string;
  position: [number, number, number];
  label: string;
  showLabels: boolean;
}) {
  const pressingRef = useRef(false);
  const capRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const release = () => {
      if (pressingRef.current) {
        pressingRef.current = false;
        useSimulatorStore.getState().setDeviceInput(deviceId, false);
      }
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      setPointer(false);
    };
  }, [deviceId]);

  useFrame(() => {
    const pressed = useSimulatorStore.getState().simulator.getDeviceInput(deviceId) === true;
    if (capRef.current) {
      capRef.current.position.z = pressed ? 0.035 : 0.065;
    }
  });

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    pressingRef.current = true;
    useSimulatorStore.getState().setDeviceInput(deviceId, true);
  };

  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.18, 0.24, 0.08]} />
        <meshStandardMaterial color="#334155" metalness={0.5} />
      </mesh>
      <mesh
        ref={capRef}
        position={[0, 0, 0.065]}
        rotation={[Math.PI / 2, 0, 0]}
        onPointerDown={onDown}
        onPointerOver={(e) => {
          e.stopPropagation();
          setPointer(true);
        }}
        onPointerOut={() => setPointer(false)}
      >
        <cylinderGeometry args={[0.055, 0.055, 0.05, 16]} />
        <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.6} />
      </mesh>
      {showLabels && (
        <Html position={[0.25, 0, 0.05]} center distanceFactor={9}>
          <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-sky-200">
            {label}
          </div>
        </Html>
      )}
    </group>
  );
}

export function ElevatorScene3D({ showLabels }: { showLabels: boolean }) {
  const cabinRef = useRef<THREE.Group>(null);
  const counterweightRef = useRef<THREE.Mesh>(null);
  const pulleyRef = useRef<THREE.Mesh>(null);
  const doorLeftRef = useRef<THREE.Mesh>(null);
  const doorRightRef = useRef<THREE.Mesh>(null);
  const floorLedRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const motorUpLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const motorDownLedRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    const state = useSimulatorStore.getState().simulator.plant?.getState();
    if (!state || state.kind !== "elevator") return;

    const cabinY = CABIN_BASE_Y + state.position * FLOOR_STEP;
    if (cabinRef.current) {
      cabinRef.current.position.y = cabinY;
    }
    if (counterweightRef.current) {
      counterweightRef.current.position.y = CABIN_BASE_Y + (2 - state.position) * FLOOR_STEP + 0.7;
    }
    if (pulleyRef.current) {
      if (state.movingUp && state.doorOpen < 0.05) pulleyRef.current.rotation.z -= 4 * delta;
      else if (state.movingDown && state.doorOpen < 0.05) pulleyRef.current.rotation.z += 4 * delta;
    }

    const slide = state.doorOpen * 0.34;
    if (doorLeftRef.current) doorLeftRef.current.position.x = -0.32 - slide;
    if (doorRightRef.current) doorRightRef.current.position.x = 0.32 + slide;

    state.floorSensors.forEach((active, i) => {
      const mat = floorLedRefs.current[i];
      if (!mat) return;
      mat.color.copy(active ? COLOR_GREEN : COLOR_OFF);
      mat.emissive.copy(active ? COLOR_GREEN : COLOR_OFF);
      mat.emissiveIntensity = active ? 2.0 : 0;
    });

    if (motorUpLedRef.current) {
      motorUpLedRef.current.color.copy(state.movingUp ? COLOR_GREEN : COLOR_OFF);
      motorUpLedRef.current.emissive.copy(state.movingUp ? COLOR_GREEN : COLOR_OFF);
      motorUpLedRef.current.emissiveIntensity = state.movingUp ? 1.8 : 0;
    }
    if (motorDownLedRef.current) {
      motorDownLedRef.current.color.copy(state.movingDown ? COLOR_AMBER : COLOR_OFF);
      motorDownLedRef.current.emissive.copy(state.movingDown ? COLOR_AMBER : COLOR_OFF);
      motorDownLedRef.current.emissiveIntensity = state.movingDown ? 1.8 : 0;
    }
  });

  const shaftHeight = FLOOR_STEP * 3 + 0.6;
  const floorMeta = [
    { level: 0, label: "RDC (I0.3)", btnId: "b1", btnLabel: "Appel RDC" },
    { level: 1, label: "1er (I0.4)", btnId: "b2", btnLabel: "Appel 1er" },
    { level: 2, label: "2e (I0.5)", btnId: "b3", btnLabel: "Appel 2e" },
  ];

  return (
    <group>
      {/* Socle gaine */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[2.2, 0.08, 2.2]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} />
      </mesh>

      {/* 4 montants structurels de la gaine */}
      {(
        [
          [-0.88, -0.78],
          [0.88, -0.78],
          [-0.88, 0.78],
          [0.88, 0.78],
        ] as const
      ).map(([x, z], i) => (
        <mesh key={i} position={[x, shaftHeight / 2, z]} castShadow>
          <boxGeometry args={[0.09, shaftHeight, 0.09]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.4} />
        </mesh>
      ))}

      {/* Paroi vitrée latérale */}
      {[-0.88, 0.88].map((x, i) => (
        <mesh key={i} position={[x, shaftHeight / 2, 0]}>
          <boxGeometry args={[0.02, shaftHeight - 0.2, 1.48]} />
          <meshStandardMaterial color="#94a3b8" transparent opacity={0.14} depthWrite={false} />
        </mesh>
      ))}

      {/* Paliers, capteurs et boutons d'appel pour chaque étage */}
      {floorMeta.map((f, i) => {
        const y = CABIN_BASE_Y + f.level * FLOOR_STEP;
        return (
          <group key={f.level} position={[0, y, 0]}>
            {/* Dalle palier avant */}
            <mesh position={[0, -0.04, 1.25]} receiveShadow>
              <boxGeometry args={[2.0, 0.08, 0.95]} />
              <meshStandardMaterial color="#334155" roughness={0.7} />
            </mesh>
            {/* LED capteur étage sur montant droit */}
            <mesh position={[0.88, 0.65, 0.83]}>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial
                ref={(el) => {
                  floorLedRefs.current[i] = el;
                }}
                color="#1e293b"
              />
            </mesh>
            {/* Bouton d'appel palier cliquable */}
            <CallButton3D
              deviceId={f.btnId}
              position={[0.88, 0.95, 0.84]}
              label={f.btnLabel}
              showLabels={showLabels}
            />
            {showLabels && (
              <Html position={[-1.15, 0.65, 0.6]} center distanceFactor={9}>
                <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-emerald-300">
                  {f.label}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Machinerie en sommet de gaine */}
      <group position={[0, shaftHeight + 0.1, 0]}>
        <mesh castShadow>
          <boxGeometry args={[2.0, 0.16, 1.8]} />
          <meshStandardMaterial color="#334155" metalness={0.65} />
        </mesh>
        <mesh position={[-0.35, 0.3, 0]} castShadow>
          <boxGeometry args={[0.55, 0.44, 0.5]} />
          <meshStandardMaterial color="#0f766e" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh position={[-0.2, 0.56, 0.15]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial ref={motorUpLedRef} color="#1e293b" />
        </mesh>
        <mesh position={[-0.4, 0.56, 0.15]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial ref={motorDownLedRef} color="#1e293b" />
        </mesh>
        <mesh ref={pulleyRef} position={[0.25, 0.36, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.12, 20]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>

      {/* Contrepoids arrière */}
      <mesh ref={counterweightRef} position={[0, 3.6, -0.62]} castShadow>
        <boxGeometry args={[0.9, 0.8, 0.18]} />
        <meshStandardMaterial color="#475569" metalness={0.7} />
      </mesh>

      {/* Cabine d'ascenseur */}
      <group ref={cabinRef} position={[0, CABIN_BASE_Y, 0]}>
        {/* Plancher et toit */}
        <mesh position={[0, 0.04, 0]} castShadow>
          <boxGeometry args={[1.4, 0.08, 1.15]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} />
        </mesh>
        <mesh position={[0, 1.46, 0]} castShadow>
          <boxGeometry args={[1.4, 0.08, 1.15]} />
          <meshStandardMaterial color="#334155" metalness={0.5} />
        </mesh>
        {/* Parois gauche, droite, fond */}
        <mesh position={[-0.66, 0.75, 0]} castShadow>
          <boxGeometry args={[0.08, 1.38, 1.15]} />
          <meshStandardMaterial color="#0f766e" roughness={0.5} />
        </mesh>
        <mesh position={[0.66, 0.75, 0]} castShadow>
          <boxGeometry args={[0.08, 1.38, 1.15]} />
          <meshStandardMaterial color="#0f766e" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.75, -0.54]} castShadow>
          <boxGeometry args={[1.32, 1.38, 0.08]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        {/* Plafonnier intérieur chaud */}
        <mesh position={[0, 1.4, 0]}>
          <boxGeometry args={[0.7, 0.03, 0.5]} />
          <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={1.4} />
        </mesh>
        {/* Portes coulissantes doubles */}
        <mesh ref={doorLeftRef} position={[-0.32, 0.75, 0.55]}>
          <boxGeometry args={[0.62, 1.34, 0.05]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} transparent opacity={0.75} />
        </mesh>
        <mesh ref={doorRightRef} position={[0.32, 0.75, 0.55]}>
          <boxGeometry args={[0.62, 1.34, 0.05]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} transparent opacity={0.75} />
        </mesh>
      </group>
    </group>
  );
}
