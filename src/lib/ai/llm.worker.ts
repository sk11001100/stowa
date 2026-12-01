import { WebWorkerMLCEngineHandler } from "@mlc-ai/web-llm";

// Runs the language model off the main thread; the page talks to it through CreateWebWorkerMLCEngine.
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (e: MessageEvent) => handler.onmessage(e);
