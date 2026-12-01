import { ImageResponse } from "next/og";
import { colorOf, demoShipment, vehicles } from "@/lib/data";
import { drawOrder, faces, polygon, project, shade, viewBox } from "@/lib/iso";
import { pack } from "@/lib/packer";

export const alt = "Stowa turns a packing list into a 3D container load plan";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The social preview: the sample shipment packed by the real engine, drawn like the dashboard previews.
export default function OpengraphImage() {
  const vehicle = vehicles.find((v) => v.id === "40hc")!;
  const plan = pack(demoShipment.items, vehicle);
  const { l, w, h } = vehicle;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#08090b", color: "#e9ebee", padding: 64, position: "relative" }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", background: "radial-gradient(ellipse 60% 60% at 70% 70%, #1a2130 0%, transparent 70%)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30 }}>
          <svg viewBox="0 0 24 24" width={40} height={40}>
            <path d="M12 2.5 20.5 7.25 12 12 3.5 7.25Z" fill="#f5b544" />
            <path d="M3.5 7.25v9.5L12 21.5l8.5-4.75v-9.5M12 12v9.5" fill="none" stroke="#f5b544" strokeWidth="1.6" strokeLinejoin="round" opacity="0.55" />
          </svg>
          Stowa
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, fontSize: 54, lineHeight: 1.08, letterSpacing: -1.5 }}>
          <span>Drop in a packing list.</span>
          <span style={{ color: "#8d939c" }}>Get a load that unloads in order.</span>
        </div>
        <svg viewBox={viewBox(l, w, h)} width={700} height={300} style={{ position: "absolute", right: 40, bottom: 24 }}>
          <polygon points={polygon([project(0, 0, 0), project(l, 0, 0), project(l, 0, w), project(0, 0, w)])} fill="#ffffff" fillOpacity={0.04} />
          {drawOrder(plan.placed).map((b) => {
            const f = faces(b);
            const color = colorOf(demoShipment.stops, b.stop);
            return (
              <g key={b.id} stroke="#08090b" strokeOpacity={0.55} strokeWidth={0.012}>
                <polygon points={polygon(f.side)} fill={shade(color, 0.62)} />
                <polygon points={polygon(f.end)} fill={shade(color, 0.45)} />
                <polygon points={polygon(f.top)} fill={shade(color, 1.08)} />
              </g>
            );
          })}
          <polygon
            points={polygon([project(l, 0, 0), project(l, h, 0), project(l, h, w), project(l, 0, w)])}
            fill="none"
            stroke="#f5b544"
            strokeWidth={0.045}
          />
        </svg>
        <div style={{ display: "flex", marginTop: "auto", gap: 12, fontSize: 22, color: "#8d939c" }}>
          <span style={{ color: "#f5b544" }}>{(plan.utilisation * 100).toFixed(1)}% fill</span>
          <span>·</span>
          <span>{plan.placed.length} units</span>
          <span>·</span>
          <span>{demoShipment.stops.length} drops</span>
        </div>
      </div>
    ),
    size,
  );
}
