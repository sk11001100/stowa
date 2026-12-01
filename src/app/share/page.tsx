import type { Metadata } from "next";
import { SharedView } from "@/components/share/shared-view";

export const metadata: Metadata = {
  title: "Shared load plan",
  description: "A container load plan shared from Stowa: turn it in 3D, play the loading sequence and download the load sheet.",
  // Each link is someone's shipment; none of them belong in a search index.
  robots: { index: false, follow: false },
};

export default function SharePage() {
  return <SharedView />;
}
