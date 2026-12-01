"use client";

import { memo, useMemo } from "react";
import { colorOf, type Stop, type Vehicle } from "@/lib/data";
import { drawOrder, faces, polygon, project, shade, viewBox } from "@/lib/iso";
import type { Placed } from "@/lib/packer";

const ACCENT = "#f5b544";

// A flat preview of a load, drawn as SVG so a page of shipments needs no 3D canvas.
export const IsoLoad = memo(function IsoLoad({
  placed,
  vehicle,
  stops,
  animate = false,
  className,
}: {
  placed: Placed[];
  vehicle: Vehicle;
  stops: Stop[];
  animate?: boolean;
  className?: string;
}) {
  const { l, w, h } = vehicle;
  const boxes = useMemo(() => drawOrder(placed), [placed]);
  const line = (a: [number, number, number], b: [number, number, number]) => {
    const [x1, y1] = project(...a);
    const [x2, y2] = project(...b);
    return { x1, y1, x2, y2 };
  };

  return (
    <svg viewBox={viewBox(l, w, h)} className={className} role="img" aria-label={`${placed.length} boxes in a ${vehicle.name}`}>
      {/* Floor and the two far walls. */}
      <polygon points={polygon([project(0, 0, 0), project(l, 0, 0), project(l, 0, w), project(0, 0, w)])} fill="#ffffff" fillOpacity={0.035} />
      <polygon points={polygon([project(0, 0, 0), project(l, 0, 0), project(l, h, 0), project(0, h, 0)])} fill="#9fb4ff" fillOpacity={0.03} />
      <polygon points={polygon([project(0, 0, 0), project(0, 0, w), project(0, h, w), project(0, h, 0)])} fill="#9fb4ff" fillOpacity={0.045} />
      <g stroke="#ffffff" strokeOpacity={0.16} strokeWidth={0.025} fill="none">
        <line {...line([0, h, 0], [l, h, 0])} />
        <line {...line([0, h, 0], [0, h, w])} />
        <line {...line([0, 0, 0], [0, h, 0])} />
        <line {...line([0, 0, w], [0, h, w])} />
      </g>

      {boxes.map((b, i) => {
        const color = colorOf(stops, b.stop);
        const f = faces(b);
        return (
          <g
            key={b.id}
            className={animate ? "animate-[drop_.5s_cubic-bezier(.2,.8,.2,1)_both]" : undefined}
            style={animate ? { animationDelay: `${Math.min(i * 6, 900)}ms` } : undefined}
            stroke="#08090b"
            strokeOpacity={0.55}
            strokeWidth={0.012}
            strokeLinejoin="round"
          >
            <polygon points={polygon(f.side)} fill={shade(color, 0.62)} />
            <polygon points={polygon(f.end)} fill={shade(color, 0.45)} />
            <polygon points={polygon(f.top)} fill={shade(color, 1.08)} />
          </g>
        );
      })}

      {/* Near edges of the shell on top, so the load reads as inside it. */}
      <g stroke="#ffffff" strokeOpacity={0.22} strokeWidth={0.025} fill="none">
        <line {...line([0, 0, w], [l, 0, w])} />
        <line {...line([0, h, w], [l, h, w])} />
        <line {...line([0, h, w], [0, h, 0])} />
      </g>
      <polygon
        points={polygon([project(l, 0, 0), project(l, h, 0), project(l, h, w), project(l, 0, w)])}
        fill={ACCENT}
        fillOpacity={0.04}
        stroke={ACCENT}
        strokeOpacity={0.85}
        strokeWidth={0.045}
        strokeLinejoin="round"
      />
    </svg>
  );
});
