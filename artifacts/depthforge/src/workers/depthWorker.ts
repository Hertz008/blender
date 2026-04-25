import { pipeline, env } from "@huggingface/transformers";

env.allowLocalModels = false;
env.useBrowserCache = true;

let estimator: any = null;

self.onmessage = async (e: MessageEvent) => {
  const { imageData, width, height } = e.data;
  try {
    if (!estimator) {
      (self as any).postMessage({ type: "progress", msg: "Baixando modelo Depth-Anything V2 (só na 1ª vez, ~50MB)...", pct: 5 });
      estimator = await pipeline(
        "depth-estimation",
        "onnx-community/depth-anything-v2-small",
        { device: "wasm" }
      );
    }
    (self as any).postMessage({ type: "progress", msg: "Analisando profundidade da imagem (modelo V2)...", pct: 30 });

    const imgData = new ImageData(new Uint8ClampedArray(imageData), width, height);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d")!;
    ctx.putImageData(imgData, 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    const url = URL.createObjectURL(blob);

    const result: any = await estimator(url);
    URL.revokeObjectURL(url);

    // result.depth.data é um Uint8Array (valores 0-255). Convertemos para
    // Float32Array normalizado (0-1) antes de enviar, senão o ArrayBuffer
    // seria reinterpretado incorretamente no thread principal.
    const raw: Uint8Array = result.depth.data;
    const depthFloat = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      depthFloat[i] = raw[i] / 255;
    }
    const depthBuf = depthFloat.buffer;

    (self as any).postMessage(
      { type: "done", depthData: depthBuf, depthWidth: result.depth.width, depthHeight: result.depth.height },
      [depthBuf]
    );
  } catch (err: any) {
    (self as any).postMessage({ type: "error", message: err?.message || "Falha na análise de profundidade." });
  }
};
