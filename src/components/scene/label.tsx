"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";

const point = new THREE.Vector3();

// HTML pinned to a point in the scene, centred on it, like drei's <Html center>. drei unmounts its React root
// synchronously, which breaks the page's own commit when the whole canvas is removed on navigation; this one
// waits for that commit to finish. Pointer events pass through unless a child opts back in.
export function Label({ position, zIndex = 5, children }: { position: [number, number, number]; zIndex?: number; children: React.ReactNode }) {
  const { gl, camera, size } = useThree();
  const anchor = useRef<THREE.Group>(null);
  const root = useRef<Root | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const last = useRef("");

  useLayoutEffect(() => {
    const el = (box.current = document.createElement("div"));
    el.className = "pointer-events-none";
    el.style.cssText = `position:absolute;top:0;left:0;z-index:${zIndex};visibility:hidden`;
    gl.domElement.parentNode?.appendChild(el);
    const own = (root.current = createRoot(el));
    last.current = "";
    return () => {
      el.remove();
      root.current = null;
      setTimeout(() => own.unmount());
    };
  }, [gl, zIndex]);

  useLayoutEffect(() => {
    root.current?.render(<div style={{ transform: "translate(-50%, -50%)" }}>{children}</div>);
  });

  useFrame(() => {
    const el = box.current;
    if (!anchor.current || !el) return;
    point.setFromMatrixPosition(anchor.current.matrixWorld).project(camera);
    const x = Math.round((point.x * 0.5 + 0.5) * size.width);
    const y = Math.round((-point.y * 0.5 + 0.5) * size.height);
    const next = point.z > 1 ? "hidden" : `${x},${y}`;
    if (next === last.current) return;
    last.current = next;
    el.style.visibility = point.z > 1 ? "hidden" : "visible";
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });

  return <group ref={anchor} position={position} />;
}
