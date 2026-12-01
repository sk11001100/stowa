"use client";

import { RoundedBox } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { blockedBy, type Placed } from "@/lib/packer";
import { usePlanner } from "@/lib/store";
import { Label } from "./label";

const GRID = 0.05;
const SNAP = 0.08;

// Clicks fire right after a drag ends; boxes ignore them for a moment so a drop doesn't also toggle selection.
export const lastDrop = { at: 0 };
export const justDropped = () => performance.now() - lastDrop.at < 300;

// Faces of walls and other boxes pull the box in when it comes close; elsewhere it moves on a 5 cm grid.
function snap(value: number, size: number, max: number, edges: number[]) {
  const target = [0, max - size, ...edges].reduce((best, e) => (Math.abs(e - value) < Math.abs(best - value) ? e : best), Infinity);
  const snapped = Math.abs(target - value) < SNAP ? target : Math.round(value / GRID) * GRID;
  return Math.min(Math.max(snapped, 0), max - size);
}

type Ghost = { box: Placed; reason: string | null };

export function DragController() {
  const grab = usePlanner((s) => s.dragging);
  const vehicle = usePlanner((s) => s.vehicle);
  const { camera, gl, controls } = useThree();
  const [ghost, setGhost] = useState<Ghost | null>(null);

  useEffect(() => {
    if (!grab) return;
    const { plan, moveBox, setDragging } = usePlanner.getState();
    const box = plan.placed.find((b) => b.id === grab.id);
    if (!box) return;
    const others = plan.placed.filter((b) => b.id !== grab.id);
    const camControls = controls as unknown as { enabled: boolean } | null;
    if (camControls) camControls.enabled = false;

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -box.y);
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();
    let size = { l: box.l, w: box.w };
    let last: PointerEvent | null = null;
    let current: Ghost | null = null;

    const place = (e: PointerEvent) => {
      last = e;
      const rect = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hit)) return;

      const x = snap(hit.x + vehicle.l / 2 - grab.dx, size.l, vehicle.l, others.flatMap((q) => [q.x + q.l, q.x - size.l]));
      const z = snap(hit.z + vehicle.w / 2 - grab.dz, size.w, vehicle.w, others.flatMap((q) => [q.z + q.w, q.z - size.w]));
      // Gravity: the box settles on the highest top beneath it.
      const y = Math.max(
        0,
        ...others
          .filter((q) => x < q.x + q.l - 1e-6 && q.x < x + size.l - 1e-6 && z < q.z + q.w - 1e-6 && q.z < z + size.w - 1e-6)
          .map((q) => q.y + q.h),
      );
      const candidate = { ...box, x, y, z, ...size };
      current = { box: candidate, reason: blockedBy(candidate, others, vehicle) };
      setGhost(current);
    };

    const finish = (commit: boolean) => {
      if (commit && current && !current.reason) {
        const { x, y, z, l, w } = current.box;
        moveBox(grab.id, { x, y, z, l, w });
      }
      lastDrop.at = performance.now();
      setGhost(null);
      setDragging(null);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(false);
      if (e.key.toLowerCase() === "r") {
        size = { l: size.w, w: size.l };
        if (last) place(last);
      }
    };
    const onUp = () => finish(true);

    window.addEventListener("pointermove", place);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", place);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey);
      if (camControls) camControls.enabled = true;
    };
  }, [grab, vehicle, camera, gl, controls]);

  if (!ghost) return null;
  const { box, reason } = ghost;
  const color = reason ? "#ff7a8a" : "#4ade80";

  return (
    <group position={[box.x + box.l / 2 - vehicle.l / 2, box.y + box.h / 2, box.z + box.w / 2 - vehicle.w / 2]}>
      <RoundedBox args={[box.l, box.h, box.w]} radius={0.025} raycast={() => null}>
        <meshBasicMaterial color={color} transparent opacity={0.28} depthWrite={false} />
      </RoundedBox>
      <lineSegments raycast={() => null}>
        <edgesGeometry args={[new THREE.BoxGeometry(box.l, box.h, box.w)]} />
        <lineBasicMaterial color={color} />
      </lineSegments>
      <Label position={[0, box.h / 2 + 0.25, 0]} zIndex={9}>
        <div
          className="pointer-events-none whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[10.5px] backdrop-blur"
          style={{ color, borderColor: `${color}66`, background: "rgb(15 17 21 / 0.85)" }}
        >
          {reason ?? `Drop · ${box.x.toFixed(2)}, ${box.z.toFixed(2)} m · R rotates`}
        </div>
      </Label>
    </group>
  );
}
