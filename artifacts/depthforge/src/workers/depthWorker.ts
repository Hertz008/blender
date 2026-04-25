import { pipeline, env } from "@huggingface/transformers";

env.allowLocalModels = false;
env.useBrowserCache = true;

let estimator: any = null;

self.onmessage = async (e: MessageEvent) => {
  const { imageData, width, height } = e.data;
  try {
    if (!estimator) {
      (self as any).postMessage({ type: "progress", msg: "Baixando modelo de IA (só na 1ª vez, ~25MB)...", pct: 5 });
      estimator = await pipeline("depth-estimation", "Xenova/depth-anything-small-hf", { device: "wasm" });
    }
    (self as any).postMessage({ type: "progress", msg: "Analisando profundidade da imagem...", pct: 30 });

    const imgData = new ImageData(new Uint8ClampedArray(imageData), width, height);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d")!;
    ctx.putImageData(imgData, 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    const url = URL.createObjectURL(blob);

    const result: any = await estimator(url);
    URL.revokeObjectURL(url);

    const depthBuf = result.depth.data.buffer;
    (self as any).postMessage(
      { type: "done", depthData: depthBuf, depthWidth: result.depth.width, depthHeight: result.depth.height },
      [depthBuf]
    );
  } catch (err: any) {
    (self as any).postMessage({ type: "error", message: err?.message || "Falha na análise de profundidade." });
  }
};
