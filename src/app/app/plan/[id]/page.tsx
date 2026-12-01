import type { Metadata } from "next";
import { PlanScreen } from "@/components/workspace/plan-screen";

export const metadata: Metadata = { title: "Load planner" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlanScreen id={id} />;
}
