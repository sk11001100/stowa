import type { Metadata } from "next";
import { ShipmentsPage } from "@/components/workspace/shipments";

export const metadata: Metadata = { title: "Shipments" };

export default function Shipments() {
  return <ShipmentsPage />;
}
