import { removeBackground } from "@imgly/background-removal";

export async function removerFundo(
  file: File,
  onProgress: (msg: string, pct: number) => void
): Promise<{ blob: Blob; imageData: ImageData; width: number; height: number }> {
  onProgress("Removendo fundo automaticamente...", 10);
  let blob: Blob;
  try {
    blob = await removeBackground(file, {
      progress: (key, cur, total) => {
        const pct = Math.round((cur / total) * 100);
        onProgress(`Processando: ${key} (${pct}%)`, 10 + pct * 0.1);
      },
      model: "isnet_fp16",
    });
  } catch {
    onProgress("Fundo não removido — usando imagem original", 20);
    blob = file;
  }

  const url = URL.createObjectURL(blob);
  const img = new Image();
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
  URL.revokeObjectURL(url);

  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, 512, 512);
  const imageData = ctx.getImageData(0, 0, 512, 512);
  return { blob, imageData, width: 512, height: 512 };
}
