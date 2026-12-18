"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useSimulatorStore } from "@/store/simulatorStore";

const GATE_WIDTH = 4.2;
const COLOR_OFF = new THREE.Color("#1e293b");
const COLOR_GREEN = new THREE.Color("#22c55e");
const COLOR_RED = new THREE.Color("#ef4444");
const COLOR_AMBER = new THREE.Color("#f59e0b");

function setPointer(on: boolean) {
  if (typeof document !== "undefined") document.body.style.cursor = on ? "pointer" : "auto";
}

export function GateScene3D({ showLabels }: { showLabels: boolean }) {
  const leafRef = useRef<THREE.Group>(null);
  const pinionRef = useRef<THREE.Mesh>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const openFcLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const closedFcLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const obstacleCrateRef = useRef<THREE.Mesh>(null);
  const beamFullRef = useRef<THREE.Mesh>(null);
  const beamBlockedRef = useRef<THREE.Mesh>(null);

  useEffect(() => () => setPointer(false), []);

  useFrame(({ clock }, delta) => {
    const state = useSimulatorStore.getState().simulator.plant?.getState();
    if (!state || state.kind !== "gate") return;

    if (leafRef.current) {
      leafRef.current.position.x = state.position * GATE_WIDTH;
    }

    if (pinionRef.current) {
      if (state.opening) pinionRef.current.rotation.z -= 7 * delta;
      else if (state.closing) pinionRef.current.rotation.z += 7 * delta;
    }

    if (beaconMatRef.current) {
      const blink = state.warningLight && Math.sin(clock.elapsedTime * 9) > 0;
      beaconMatRef.current.color.copy(blink ? COLOR_AMBER : COLOR_OFF);
      beaconMatRef.current.emissive.copy(blink ? COLOR_AMBER : COLOR_OFF);
      beaconMatRef.current.emissiveIntensity = blink ? 2.6 : 0;
    }

    const setLed = (mat: THREE.MeshStandardMaterial | null, on: boolean, c: THREE.Color) => {
      if (!mat) return;
      mat.color.copy(on ? c : COLOR_OFF);
      mat.emissive.copy(on ? c : COLOR_OFF);
      mat.emissiveIntensity = on ? 1.9 : 0;
    };

    setLed(openFcLedRef.current, state.openedLimit, COLOR_GREEN);
    setLed(closedFcLedRef.current, state.closedLimit, COLOR_RED);

    if (obstacleCrateRef.current) {
      obstacleCrateRef.current.visible = state.obstacle;
    }
    if (beamFullRef.current) {
      beamFullRef.current.visible = !state.obstacle;
    }
    if (beamBlockedRef.current) {
      beamBlockedRef.current.visible = state.obstacle;
    }
  });

  const toggleObstacle = () => {
    const store = useSimulatorStore.getState();
    const cur = store.simulator.getDeviceInput("b3") === true;
    store.setDeviceInput("b3", !cur);
  };

  return (
    <group>
      {/* Chaussée / dalle d'entrée */}
      <mesh position={[1.5, 0.01, 0]} receiveShadow>
        <boxGeometry args={[10.5, 0.02, 4.2]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>
      {/* Rail guide au sol */}
      <mesh position={[2.1, 0.035, 0]} receiveShadow>
        <boxGeometry args={[8.8, 0.05, 0.14]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* Pilier gauche (butée fermé, I0.3) */}
      <group position={[-2.3, 1.15, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.42, 2.3, 0.42]} />
          <meshStandardMaterial color="#475569" roughness={0.7} />
        </mesh>
        <mesh position={[0.23, -0.3, 0]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial ref={closedFcLedRef} color="#1e293b" />
        </mesh>
        {showLabels && (
          <Html position={[0, 1.4, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-red-300">
              FC Fermé I0.3
            </div>
          </Html>
        )}
      </group>

      {/* Pilier droit (motorisation + gyrophare Q0.2 + FC ouvert I0.2) */}
      <group position={[2.3, 1.15, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.42, 2.3, 0.42]} />
          <meshStandardMaterial color="#475569" roughness={0.7} />
        </mesh>
        {/* Gyrophare orange au sommet */}
        <mesh position={[0, 1.28, 0]}>
          <cylinderGeometry args={[0.09, 0.1, 0.22, 16]} />
          <meshStandardMaterial ref={beaconMatRef} color="#1e293b" />
        </mesh>
        {/* LED FC ouvert */}
        <mesh position={[-0.23, -0.3, 0]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial ref={openFcLedRef} color="#1e293b" />
        </mesh>
        {showLabels && (
          <Html position={[0, 1.62, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-emerald-300">
              FC Ouvert I0.2 · Gyro Q0.2
            </div>
          </Html>
        )}
      </group>

      {/* Bloc moteur et pignon d'entraînement */}
      <group position={[2.55, 0.28, 0.34]}>
        <mesh castShadow>
          <boxGeometry args={[0.46, 0.54, 0.36]} />
          <meshStandardMaterial color="#0f766e" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh ref={pinionRef} position={[-0.18, 0.05, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.08, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>

      {/* Clôture latérale droite de dégagement */}
      <mesh position={[4.5, 0.9, -0.28]} castShadow>
        <boxGeometry args={[4.2, 1.8, 0.08]} />
        <meshStandardMaterial color="#334155" roughness={0.6} transparent opacity={0.4} />
      </mesh>

      {/* Vantail coulissant du portail */}
      <group ref={leafRef} position={[0, 0.06, 0]}>
        {/* Traverse basse + crémaillère */}
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[GATE_WIDTH, 0.16, 0.12]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
        </mesh>
        {/* Traverse haute */}
        <mesh position={[0, 1.72, 0]} castShadow>
          <boxGeometry args={[GATE_WIDTH, 0.12, 0.1]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.4} />
        </mesh>
        {/* Barreaux verticaux */}
        {Array.from({ length: 13 }, (_, i) => {
          const bx = -GATE_WIDTH / 2 + 0.15 + (i / 12) * (GATE_WIDTH - 0.3);
          return (
            <mesh key={i} position={[bx, 0.93, 0]} castShadow>
              <boxGeometry args={[0.06, 1.48, 0.06]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.35} />
            </mesh>
          );
        })}
      </group>

      {/* Potelets et cellule infrarouge de sécurité (I0.4) */}
      {[-2.05, 2.05].map((x, i) => (
        <mesh key={i} position={[x, 0.4, 0.65]} castShadow>
          <boxGeometry args={[0.1, 0.8, 0.1]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} />
        </mesh>
      ))}
      <mesh ref={beamFullRef} position={[0, 0.55, 0.65]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.015, 0.015, 4.0, 8]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.5} />
      </mesh>
      <mesh ref={beamBlockedRef} position={[-1.05, 0.55, 0.65]} rotation={[0, 0, Math.PI / 2]} visible={false}>
        <cylinderGeometry args={[0.018, 0.018, 1.9, 8]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.0} />
      </mesh>

      {/* Zone cliquable d'obstacle dans le faisceau (pilote B3) */}
      <group
        position={[0, 0.03, 0.65]}
        onClick={(e) => {
          e.stopPropagation();
          toggleObstacle();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setPointer(true);
        }}
        onPointerOut={() => setPointer(false)}
      >
        <mesh receiveShadow>
          <boxGeometry args={[1.1, 0.03, 0.7]} />
          <meshStandardMaterial color="#f59e0b" transparent opacity={0.35} />
        </mesh>
        <mesh ref={obstacleCrateRef} position={[0, 0.42, 0]} castShadow visible={false}>
          <boxGeometry args={[0.72, 0.82, 0.56]} />
          <meshStandardMaterial color="#d97706" roughness={0.6} />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.95, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] whitespace-nowrap text-amber-300 ring-1 ring-amber-500/40">
              Cellule B3 (I0.4) · clic = obstacle
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
