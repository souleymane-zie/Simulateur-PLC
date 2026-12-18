"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { useSimulatorStore } from "@/store/simulatorStore";

const COLOR_OFF = new THREE.Color("#1e293b");
const COLOR_GREEN = new THREE.Color("#22c55e");
const COLOR_ORANGE = new THREE.Color("#f59e0b");
const COLOR_RED = new THREE.Color("#ef4444");
const COLOR_BRAKE_ON = new THREE.Color("#ef4444");
const COLOR_BRAKE_OFF = new THREE.Color("#450a0a");

interface TrafficHeadRefs {
  green: THREE.MeshStandardMaterial | null;
  orange: THREE.MeshStandardMaterial | null;
  red: THREE.MeshStandardMaterial | null;
}

function TrafficPole({
  position,
  rotationY,
  label,
  registerRefs,
  showLabels,
}: {
  position: [number, number, number];
  rotationY: number;
  label: string;
  registerRefs: (refs: TrafficHeadRefs) => void;
  showLabels: boolean;
}) {
  const localRefs = useRef<TrafficHeadRefs>({ green: null, orange: null, red: null });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Mât */}
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.075, 2.7, 12]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Caisson feux */}
      <mesh position={[0, 2.25, 0.1]} castShadow>
        <boxGeometry args={[0.32, 0.86, 0.22]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </mesh>
      {/* Optique Rouge */}
      <mesh position={[0, 2.52, 0.22]}>
        <sphereGeometry args={[0.095, 14, 14]} />
        <meshStandardMaterial
          ref={(el) => {
            localRefs.current.red = el;
            registerRefs(localRefs.current);
          }}
          color="#1e293b"
        />
      </mesh>
      {/* Optique Orange */}
      <mesh position={[0, 2.25, 0.22]}>
        <sphereGeometry args={[0.095, 14, 14]} />
        <meshStandardMaterial
          ref={(el) => {
            localRefs.current.orange = el;
            registerRefs(localRefs.current);
          }}
          color="#1e293b"
        />
      </mesh>
      {/* Optique Vert */}
      <mesh position={[0, 1.98, 0.22]}>
        <sphereGeometry args={[0.095, 14, 14]} />
        <meshStandardMaterial
          ref={(el) => {
            localRefs.current.green = el;
            registerRefs(localRefs.current);
          }}
          color="#1e293b"
        />
      </mesh>
      {showLabels && (
        <Html position={[0, 2.95, 0]} center distanceFactor={11}>
          <div className="pointer-events-none rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-slate-200">
            {label}
          </div>
        </Html>
      )}
    </group>
  );
}

const CAR_SLOT_COUNT = 8;

