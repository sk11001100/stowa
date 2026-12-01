import type { Item, Vehicle } from "./data";
import { pack, type PackOptions, type Plan } from "./packer";

export type PackRequest = { id: number; items: Item[]; vehicle: Vehicle; opts: PackOptions };
export type PackResponse = { id: number; plan: Plan };

// Packing tries every strategy, which takes a few hundred milliseconds, so it runs off the main thread.
self.onmessage = (e: MessageEvent<PackRequest>) => {
  const { id, items, vehicle, opts } = e.data;
  self.postMessage({ id, plan: pack(items, vehicle, opts) } satisfies PackResponse);
};
