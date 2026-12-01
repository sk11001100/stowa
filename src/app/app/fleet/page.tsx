import type { Metadata } from "next";
import { FleetPage } from "@/components/workspace/fleet";

export const metadata: Metadata = { title: "Fleet" };

export default function Fleet() {
  return <FleetPage />;
}
