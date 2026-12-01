"use client";

import { CameraControls, Grid } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { Vehicle } from "@/lib/data";
import { usePlanner, type View } from "@/lib/store";
import { Label } from "./label";
import { CargoBox } from "./cargo-box";
import { ContainerShell } from "./container-shell";
import { DragController, justDropped } from "./drag-controller";

const ACCENT = "#f5b544";

type Pose = [number, number, number, number, number, number];

function poses(v: Vehicle): Record<View, Pose> {
  // Framed for the gap between the two side panels, which leave roughly half the width free.
  const L = v.l;
  const H = v.h;
  return {
    iso: [L * 1.05 + 4, L * 0.8 + 5, L * 1.3 + 6, 0, H * 0.25, 0],
    top: [0, L * 2.3 + 6, 0.01, 0, 0, 0],
    side: [0, H * 0.6, L * 2 + 6, 0, H * 0.4, 0],
    doors: [L / 2 + 11, H * 0.9, 2, 0, H * 0.45, 0],
  };
}

// The poses suit a wide viewport; on a narrow one the camera backs off along the same line so the load still fits.
function fit([px, py, pz, tx, ty, tz]: Pose, aspect: number): Pose {
  const k = Math.max(1, 0.9 / aspect) ** 0.9;
  return [tx + (px - tx) * k, ty + (py - ty) * k, tz + (pz - tz) * k, tx, ty, tz];
}

function CameraRig() {
  const ref = useRef<CameraControls>(null);
  const view = usePlanner((s) => s.view);
  const vehicle = usePlanner((s) => s.vehicle);
  const aspect = useThree((s) => s.size.width / s.size.height);

  useEffect(() => {
    ref.current?.setLookAt(...fit(poses(vehicle)[view], aspect), true);
  }, [view, vehicle, aspect]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={3}
      maxDistance={60}
      maxPolarAngle={Math.PI / 2 - 0.04}
      smoothTime={0.7}
    />
  );
}

// Centre of gravity, drawn through the cargo like an x-ray marker.
function CogMarker() {
  const plan = usePlanner((s) => s.plan);
  const loaded = usePlanner((s) => s.step >= s.plan.placed.length && s.plan.placed.length > 0);
  if (!loaded) return null;
  const { x, y, z } = plan.cog;

  return (
    <group position={[x, 0, z]} renderOrder={10}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
        <ringGeometry args={[0.16, 0.22, 48]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={0.9} depthTest={false} />
      </mesh>
      <mesh position-y={y / 2}>
        <cylinderGeometry args={[0.012, 0.012, y, 8]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={0.7} depthTest={false} />
      </mesh>
      <mesh position-y={y}>
        <sphereGeometry args={[0.075, 24, 24]} />
        <meshBasicMaterial color={ACCENT} depthTest={false} />
      </mesh>
      <Label position={[0, y + 0.32, 0]} zIndex={6}>
        <div className="pointer-events-none animate-rise rounded-md border border-accent/40 bg-[#1c1306]/80 px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-accent backdrop-blur">
          CoG
        </div>
      </Label>
    </group>
  );
}

function Cargo() {
  const vehicle = usePlanner((s) => s.vehicle);
  const plan = usePlanner((s) => s.plan);

  return (
    <group position={[-vehicle.l / 2, 0, -vehicle.w / 2]}>
      {plan.placed.map((b, i) => (
        <CargoBox key={`${vehicle.id}-${b.id}`} b={b} index={i} />
      ))}
      <CogMarker />
    </group>
  );
}

export default function LoadScene() {
  const vehicle = usePlanner((s) => s.vehicle);
  const select = usePlanner((s) => s.select);

  useEffect(() => {
    const { sceneMounted, sceneUnmounted } = usePlanner.getState();
    sceneMounted();
    return sceneUnmounted;
  }, []);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [34, 26, 34], fov: 32, near: 0.1, far: 200 }}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => !justDropped() && select(null)}
      className="!absolute inset-0"
    >
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#cfe0ff", "#1d160d", 0.75]} />
      <directionalLight
        position={[7, 14, 9]}
        intensity={2.3}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-9, 5, -7]} intensity={0.6} color="#9db8ff" />

      <ContainerShell v={vehicle} />
      <Cargo />
      <DragController />

      <mesh rotation-x={-Math.PI / 2} position-y={-0.001} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial transparent opacity={0.35} />
      </mesh>
      <Grid
        infiniteGrid
        position-y={-0.003}
        cellSize={0.5}
        sectionSize={3}
        cellThickness={0.6}
        sectionThickness={1}
        cellColor="#171a20"
        sectionColor="#252a33"
        fadeDistance={48}
        fadeStrength={1.6}
      />

      <CameraRig />
    </Canvas>
  );
}
