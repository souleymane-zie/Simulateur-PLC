"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { useSimulatorStore } from "@/store/simulatorStore";

const TANK_HEIGHT = 2.4;
const TANK_BOTTOM_Y = 0.65;
const TANK_RADIUS = 1.05;

const COLOR_OFF = new THREE.Color("#1e293b");
const COLOR_GREEN = new THREE.Color("#22c55e");
const COLOR_RED = new THREE.Color("#ef4444");
const COLOR_AMBER = new THREE.Color("#f59e0b");

export function TankScene3D({ showLabels }: { showLabels: boolean }) {
  const liquidRef = useRef<THREE.Mesh>(null);
  const fillStreamRef = useRef<THREE.Mesh>(null);
  const drainStreamRef = useRef<THREE.Mesh>(null);
  const pumpRotorRef = useRef<THREE.Mesh>(null);
  const pumpLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const drainLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const highLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const lowLedRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((_, delta) => {
    const state = useSimulatorStore.getState().simulator.plant?.getState();
    if (!state || state.kind !== "tank") return;

    const lvl = Math.max(0.015, state.level);
    if (liquidRef.current) {
      liquidRef.current.scale.y = lvl;
      liquidRef.current.position.y = TANK_BOTTOM_Y + (lvl * TANK_HEIGHT) / 2;
    }

    if (fillStreamRef.current) {
      fillStreamRef.current.visible = state.filling;
    }
    if (drainStreamRef.current) {
      drainStreamRef.current.visible = state.draining || state.continuousDrain;
    }
    if (pumpRotorRef.current && state.filling) {
      pumpRotorRef.current.rotation.z -= 10 * delta;
    }

    const setLed = (mat: THREE.MeshStandardMaterial | null, on: boolean, c: THREE.Color) => {
      if (!mat) return;
      mat.color.copy(on ? c : COLOR_OFF);
      mat.emissive.copy(on ? c : COLOR_OFF);
      mat.emissiveIntensity = on ? 1.9 : 0;
    };

    setLed(pumpLedRef.current, state.filling, COLOR_GREEN);
    setLed(drainLedRef.current, state.draining || state.continuousDrain, COLOR_AMBER);
    setLed(highLedRef.current, state.highSwitch, COLOR_RED);
    setLed(lowLedRef.current, state.lowSwitch, COLOR_AMBER);
  });

  const highY = TANK_BOTTOM_Y + 0.85 * TANK_HEIGHT;
  const lowY = TANK_BOTTOM_Y + 0.15 * TANK_HEIGHT;

  return (
    <group>
      {/* Pieds de support de la cuve */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.88, TANK_BOTTOM_Y / 2, Math.sin(a) * 0.88]} castShadow>
            <cylinderGeometry args={[0.06, 0.07, TANK_BOTTOM_Y, 12]} />
            <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.75} />
          </mesh>
        );
      })}

      {/* Fond et couvercle acier */}
      <mesh position={[0, TANK_BOTTOM_Y - 0.05, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[TANK_RADIUS + 0.05, TANK_RADIUS + 0.05, 0.1, 32]} />
        <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.8} />
      </mesh>
      <mesh position={[0, TANK_BOTTOM_Y + TANK_HEIGHT + 0.05, 0]} castShadow>
        <cylinderGeometry args={[TANK_RADIUS + 0.05, TANK_RADIUS + 0.05, 0.1, 32]} />
        <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.8} />
      </mesh>

      {/* Liquide animé */}
      <mesh ref={liquidRef} position={[0, TANK_BOTTOM_Y + 0.12, 0]}>
        <cylinderGeometry args={[TANK_RADIUS - 0.08, TANK_RADIUS - 0.08, TANK_HEIGHT, 28]} />
        <meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.35} transparent opacity={0.82} roughness={0.15} />
      </mesh>

      {/* Paroi vitrée transparente */}
      <mesh position={[0, TANK_BOTTOM_Y + TANK_HEIGHT / 2, 0]}>
        <cylinderGeometry args={[TANK_RADIUS, TANK_RADIUS, TANK_HEIGHT, 32, 1, true]} />
        <meshStandardMaterial color="#94a3b8" transparent opacity={0.22} roughness={0.1} metalness={0.2} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* Graduations de niveau */}
      {[0.25, 0.5, 0.75, 0.85].map((pct) => (
        <mesh key={pct} position={[0, TANK_BOTTOM_Y + pct * TANK_HEIGHT, TANK_RADIUS + 0.01]}>
          <boxGeometry args={[0.28, 0.018, 0.01]} />
          <meshStandardMaterial color={pct === 0.85 ? "#ef4444" : "#cbd5e1"} />
        </mesh>
      ))}

      {/* Sonde analogique ultrasonique sur le couvercle (IW64) */}
      <group position={[0, TANK_BOTTOM_Y + TANK_HEIGHT + 0.18, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.12, 0.1, 0.22, 16]} />
          <meshStandardMaterial color="#0f766e" roughness={0.4} metalness={0.5} />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.25, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-amber-300">
              Sonde niveau IW64
            </div>
          </Html>
        )}
      </group>

      {/* Capteur niveau haut (I0.2) */}
      <group position={[TANK_RADIUS + 0.08, highY, 0]}>
        <mesh>
          <boxGeometry args={[0.18, 0.12, 0.14]} />
          <meshStandardMaterial color="#334155" metalness={0.6} />
        </mesh>
        <mesh position={[0.09, 0, 0]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial ref={highLedRef} color="#1e293b" />
        </mesh>
        {showLabels && (
          <Html position={[0.35, 0, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-red-300">
              Haut I0.2
            </div>
          </Html>
        )}
      </group>

      {/* Capteur niveau bas (I0.3) */}
      <group position={[TANK_RADIUS + 0.08, lowY, 0]}>
        <mesh>
          <boxGeometry args={[0.18, 0.12, 0.14]} />
          <meshStandardMaterial color="#334155" metalness={0.6} />
        </mesh>
        <mesh position={[0.09, 0, 0]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial ref={lowLedRef} color="#1e293b" />
        </mesh>
        {showLabels && (
          <Html position={[0.35, 0, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-amber-300">
              Bas I0.3
            </div>
          </Html>
        )}
      </group>

      {/* Pompe et tuyauterie d'alimentation (Q0.0) */}
      <group position={[-1.95, 0.35, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.55, 0.36, 0.42]} />
          <meshStandardMaterial color="#0f766e" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh ref={pumpRotorRef} position={[0, 0, 0.24]}>
          <boxGeometry args={[0.24, 0.06, 0.04]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshStandardMaterial ref={pumpLedRef} color="#1e293b" />
        </mesh>
        {/* Colonne montante */}
        <mesh position={[0, 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 2.9, 14]} />
          <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.35} />
        </mesh>
        {/* Coude horizontal vers le sommet de cuve */}
        <mesh position={[0.7, 2.92, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 1.45, 14]} />
          <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.35} />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.52, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-emerald-300">
              Pompe Q0.0
            </div>
          </Html>
        )}
      </group>

      {/* Jet de remplissage interne */}
      <mesh ref={fillStreamRef} position={[-0.55, TANK_BOTTOM_Y + TANK_HEIGHT / 2 + 0.1, 0]} visible={false}>
        <cylinderGeometry args={[0.055, 0.07, TANK_HEIGHT - 0.15, 12]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.8} transparent opacity={0.75} />
      </mesh>

      {/* Vanne et tuyauterie de vidange (Q0.1) */}
      <group position={[1.45, 0.48, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.065, 0.065, 1.15, 14]} />
          <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0.1, 0.12, 0]} castShadow>
          <boxGeometry args={[0.24, 0.24, 0.22]} />
          <meshStandardMaterial color="#334155" metalness={0.6} />
        </mesh>
        <mesh position={[0.1, 0.28, 0]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial ref={drainLedRef} color="#1e293b" />
        </mesh>
        {/* Jet de vidange */}
        <mesh ref={drainStreamRef} position={[0.55, -0.22, 0]} visible={false}>
          <cylinderGeometry args={[0.045, 0.055, 0.42, 10]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.7} transparent opacity={0.8} />
        </mesh>
        {/* Bac de récupération */}
        <mesh position={[0.55, -0.38, 0]} receiveShadow>
          <cylinderGeometry args={[0.38, 0.32, 0.22, 20]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} />
        </mesh>
        {showLabels && (
          <Html position={[0.1, 0.48, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-amber-300">
              Vidange Q0.1
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}
