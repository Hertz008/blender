import * as THREE from "three";

export const INTENSIDADE_PADRAO = 1.5;

export function construirMesh3D(
  texturaBitmap: ImageBitmap,
  depthData: Float32Array,
  depthWidth: number,
  depthHeight: number,
  intensidadeInicial: number = INTENSIDADE_PADRAO
): THREE.Mesh {
  const resolucao = 200;
  const geometry = new THREE.PlaneGeometry(3, 3, resolucao, resolucao);
  const posicoes = geometry.attributes.position;
  const uv = geometry.attributes.uv;

  let minD = Infinity, maxD = -Infinity;
  for (let i = 0; i < depthData.length; i++) {
    if (depthData[i] < minD) minD = depthData[i];
    if (depthData[i] > maxD) maxD = depthData[i];
  }
  const range = maxD - minD || 1;

  // Pré-calcula a profundidade normalizada (0 → 1) por vértice.
  // Guardamos no userData para permitir reaplicar a intensidade depois
  // sem precisar reprocessar a IA.
  const profundidadesPorVertice = new Float32Array(posicoes.count);
  for (let i = 0; i < posicoes.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const px = Math.floor(u * (depthWidth - 1));
    const py = Math.floor((1 - v) * (depthHeight - 1));
    const idx = py * depthWidth + px;
    profundidadesPorVertice[i] = (depthData[idx] - minD) / range;
  }
  geometry.userData["depthForge"] = {
    profundidades: profundidadesPorVertice,
    intensidade: intensidadeInicial,
  };

  for (let i = 0; i < posicoes.count; i++) {
    posicoes.setZ(i, profundidadesPorVertice[i] * intensidadeInicial);
  }
  geometry.computeVertexNormals();
  (geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

  const texture = new THREE.CanvasTexture(texturaBitmap as any);
  texture.needsUpdate = true;

  const roughnessCanvas = document.createElement("canvas");
  roughnessCanvas.width = depthWidth; roughnessCanvas.height = depthHeight;
  const rCtx = roughnessCanvas.getContext("2d")!;
  const rImgData = rCtx.createImageData(depthWidth, depthHeight);
  for (let i = 0; i < depthData.length; i++) {
    const v = Math.floor((1 - (depthData[i] - minD) / range) * 180 + 40);
    rImgData.data[i * 4] = v;
    rImgData.data[i * 4 + 1] = v;
    rImgData.data[i * 4 + 2] = v;
    rImgData.data[i * 4 + 3] = 255;
  }
  rCtx.putImageData(rImgData, 0, 0);
  const roughnessTexture = new THREE.CanvasTexture(roughnessCanvas);

  const material = new THREE.MeshStandardMaterial({
    map: texture, roughnessMap: roughnessTexture,
    roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geometry, material);
}

/**
 * Reaplica a intensidade do relevo num mesh já gerado, sem reprocessar a IA.
 * Lê os valores de profundidade pré-calculados em geometry.userData.depthForge.
 */
export function aplicarIntensidade(mesh: THREE.Mesh, intensidade: number): void {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const data = geometry.userData["depthForge"] as
    | { profundidades: Float32Array; intensidade: number }
    | undefined;
  if (!data) return;

  const posicoes = geometry.attributes.position as THREE.BufferAttribute;
  const profundidades = data.profundidades;
  for (let i = 0; i < posicoes.count; i++) {
    posicoes.setZ(i, profundidades[i] * intensidade);
  }
  data.intensidade = intensidade;
  posicoes.needsUpdate = true;
  geometry.computeVertexNormals();
}
