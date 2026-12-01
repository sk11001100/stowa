import type { Metadata } from "next";
import { UsagePage } from "@/components/workspace/usage";

export const metadata: Metadata = { title: "Usage" };

export default function Usage() {
  return <UsagePage />;
}
