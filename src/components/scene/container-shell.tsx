"use client";

import { Line } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Vehicle } from "@/lib/data";
import { Label } from "./label";

const ACCENT = "#f5b544";

function Tag({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <div
      className={
        accent
          ? "pointer-events-none rounded-md border border-accent/40 bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.18em] text-accent backdrop-blur"
          : "pointer-events-none whitespace-nowrap font-mono text-[10px] text-white/45"
      }
    >
      {children}
    </div>
  );
}

// Wireframe container with ribbed walls, door frame and dimension labels.
export function ContainerShell({ v, dims = true }: { v: Vehicle; dims?: boolean }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(v.l, v.h, v.w)), [v]);

  const ribs = useMemo(() => {
    const pts: number[] = [];
    for (let x = -v.l / 2 + 0.15; x < v.l / 2; x += 0.3) pts.push(x, 0, -v.w / 2, x, v.h, -v.w / 2);
    for (let z = -v.w / 2 + 0.15; z < v.w / 2; z += 0.3) pts.push(-v.l / 2, 0, z, -v.l / 2, v.h, z);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [v]);

  const door: [number, number, number][] = [
    [v.l / 2, 0, -v.w / 2],
    [v.l / 2, v.h, -v.w / 2],
    [v.l / 2, v.h, v.w / 2],
    [v.l / 2, 0, v.w / 2],
    [v.l / 2, 0, -v.w / 2],
  ];

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} receiveShadow>
        <planeGeometry args={[v.l, v.w]} />
        <meshStandardMaterial color="#14171c" roughness={0.95} />
      </mesh>

      <lineSegments geometry={edges} position-y={v.h / 2}>
        <lineBasicMaterial color="#ffffff" transparent opacity={0.28} />
      </lineSegments>
      <lineSegments geometry={ribs}>
        <lineBasicMaterial color="#ffffff" transparent opacity={0.05} />
      </lineSegments>

      <mesh position={[0, v.h / 2, -v.w / 2]}>
        <planeGeometry args={[v.l, v.h]} />
        <meshBasicMaterial color="#9fb4ff" transparent opacity={0.025} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      <Line points={door} color={ACCENT} lineWidth={2} transparent opacity={0.9} />
      <mesh position={[v.l / 2, v.h / 2, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[v.w, v.h]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={0.035} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      <Label position={[v.l / 2, v.h + 0.28, 0]} zIndex={5}>
        <Tag accent>DOORS</Tag>
      </Label>
      {dims && (
        <>
          <Label position={[0, 0, v.w / 2 + 0.4]} zIndex={5}>
            <Tag>← {v.l.toFixed(2)} m →</Tag>
          </Label>
          <Label position={[-v.l / 2 - 0.45, 0, 0]} zIndex={5}>
            <Tag>{v.w.toFixed(2)} m</Tag>
          </Label>
          <Label position={[-v.l / 2, v.h / 2, v.w / 2 + 0.35]} zIndex={5}>
            <Tag>{v.h.toFixed(2)} m</Tag>
          </Label>
        </>
      )}
    </group>
  );
}
