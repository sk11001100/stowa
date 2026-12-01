import { Landing } from "@/components/landing/landing";
import { demoShipment, vehicles } from "@/lib/data";
import { pack } from "@/lib/packer";

// Packed once when the page is built, so every figure on the page is the engine's own output.
export default function Home() {
  const vehicle = vehicles.find((v) => v.id === "40hc")!;
  const plan = pack(demoShipment.items, vehicle);
  return <Landing shipment={demoShipment} vehicle={vehicle} plan={plan} />;
}
