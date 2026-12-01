"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Lock, LockOpen, Move } from "lucide-react";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { restingOn, type Placed } from "@/lib/packer";
import { useItem, usePlanner, useStop } from "@/lib/store";
import { fmtKg } from "@/lib/utils";
import { Label } from "./label";
import { justDropped } from "./drag-controller";

const GAP = 0.014;
const DROP = 1.4;
const ACCENT = "#f5b544";
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export function CargoBox({ b, index }: { b: Placed; index: number }) {
  const inner = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const t = useRef(0);

  // Only the tooltip and lock outline need a re-render. Hover, dimming and the drop-in animation
  // are read from the store inside the frame loop, so props never fight it.
  const selected = usePlanner((s) => s.selectedId === b.id);
  const locked = usePlanner((s) => s.locked.includes(b.id));
  const carrying = usePlanner((s) => selected && s.plan.placed.some((q) => restingOn(q, s.plan.placed).includes(b)));
  const readOnly = usePlanner((s) => s.readOnly);
  const stop = useStop(b.stop);
  const item = useItem(b.sku);
  const controls = useThree((s) => s.controls);
  const outline = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(b.l, b.h, b.w)), [b.l, b.h, b.w]);

  useFrame((_, dt) => {
    const group = inner.current;
    const m = mat.current;
    if (!group || !m) return;
    const s = usePlanner.getState();
    const shown = index < s.step;
    const lit = s.hoveredId === b.id || s.selectedId === b.id || s.hoveredSku === b.sku;
    const dimmed = s.hoveredSku !== null && s.hoveredSku !== b.sku;

    t.current = shown ? Math.min(1, t.current + dt * 3.2) : Math.max(0, t.current - dt * 6);
    const k = easeOut(t.current);
    // While dragged, the ghost stands in for the box.
    group.visible = t.current > 0.001 && s.dragging?.id !== b.id;
    group.position.y = (1 - k) * DROP;

    const ease = Math.min(1, dt * 14);
    m.opacity += (k * (dimmed ? 0.14 : 1) - m.opacity) * ease;
    m.emissiveIntensity += ((lit ? 0.55 : 0.04) - m.emissiveIntensity) * ease;
    m.depthWrite = m.opacity > 0.5;
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    if (index >= usePlanner.getState().step) return;
    e.stopPropagation();
    usePlanner.getState().hoverBox(b.id);
    document.body.style.cursor = selected && !carrying && !readOnly ? "grab" : "pointer";
  };
  const out = () => {
    usePlanner.getState().hoverBox(null);
    document.body.style.cursor = "";
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    if (index >= usePlanner.getState().step || justDropped()) return;
    e.stopPropagation();
    usePlanner.getState().select(selected ? null : b.id);
  };
  // Pressing on the selected box picks it up, unless other boxes rest on it.
  const down = (e: ThreeEvent<PointerEvent>) => {
    const s = usePlanner.getState();
    if (!selected || carrying || s.readOnly || s.playing || s.packing || e.button !== 0) return;
    e.stopPropagation();
    const hit = e.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -b.y), new THREE.Vector3());
    if (!hit) return;
    document.body.style.cursor = "grabbing";
    // The camera hears the same press; stop it orbiting before the drag takes over.
    if (controls) (controls as unknown as { enabled: boolean }).enabled = false;
    s.setDragging({ id: b.id, dx: hit.x + s.vehicle.l / 2 - b.x, dz: hit.z + s.vehicle.w / 2 - b.z });
  };

  return (
    <group position={[b.x + b.l / 2, b.y + b.h / 2, b.z + b.w / 2]}>
      <group
        ref={(g) => {
          if (g && !inner.current) g.visible = false;
          inner.current = g;
        }}
      >
        <RoundedBox
          args={[b.l - GAP, b.h - GAP, b.w - GAP]}
          radius={0.025}
          smoothness={3}
          castShadow
          receiveShadow
          onPointerOver={over}
          onPointerOut={out}
          onPointerDown={down}
          onClick={click}
        >
          <meshStandardMaterial
            ref={(m) => {
              if (m && !mat.current) {
                m.opacity = 0;
                m.emissiveIntensity = 0.04;
              }
              mat.current = m;
            }}
            color={stop.color}
            emissive={stop.color}
            roughness={0.62}
            metalness={0.04}
            transparent
          />
        </RoundedBox>

        {locked && (
          <lineSegments geometry={outline} raycast={() => null}>
            <lineBasicMaterial color={ACCENT} transparent opacity={0.9} />
          </lineSegments>
        )}

        {selected && item && (
          <Label position={[0, b.h / 2 + 0.2, 0]} zIndex={8}>
            {/* Clicks pass through the card to the box beneath, so it never blocks grabbing; only its button takes them. */}
            <div className="pointer-events-none w-52 -translate-y-1/2 animate-rise rounded-xl border border-white/10 bg-[#0f1115]/90 p-3 text-[11px] shadow-2xl backdrop-blur">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full" style={{ background: stop.color }} />
                <span className="font-medium text-fg">{item.name}</span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-faint">
                {b.sku} · unit {b.unit + 1}/{item.qty} · step {index + 1}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-y-1 font-mono text-[10.5px]">
                <span className="text-muted">Size</span>
                <span className="text-right text-fg">
                  {b.l.toFixed(2)}×{b.w.toFixed(2)}×{b.h.toFixed(2)}
                </span>
                <span className="text-muted">Weight</span>
                <span className="text-right text-fg">{fmtKg(b.kg)}</span>
                <span className="text-muted">Unload at</span>
                <span className="text-right text-fg">{stop.city}</span>
              </div>
              {!readOnly && (
                <div className="mt-2.5 flex items-center gap-2 border-t border-white/10 pt-2">
                  <span className="flex min-w-0 flex-1 items-center gap-1 text-[10px] text-faint">
                    <Move className="size-3 shrink-0" />
                    {carrying ? "Boxes rest on it" : "Drag to move"}
                  </span>
                  <button
                    onClick={() => usePlanner.getState().toggleLock(b.id)}
                    className="pointer-events-auto flex items-center gap-1 rounded-md border border-white/10 px-1.5 py-0.5 text-[10.5px] text-fg transition-colors hover:border-accent/50 hover:text-accent"
                  >
                    {locked ? <LockOpen className="size-3" /> : <Lock className="size-3" />}
                    {locked ? "Unlock" : "Lock"}
                  </button>
                </div>
              )}
            </div>
          </Label>
        )}
      </group>
    </group>
  );
}
