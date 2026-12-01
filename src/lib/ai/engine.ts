import type { MLCEngineInterface } from "@mlc-ai/web-llm";

// On-device AI: a small open model (Qwen2.5 1.5B) running in the browser on the GPU through WebGPU.
// No API key and no server; the model downloads once (about 1 GB) and the browser caches it.

export type AiSupport = { ok: true; model: string } | { ok: false; reason: string };
export type AiProgress = { ratio: number; text: string };

const MODELS = { f16: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", f32: "Qwen2.5-1.5B-Instruct-q4f32_1-MLC" };
const MAX_ATTEMPTS = 4;

// The model weights redirect to Hugging Face's CDN, which the Cache API's add() rejects in some browsers;
// IndexedDB stores the fetched files instead.
const appConfig = async () => {
  const { prebuiltAppConfig } = await import("@mlc-ai/web-llm");
  return { ...prebuiltAppConfig, cacheBackend: "indexeddb" as const };
};

let support: Promise<AiSupport> | null = null;
let engine: Promise<MLCEngineInterface> | null = null;

export function checkAiSupport(): Promise<AiSupport> {
  support ??= (async () => {
    const gpu = (navigator as Navigator & { gpu?: GPU }).gpu;
    if (!gpu) return { ok: false, reason: "This browser has no WebGPU. Use a recent Chrome or Edge on a desktop." };
    const adapter = await gpu.requestAdapter().catch(() => null);
    if (!adapter) return { ok: false, reason: "No graphics card is available to WebGPU on this device." };
    // Older GPUs lack 16-bit floats; the 32-bit build is a little bigger but runs everywhere.
    return { ok: true, model: adapter.features.has("shader-f16") ? MODELS.f16 : MODELS.f32 };
  })();
  return support;
}

export function loadEngine(onProgress: (p: AiProgress) => void): Promise<MLCEngineInterface> {
  engine ??= (async () => {
    const status = await checkAiSupport();
    if (!status.ok) throw new Error(status.reason);
    const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
    const config = await appConfig();
    // A dropped connection fails one file of the download; files already stored are kept, so trying again resumes.
    for (let attempt = 1; ; attempt++) {
      const worker = new Worker(new URL("./llm.worker.ts", import.meta.url), { type: "module" });
      try {
        return await CreateWebWorkerMLCEngine(worker, status.model, {
          appConfig: config,
          initProgressCallback: (r) => onProgress({ ratio: r.progress, text: r.text }),
        });
      } catch (e) {
        worker.terminate();
        if (attempt >= MAX_ATTEMPTS || !/fetch|network/i.test(String(e))) throw e;
        onProgress({ ratio: 0, text: `Connection dropped, resuming the download (try ${attempt + 1} of ${MAX_ATTEMPTS})` });
      }
    }
  })().catch((e) => {
    engine = null;
    throw e;
  });
  return engine;
}

// Whether the model files are already in the browser cache, so the UI can skip the download warning.
export async function isModelCached(): Promise<boolean> {
  const status = await checkAiSupport();
  if (!status.ok) return false;
  const { hasModelInCache } = await import("@mlc-ai/web-llm");
  return hasModelInCache(status.model, await appConfig()).catch(() => false);
}
