"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, type ComponentRef, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Scene3dConfig } from "@/lib/simulation/plant/types";
import { useSimulatorStore } from "@/store/simulatorStore";
import { FieldDevices3D } from "./FieldDevices3D";
import { PlcRack3D } from "./PlcRack3D";
import { Scene3DHud, type CameraPreset } from "./Scene3DHud";
import { Wiring3D } from "./Wiring3D";
import { ConveyorScene3D } from "./scenes/ConveyorScene3D";
import { ElevatorScene3D } from "./scenes/ElevatorScene3D";
import { GateScene3D } from "./scenes/GateScene3D";
import { IntersectionScene3D } from "./scenes/IntersectionScene3D";
import { TankScene3D } from "./scenes/TankScene3D";

interface CameraPose {
  pos: [number, number, number];
  target: [number, number, number];
}

function getCameraPose(preset: CameraPreset, scene?: Scene3dConfig): CameraPose {
  if (!scene) {
    switch (preset) {
      case "rack":
        return { pos: [0, 1.9, 1.8], target: [0, 1.6, -1.3] };
      case "desk":
        return { pos: [0, 2.3, 3.8], target: [0, 0.95, 1.3] };
      default:
        return { pos: [0, 3.6, 5.8], target: [0, 1.1, 0] };
    }
  }

  if (preset === "rack") {
    return { pos: [-3.3, 2.25, 0.2], target: [-5.2, 1.65, -3.0] };
  }
  if (preset === "desk") {
    return { pos: [-2.4, 2.35, 5.2], target: [-4.6, 1.0, 2.8] };
  }
  if (preset === "plant") {
    switch (scene.kind) {
      case "intersection":
        return { pos: [5.5, 6.2, 8.8], target: [0, 0.6, 0] };
      case "elevator":
        return { pos: [4.2, 4.2, 6.8], target: [0, 2.5, 0.4] };
      case "tank":
        return { pos: [3.2, 3.0, 5.8], target: [0, 1.8, 0] };
      default:
        return { pos: [3.2, 3.5, 6.4], target: [0, 1.0, 0] };
    }
  }

  // Vue globale avec partie opérative
  switch (scene.kind) {
    case "intersection":
      return { pos: [-2.4, 10.8, 15.0], target: [-1.4, 0.8, 0] };
    case "elevator":
      return { pos: [-2.4, 6.2, 13.6], target: [-1.9, 2.4, 0.2] };
    default:
      return { pos: [-2.6, 7.0, 12.2], target: [-1.7, 1.1, 0.1] };
  }
}

function CameraRig({
  preset,
  moveSeq,
  scene,
}: {
  preset: CameraPreset;
  moveSeq: number;
  scene?: Scene3dConfig;
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();
  const animatingRef = useRef(true);
  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const pose = getCameraPose(preset, scene);
    goalPos.set(...pose.pos);
    goalTarget.set(...pose.target);
    animatingRef.current = true;
  }, [preset, moveSeq, scene, goalPos, goalTarget]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls || !animatingRef.current) return;

    const factor = Math.min(1, delta * 5.5);
    camera.position.lerp(goalPos, factor);
    controls.target.lerp(goalTarget, factor);
    controls.update();

    if (camera.position.distanceTo(goalPos) < 0.04 && controls.target.distanceTo(goalTarget) < 0.04) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.03}
      minDistance={2.2}
      maxDistance={28}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

class WebGLErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-950 p-6 text-center text-sm text-slate-300">
          <p className="font-semibold text-amber-300">Impossible d&apos;initialiser le contexte WebGL 3D.</p>
          <p className="max-w-md text-xs text-slate-400">
            Vérifiez que l&apos;accélération matérielle est activée dans votre navigateur ou utilisez la vue 2D Câblage.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function PlantSceneSelector({ scene, showLabels }: { scene?: Scene3dConfig; showLabels: boolean }) {
  if (!scene) return null;
  switch (scene.kind) {
    case "conveyor":
      return <ConveyorScene3D showLabels={showLabels} />;
    case "tank":
      return <TankScene3D showLabels={showLabels} />;
    case "gate":
      return <GateScene3D showLabels={showLabels} />;
    case "intersection":
      return <IntersectionScene3D showLabels={showLabels} />;
    case "elevator":
      return <ElevatorScene3D showLabels={showLabels} />;
  }
}

export default function Scene3DView() {
  const project = useSimulatorStore((s) => s.project);
  const [preset, setPreset] = useState<CameraPreset>("overview");
  const [moveSeq, setMoveSeq] = useState(0);
  const [showLabels, setShowLabels] = useState(true);
  const [wiresOverride, setWiresOverride] = useState<boolean | null>(null);

  const hasPlant = Boolean(project.scene3d);
  const showWires = wiresOverride ?? !hasPlant;

  const rackPos: [number, number, number] = hasPlant ? [-5.2, 0, -3.0] : [0, 0, -1.3];
  const rackRot: [number, number, number] = hasPlant ? [0, 0.42, 0] : [0, 0, 0];
  const deskPos: [number, number, number] = hasPlant ? [-4.6, 0, 2.8] : [0, 0, 1.3];
  const deskRot: [number, number, number] = hasPlant ? [0, 0.46, 0] : [0, 0, 0];

  const handleSelectPreset = (next: CameraPreset) => {
    setPreset(next);
    setMoveSeq((n) => n + 1);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      <WebGLErrorBoundary>
        <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 45, near: 0.1, far: 150, position: [-2.6, 7.0, 12.2] }}>
          <color attach="background" args={["#060d1b"]} />
          <fog attach="fog" args={["#060d1b", 26, 62]} />

          {/* Éclairage 3 points local sans fetch externe */}
          <ambientLight intensity={0.85} />
          <hemisphereLight args={["#e0f2fe", "#1e293b", 0.75]} />
          <directionalLight
            position={[9, 15, 11]}
            intensity={1.85}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-13}
            shadow-camera-right={13}
            shadow-camera-top={13}
            shadow-camera-bottom={-13}
          />
          <directionalLight position={[-9, 7, -9]} intensity={0.7} color="#93c5fd" />

          {/* Sol atelier */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
            <planeGeometry args={[50, 50]} />
            <meshStandardMaterial color="#0f172a" roughness={0.88} metalness={0.12} />
          </mesh>
          <gridHelper args={[32, 32, "#334155", "#1e293b"]} position={[0, 0.003, 0]} />

          <CameraRig preset={preset} moveSeq={moveSeq} scene={project.scene3d} />

          {/* Rack S7-1200 */}
          <PlcRack3D modules={project.modules} position={rackPos} rotation={rackRot} showLabels={showLabels} />

          {/* Pupitre opérateur */}
          <FieldDevices3D
            devices={project.devices}
            wires={project.wires}
            position={deskPos}
            rotation={deskRot}
            showLabels={showLabels}
          />

          {/* Câbles 3D */}
          <Wiring3D
            modules={project.modules}
            devices={project.devices}
            wires={project.wires}
            rackPos={rackPos}
            rackRot={rackRot}
            deskPos={deskPos}
            deskRot={deskRot}
            visible={showWires}
          />

          {/* Partie opérative 3D */}
          <PlantSceneSelector scene={project.scene3d} showLabels={showLabels} />
        </Canvas>
      </WebGLErrorBoundary>

      <Scene3DHud
        preset={preset}
        onSelectPreset={handleSelectPreset}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((v) => !v)}
        showWires={showWires}
        onToggleWires={() => setWiresOverride((v) => !(v ?? !hasPlant))}
      />
    </div>
  );
}
