import type { Item, Vehicle } from "./data";
import type { PackRequest, PackResponse } from "./pack.worker";
import { pack, type PackOptions, type Plan } from "./packer";

let worker: Worker | null = null;
let nextId = 0;
const waiting = new Map<number, (plan: Plan) => void>();

// Packs in a Web Worker; requests are answered in the order they were sent.
export function packAsync(items: Item[], vehicle: Vehicle, opts: PackOptions = {}): Promise<Plan> {
  if (typeof Worker === "undefined") return Promise.resolve(pack(items, vehicle, opts));
  if (!worker) {
    worker = new Worker(new URL("./pack.worker.ts", import.meta.url));
    worker.onmessage = (e: MessageEvent<PackResponse>) => {
      waiting.get(e.data.id)?.(e.data.plan);
      waiting.delete(e.data.id);
    };
  }
  const id = ++nextId;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    worker!.postMessage({ id, items, vehicle, opts } satisfies PackRequest);
  });
}
