"use client";

import { RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { colorOf, type Stop, type Vehicle } from "@/lib/data";
import type { Placed } from "@/lib/packer";
import { ContainerShell } from "../scene/container-shell";

const GAP = 0.014;
const DROP = 1.2;
const STEP = 0.045;
const FALL = 0.35;
const HOLD = 4.5;
const CLEAR = 0.9;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

// One loop: boxes drop in, in loading order; the full load holds; then it fades and starts again.
function Load({ placed, vehicle, stops, still }: { placed: Placed[]; vehicle: Vehicle; stops: Stop[]; still: boolean }) {
  const boxes = useRef<(THREE.Group | null)[]>([]);
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const sway = useRef<THREE.Group>(null);
  const clock = useRef(0);
  const loadTime = placed.length * STEP + FALL;
  const loop = loadTime + HOLD + CLEAR;

  useFrame((_, dt) => {
    clock.current = (clock.current + Math.min(dt, 0.1)) % loop;
    const t = still ? loadTime : clock.current;
    const fade = t > loadTime + HOLD ? 1 - (t - loadTime - HOLD) / CLEAR : 1;
    placed.forEach((_, i) => {
      const g = boxes.current[i];
      const m = mats.current[i];
      if (!g || !m) return;
      const k = easeOut(Math.min(1, Math.max(0, (t - i * STEP) / FALL)));
      g.visible = k > 0.001 && fade > 0.001;
      g.position.y = (1 - k) * DROP;
      m.opacity = k * fade;
      m.depthWrite = m.opacity > 0.5;
    });
    if (sway.current && !still) sway.current.rotation.y = Math.sin(performance.now() / 6000) * 0.18;
  });

  return (
    <group ref={sway}>
      <ContainerShell v={vehicle} dims={false} />
      <group position={[-vehicle.l / 2, 0, -vehicle.w / 2]}>
        {placed.map((b, i) => (
          <group key={b.id} position={[b.x + b.l / 2, b.y + b.h / 2, b.z + b.w / 2]}>
            <group
              ref={(g) => {
                if (g && !boxes.current[i]) g.visible = false;
                boxes.current[i] = g;
              }}
            >
              <RoundedBox args={[b.l - GAP, b.h - GAP, b.w - GAP]} radius={0.025} smoothness={3} castShadow receiveShadow>
                <meshStandardMaterial
                  ref={(m) => {
                    if (m && !mats.current[i]) m.opacity = 0;
                    mats.current[i] = m;
                  }}
                  color={colorOf(stops, b.stop)}
                  emissive={colorOf(stops, b.stop)}
                  emissiveIntensity={0.04}
                  roughness={0.62}
                  metalness={0.04}
                  transparent
                />
              </RoundedBox>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

// Framed for a 2:1 stage; narrower stages move the camera back along the same line so the doors stay in view.
function Framing({ length }: { length: number }) {
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);

  useEffect(() => {
    const k = Math.max(1, 2 / (width / height)) ** 0.85;
    camera.position.set((length * 0.62 + 3) * k, (length * 0.5 + 2.6) * k, (length * 0.88 + 3.4) * k);
    camera.lookAt(0.4, 0.6, 0);
  }, [camera, width, height, length]);

  return null;
}

// The landing page's loop of a real plan being loaded. Decorative: it takes no pointer input, so the page scrolls freely.
export default function HeroScene({ placed, vehicle, stops }: { placed: Placed[]; vehicle: Vehicle; stops: Stop[] }) {
  const [still, setStill] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setStill(query.matches);
    const change = () => setStill(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);

  const L = vehicle.l;
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [L * 0.62 + 3, L * 0.5 + 2.6, L * 0.88 + 3.4], fov: 30, near: 0.1, far: 200 }}
      gl={{ antialias: true, alpha: true }}
      className="!pointer-events-none !absolute inset-0"
      aria-hidden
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
      <Framing length={L} />
      <Load placed={placed} vehicle={vehicle} stops={stops} still={still} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.001} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial transparent opacity={0.35} />
      </mesh>
    </Canvas>
  );
}
