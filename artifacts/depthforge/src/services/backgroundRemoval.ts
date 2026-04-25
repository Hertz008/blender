import { removeBackground } from "@imgly/background-removal";

const TAMANHO_MAX = 512;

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
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = rej;
    img.src = url;
  });
  URL.revokeObjectURL(url);

  // Preserva a proporção: encaixa a imagem dentro de TAMANHO_MAX × TAMANHO_MAX
  // adicionando preenchimento transparente (letterbox), em vez de esticá-la.
  const escala = Math.min(TAMANHO_MAX / img.width, TAMANHO_MAX / img.height);
  const larguraDesenho = Math.round(img.width * escala);
  const alturaDesenho = Math.round(img.height * escala);
  const offsetX = Math.floor((TAMANHO_MAX - larguraDesenho) / 2);
  const offsetY = Math.floor((TAMANHO_MAX - alturaDesenho) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = TAMANHO_MAX;
  canvas.height = TAMANHO_MAX;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, TAMANHO_MAX, TAMANHO_MAX);
  ctx.drawImage(img, offsetX, offsetY, larguraDesenho, alturaDesenho);
  const imageData = ctx.getImageData(0, 0, TAMANHO_MAX, TAMANHO_MAX);

  // Reconstrói o blob a partir do canvas para que a textura, o mapa de
  // profundidade e a máscara de alfa fiquem todos alinhados.
  const blobAlinhado = await new Promise<Blob>((res, rej) => {
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("toBlob falhou"))), "image/png");
  });

  return { blob: blobAlinhado, imageData, width: TAMANHO_MAX, height: TAMANHO_MAX };
}