export function IntersectionScene3D({ showLabels }: { showLabels: boolean }) {
  const nsHeads = useRef<(TrafficHeadRefs | null)[]>([null, null]);
  const ewHeads = useRef<(TrafficHeadRefs | null)[]>([null, null]);
  const carGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const carBodyMats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const carBrakeMats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const carColors = useRef<Map<string, THREE.Color>>(new Map());

  useFrame(() => {
    const state = useSimulatorStore.getState().simulator.plant?.getState();
    if (!state || state.kind !== "intersection") return;

    const updateHead = (
      head: TrafficHeadRefs | null,
      lights: { green: boolean; orange: boolean; red: boolean },
    ) => {
      if (!head) return;
      const setLens = (mat: THREE.MeshStandardMaterial | null, on: boolean, c: THREE.Color) => {
        if (!mat) return;
        mat.color.copy(on ? c : COLOR_OFF);
        mat.emissive.copy(on ? c : COLOR_OFF);
        mat.emissiveIntensity = on ? 2.4 : 0;
      };
      setLens(head.green, lights.green, COLOR_GREEN);
      setLens(head.orange, lights.orange, COLOR_ORANGE);
      setLens(head.red, lights.red, COLOR_RED);
    };

    for (const h of nsHeads.current) updateHead(h, state.ns);
    for (const h of ewHeads.current) updateHead(h, state.ew);

    state.cars.forEach((car, i) => {
      const grp = carGroupRefs.current[i];
      if (!grp) return;

      // Placement selon la voie (conduite à droite)
      if (car.lane === "N") {
        grp.position.set(-0.75, 0, car.pos);
        grp.rotation.y = 0;
      } else if (car.lane === "S") {
        grp.position.set(0.75, 0, -car.pos);
        grp.rotation.y = Math.PI;
      } else if (car.lane === "E") {
        grp.position.set(car.pos, 0, 0.75);
        grp.rotation.y = Math.PI / 2;
      } else {
        grp.position.set(-car.pos, 0, -0.75);
        grp.rotation.y = -Math.PI / 2;
      }

      const bodyMat = carBodyMats.current[i];
      if (bodyMat) {
        let col = carColors.current.get(car.color);
        if (!col) {
          col = new THREE.Color(car.color);
          carColors.current.set(car.color, col);
        }
        bodyMat.color.copy(col);
      }

      const brakeMat = carBrakeMats.current[i];
      if (brakeMat) {
        brakeMat.color.copy(car.braking ? COLOR_BRAKE_ON : COLOR_BRAKE_OFF);
        brakeMat.emissive.copy(car.braking ? COLOR_BRAKE_ON : COLOR_BRAKE_OFF);
        brakeMat.emissiveIntensity = car.braking ? 2.4 : 0.1;
      }
    });
  });

  return (
    <group>
      {/* Chaussée Nord-Sud et Est-Ouest */}
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.02, 24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[24, 0.02, 3.4]} />
        <meshStandardMaterial color="#1e293b" roughness={0.92} />
      </mesh>

      {/* Lignes d'arrêt blanches */}
      <mesh position={[-0.8, 0.025, -2.55]}>
        <boxGeometry args={[1.5, 0.01, 0.14]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh position={[0.8, 0.025, 2.55]}>
        <boxGeometry args={[1.5, 0.01, 0.14]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh position={[-2.55, 0.025, 0.8]}>
        <boxGeometry args={[0.14, 0.01, 1.5]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh position={[2.55, 0.025, -0.8]}>
        <boxGeometry args={[0.14, 0.01, 1.5]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>

      {/* Pointillés centraux */}
      {[-10, -8, -6, -4, 4, 6, 8, 10].map((p) => (
        <group key={p}>
          <mesh position={[0, 0.024, p]}>
            <boxGeometry args={[0.08, 0.01, 0.9]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
          <mesh position={[p, 0.024, 0]}>
            <boxGeometry args={[0.9, 0.01, 0.08]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
        </group>
      ))}

      {/* Îlots / trottoirs aux 4 coins */}
      {(
        [
          [-3.2, -3.2],
          [3.2, -3.2],
          [-3.2, 3.2],
          [3.2, 3.2],
        ] as const
      ).map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 0.06, cz]} receiveShadow>
          <boxGeometry args={[2.8, 0.12, 2.8]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
      ))}

      {/* 4 feux tricolores (2 axe NS, 2 axe EO) */}
      <TrafficPole
        position={[-2.05, 0, -2.05]}
        rotationY={Math.PI}
        label="NS (Q0.0–Q0.2)"
        registerRefs={(r) => {
          nsHeads.current[0] = r;
        }}
        showLabels={showLabels}
      />
      <TrafficPole
        position={[2.05, 0, 2.05]}
        rotationY={0}
        label="NS (Q0.0–Q0.2)"
        registerRefs={(r) => {
          nsHeads.current[1] = r;
        }}
        showLabels={false}
      />
      <TrafficPole
        position={[-2.05, 0, 2.05]}
        rotationY={-Math.PI / 2}
        label="EO (Q0.3–Q0.5)"
        registerRefs={(r) => {
          ewHeads.current[0] = r;
        }}
        showLabels={showLabels}
      />
      <TrafficPole
        position={[2.05, 0, -2.05]}
        rotationY={Math.PI / 2}
        label="EO (Q0.3–Q0.5)"
        registerRefs={(r) => {
          ewHeads.current[1] = r;
        }}
        showLabels={false}
      />

      {/* 8 véhicules animés */}
      {Array.from({ length: CAR_SLOT_COUNT }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            carGroupRefs.current[i] = el;
          }}
        >
          {/* Carrosserie */}
          <mesh position={[0, 0.28, 0]} castShadow>
            <boxGeometry args={[0.74, 0.3, 1.38]} />
            <meshStandardMaterial
              ref={(el) => {
                carBodyMats.current[i] = el;
              }}
              color="#38bdf8"
              roughness={0.35}
              metalness={0.4}
            />
          </mesh>
          {/* Habitacle */}
          <mesh position={[0, 0.52, -0.06]} castShadow>
            <boxGeometry args={[0.62, 0.24, 0.72]} />
            <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.6} />
          </mesh>
          {/* Phares avant (+Z) */}
          {[-0.24, 0.24].map((x, j) => (
            <mesh key={j} position={[x, 0.28, 0.7]}>
              <boxGeometry args={[0.14, 0.08, 0.02]} />
              <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.2} />
            </mesh>
          ))}
          {/* Feux stop arrière (-Z) */}
          <mesh position={[0, 0.3, -0.7]}>
            <boxGeometry args={[0.56, 0.08, 0.02]} />
            <meshStandardMaterial
              ref={(el) => {
                carBrakeMats.current[i] = el;
              }}
              color="#450a0a"
            />
          </mesh>
          {/* 4 roues */}
          {(
            [
              [-0.38, 0.14, 0.42],
              [0.38, 0.14, 0.42],
              [-0.38, 0.14, -0.42],
              [0.38, 0.14, -0.42],
            ] as const
          ).map(([wx, wy, wz], w) => (
            <mesh key={w} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.14, 0.14, 0.09, 12]} />
              <meshStandardMaterial color="#020617" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
