"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useSimulatorStore } from "@/store/simulatorStore";
import { createConveyorBeltTexture } from "../textures";

const BELT_LEN = 6.2;
const BELT_WIDTH = 0.9;
const BELT_Y = 0.92;
const ITEM_POOL_SIZE = 24;

const COLOR_SENSOR_IDLE = new THREE.Color("#1e293b");
const COLOR_SENSOR_ENTRY = new THREE.Color("#38bdf8");
const COLOR_SENSOR_METAL = new THREE.Color("#f59e0b");
const COLOR_SENSOR_END = new THREE.Color("#22c55e");

function setPointer(on: boolean) {
  if (typeof document !== "undefined") document.body.style.cursor = on ? "pointer" : "auto";
}

export function ConveyorScene3D({ showLabels }: { showLabels: boolean }) {
  const beltTexture = useMemo(() => createConveyorBeltTexture(), []);
  useEffect(() => () => beltTexture.dispose(), [beltTexture]);
  useEffect(() => () => setPointer(false), []);

  const rollerRefs = useRef<(THREE.Mesh | null)[]>([]);
  const beltMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const diverterArmRef = useRef<THREE.Group>(null);
  const entryLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const metalLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const endLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const motorLedRef = useRef<THREE.MeshStandardMaterial>(null);

  const itemGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const crateRefs = useRef<(THREE.Mesh | null)[]>([]);
  const metalRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((_, delta) => {
    const state = useSimulatorStore.getState().simulator.plant?.getState();
    if (!state || state.kind !== "conveyor") return;

    // Texture et rouleaux du tapis
    const beltMap = beltMatRef.current?.map;
    if (beltMap) {
      beltMap.offset.x = -state.beltOffset * 5;
    }
    if (state.running) {
      for (const roller of rollerRefs.current) {
        if (roller) roller.rotation.z -= 4.2 * delta;
      }
    }

    if (motorLedRef.current) {
      motorLedRef.current.color.copy(state.running ? COLOR_SENSOR_END : COLOR_SENSOR_IDLE);
      motorLedRef.current.emissive.copy(state.running ? COLOR_SENSOR_END : COLOR_SENSOR_IDLE);
      motorLedRef.current.emissiveIntensity = state.running ? 1.8 : 0;
    }

    // Capteurs LED
    const setLed = (mat: THREE.MeshStandardMaterial | null, active: boolean, onColor: THREE.Color) => {
      if (!mat) return;
      mat.color.copy(active ? onColor : COLOR_SENSOR_IDLE);
      mat.emissive.copy(active ? onColor : COLOR_SENSOR_IDLE);
      mat.emissiveIntensity = active ? 2.0 : 0;
    };
    setLed(entryLedRef.current, state.entrySensor, COLOR_SENSOR_ENTRY);
    setLed(metalLedRef.current, state.metalSensor, COLOR_SENSOR_METAL);
    setLed(endLedRef.current, state.endSensor, COLOR_SENSOR_END);

    // Vérin pousseur de tri (zone x = +1.426)
    if (diverterArmRef.current) {
      diverterArmRef.current.position.z = -0.62 + state.diverterPosition * 0.92;
    }

    // Pool de pièces
    for (let i = 0; i < ITEM_POOL_SIZE; i++) {
      const grp = itemGroupRefs.current[i];
      const crate = crateRefs.current[i];
      const metal = metalRefs.current[i];
      if (!grp || !crate || !metal) continue;

      const item = state.items[i];
      if (!item) {
        grp.visible = false;
        continue;
      }

      grp.visible = true;
      crate.visible = !item.metallic;
      metal.visible = item.metallic;

      if (item.state === "belt") {
        grp.position.set((item.progress - 0.5) * BELT_LEN, BELT_Y + 0.16, 0);
      } else if (item.state === "diverted") {
        const divX = (0.74 - 0.5) * BELT_LEN;
        const dp = item.divertProgress;
        const z = dp * 1.48;
        const dropStart = 0.55;
        const y =
          dp > dropStart
            ? THREE.MathUtils.lerp(BELT_Y + 0.16, 0.24 + (item.id % 3) * 0.22, (dp - dropStart) / (1 - dropStart))
            : BELT_Y + 0.16;
        grp.position.set(divX + ((item.id % 3) - 1) * 0.16, y, z);
      } else {
        // Bac standard en bout de tapis
        grp.position.set(
          3.55 + (item.id % 2) * 0.34,
          0.24 + (Math.floor(item.id / 2) % 3) * 0.22,
          ((item.id % 3) - 1) * 0.24,
        );
      }
    }
  });

  const entryX = (0.28 - 0.5) * BELT_LEN;
  const metalX = (0.52 - 0.5) * BELT_LEN;
  const endX = (0.73 - 0.5) * BELT_LEN;
  const diverterX = (0.74 - 0.5) * BELT_LEN;

  return (
    <group>
      {/* Châssis du convoyeur */}
      <mesh position={[0, BELT_Y - 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[BELT_LEN, 0.12, BELT_WIDTH + 0.16]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.6} />
      </mesh>
      {/* Rails latéraux */}
      {[-BELT_WIDTH / 2 - 0.05, BELT_WIDTH / 2 + 0.05].map((z, i) => (
        <mesh key={i} position={[0, BELT_Y + 0.05, z]} castShadow>
          <boxGeometry args={[BELT_LEN, 0.14, 0.06]} />
          <meshStandardMaterial color="#475569" roughness={0.45} metalness={0.7} />
        </mesh>
      ))}
      {/* Bande transporteuse */}
      <mesh position={[0, BELT_Y + 0.02, 0]} receiveShadow>
        <boxGeometry args={[BELT_LEN, 0.04, BELT_WIDTH]} />
        <meshStandardMaterial ref={beltMatRef} map={beltTexture} roughness={0.85} />
      </mesh>

      {/* Pieds de support */}
      {[-2.5, 0, 2.5].map((x) =>
        [-0.42, 0.42].map((z, j) => (
          <mesh key={`${x}-${j}`} position={[x, BELT_Y / 2 - 0.05, z]} castShadow>
            <boxGeometry args={[0.09, BELT_Y - 0.1, 0.09]} />
            <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.7} />
          </mesh>
        )),
      )}

      {/* Rouleaux d'extrémité et moteur */}
      {[-BELT_LEN / 2, BELT_LEN / 2].map((x, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            rollerRefs.current[idx] = el;
          }}
          position={[x, BELT_Y - 0.03, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.1, 0.1, BELT_WIDTH + 0.1, 16]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.85} />
        </mesh>
      ))}
      {/* Motoréducteur d'entraînement */}
      <group position={[-BELT_LEN / 2 + 0.1, BELT_Y - 0.12, 0.72]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.36, 16]} />
          <meshStandardMaterial color="#0f766e" roughness={0.45} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.18, 0]}>
          <sphereGeometry args={[0.035, 10, 10]} />
          <meshStandardMaterial ref={motorLedRef} color="#1e293b" />
        </mesh>
      </group>

      {/* Trémie cliquable à l'entrée (injecte une pièce au clic) */}
      <group
        position={[-BELT_LEN / 2 + 0.2, BELT_Y + 0.55, 0]}
        onClick={(e) => {
          e.stopPropagation();
          useSimulatorStore.getState().triggerPlantAction(e.shiftKey ? "spawnMetal" : "spawnStandard");
        }}
        onContextMenu={(e) => {
          e.stopPropagation();
          e.nativeEvent.preventDefault();
          useSimulatorStore.getState().triggerPlantAction("spawnMetal");
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setPointer(true);
        }}
        onPointerOut={() => setPointer(false)}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.42, 0.22, 0.48, 4]} />
          <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.6} />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.42, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] whitespace-nowrap text-amber-200 ring-1 ring-amber-500/40">
              Trémie (clic: +Std / Shift+clic: +Métal)
            </div>
          </Html>
        )}
      </group>

      {/* Capteur optique entrée (I0.2) */}
      <group position={[entryX, BELT_Y + 0.28, -BELT_WIDTH / 2 - 0.1]}>
        <mesh castShadow>
          <boxGeometry args={[0.14, 0.36, 0.12]} />
          <meshStandardMaterial color="#0284c7" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.12, 0.065]}>
          <sphereGeometry args={[0.032, 10, 10]} />
          <meshStandardMaterial ref={entryLedRef} color="#1e293b" />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.35, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-sky-300">
              Entrée I0.2
            </div>
          </Html>
        )}
      </group>

      {/* Capteur inductif métal (I0.3) */}
      <group position={[metalX, BELT_Y + 0.38, 0]}>
        <mesh position={[0, 0.08, -BELT_WIDTH / 2 - 0.05]} castShadow>
          <boxGeometry args={[0.12, 0.56, 0.1]} />
          <meshStandardMaterial color="#475569" metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.28, -0.22]} castShadow>
          <boxGeometry args={[0.1, 0.08, 0.52]} />
          <meshStandardMaterial color="#475569" metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.22, 16]} />
          <meshStandardMaterial color="#d97706" roughness={0.35} metalness={0.7} />
        </mesh>
        <mesh position={[0, 0.26, 0]}>
          <sphereGeometry args={[0.035, 10, 10]} />
          <meshStandardMaterial ref={metalLedRef} color="#1e293b" />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.45, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-amber-300">
              Inductif I0.3
            </div>
          </Html>
        )}
      </group>

      {/* Capteur zone de tri (I0.4) */}
      <group position={[endX, BELT_Y + 0.28, BELT_WIDTH / 2 + 0.1]}>
        <mesh castShadow>
          <boxGeometry args={[0.14, 0.36, 0.12]} />
          <meshStandardMaterial color="#0f766e" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.12, -0.065]}>
          <sphereGeometry args={[0.032, 10, 10]} />
          <meshStandardMaterial ref={endLedRef} color="#1e293b" />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.35, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-emerald-300">
              Tri I0.4
            </div>
          </Html>
        )}
      </group>

      {/* Vérin pneumatique d'aiguillage (Q0.1) */}
      <group position={[diverterX, BELT_Y + 0.16, -BELT_WIDTH / 2 - 0.55]}>
        {/* Corps fixe */}
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.22, 0.72]} />
          <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.75} />
        </mesh>
        {/* Support */}
        <mesh position={[0, -0.52, 0]} castShadow>
          <boxGeometry args={[0.18, 0.9, 0.18]} />
          <meshStandardMaterial color="#1e293b" metalness={0.6} />
        </mesh>
      </group>
      {/* Tige + palette mobile */}
      <group ref={diverterArmRef} position={[diverterX, BELT_Y + 0.16, -0.62]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.25]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.65, 12]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.2} metalness={0.9} />
        </mesh>
        <mesh position={[0, 0, 0.12]} castShadow>
          <boxGeometry args={[0.38, 0.22, 0.08]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.35} metalness={0.3} />
        </mesh>
      </group>

      {/* Bac pièces métalliques (latéral) */}
      <group position={[diverterX, 0.26, 1.48]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[1.15, 0.52, 1.0]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.27, 0]}>
          <boxGeometry args={[1.05, 0.02, 0.9]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.45, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 text-[10px] whitespace-nowrap text-slate-200">
              Bac Métal
            </div>
          </Html>
        )}
      </group>

      {/* Bac pièces standard (bout de ligne) */}
      <group position={[3.72, 0.26, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[1.05, 0.52, 1.15]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.27, 0]}>
          <boxGeometry args={[0.95, 0.02, 1.05]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.45, 0]} center distanceFactor={9}>
            <div className="pointer-events-none rounded bg-slate-900/85 px-1.5 py-0.5 text-[10px] whitespace-nowrap text-slate-200">
              Bac Standard
            </div>
          </Html>
        )}
      </group>

      {/* Pool de pièces mobiles */}
      {Array.from({ length: ITEM_POOL_SIZE }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            itemGroupRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              crateRefs.current[i] = el;
            }}
            castShadow
          >
            <boxGeometry args={[0.32, 0.24, 0.32]} />
            <meshStandardMaterial color="#d97706" roughness={0.65} metalness={0.05} />
          </mesh>
          <mesh
            ref={(el) => {
              metalRefs.current[i] = el;
            }}
            castShadow
          >
            <cylinderGeometry args={[0.16, 0.16, 0.24, 18]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.2} metalness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
