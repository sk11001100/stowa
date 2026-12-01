"use client";

import dynamic from "next/dynamic";
import type { Stop, Vehicle } from "@/lib/data";
import type { Placed } from "@/lib/packer";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

export function HeroStage(props: { placed: Placed[]; vehicle: Vehicle; stops: Stop[] }) {
  return <HeroScene {...props} />;
}
