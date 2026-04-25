import * as THREE from "three";

export const INTENSIDADE_PADRAO = 1.5;
const ALFA_LIMITE = 32; // 0-255: pixels com alfa abaixo são considerados fundo

export function construirMesh3D(
  texturaBitmap: ImageBitmap,
  depthData: Float32Array,
  depthWidth: number,
  depthHeight: number,
  alphaSource: { data: Uint8ClampedArray; width: number; height: number },
  intensidadeInicial: number = INTENSIDADE_PADRAO
): THREE.Mesh {
  const resolucao = 220;
  const geometry = new THREE.PlaneGeometry(3, 3, resolucao, resolucao);
  const posicoes = geometry.attributes.position;
  const uv = geometry.attributes.uv;

  // 1ª passada: calcula min/max do mapa de profundidade considerando
  // apenas pixels que pertencem ao objeto (alfa > limite). Isso evita que
  // o fundo achate o range e deixe o objeto sem relevo.
  let minD = Infinity;
  let maxD = -Infinity;
  for (let py = 0; py < depthHeight; py++) {
    for (let px = 0; px < depthWidth; px++) {
      const ax = Math.floor((px / (depthWidth - 1)) * (alphaSource.width - 1));
      const ay = Math.floor((py / (depthHeight - 1)) * (alphaSource.height - 1));
      const alfa = alphaSource.data[(ay * alphaSource.width + ax) * 4 + 3];
      if (alfa <= ALFA_LIMITE) continue;
      const v = depthData[py * depthWidth + px];
      if (v < minD) minD = v;
      if (v > maxD) maxD = v;
    }
  }
  if (!isFinite(minD) || !isFinite(maxD)) {
    minD = 0;
    maxD = 1;
  }
  const range = maxD - minD || 1;

  // Calcula profundidade e máscara de alfa por vértice.
  const profundidadesPorVertice = new Float32Array(posicoes.count);
  const alfaPorVertice = new Uint8Array(posicoes.count);
  for (let i = 0; i < posicoes.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);

    const px = Math.floor(u * (depthWidth - 1));
    const py = Math.floor((1 - v) * (depthHeight - 1));
    const ax = Math.floor(u * (alphaSource.width - 1));
    const ay = Math.floor((1 - v) * (alphaSource.height - 1));

    const alfa = alphaSource.data[(ay * alphaSource.width + ax) * 4 + 3];
    alfaPorVertice[i] = alfa;

    if (alfa <= ALFA_LIMITE) {
      profundidadesPorVertice[i] = 0;
    } else {
      const bruto = depthData[py * depthWidth + px];
      profundidadesPorVertice[i] = Math.max(0, Math.min(1, (bruto - minD) / range));
    }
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
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  // Mapa de rugosidade construído a partir da profundidade — só nos
  // pixels do objeto, para o fundo não criar reflexos estranhos.
  const roughnessCanvas = document.createElement("canvas");
  roughnessCanvas.width = depthWidth;
  roughnessCanvas.height = depthHeight;
  const rCtx = roughnessCanvas.getContext("2d")!;
  const rImgData = rCtx.createImageData(depthWidth, depthHeight);
  for (let py = 0; py < depthHeight; py++) {
    for (let px = 0; px < depthWidth; px++) {
      const idx = py * depthWidth + px;
      const ax = Math.floor((px / (depthWidth - 1)) * (alphaSource.width - 1));
      const ay = Math.floor((py / (depthHeight - 1)) * (alphaSource.height - 1));
      const alfa = alphaSource.data[(ay * alphaSource.width + ax) * 4 + 3];
      const norm = alfa > ALFA_LIMITE ? (depthData[idx] - minD) / range : 0;
      const v = Math.floor((1 - norm) * 180 + 40);
      rImgData.data[idx * 4] = v;
      rImgData.data[idx * 4 + 1] = v;
      rImgData.data[idx * 4 + 2] = v;
      rImgData.data[idx * 4 + 3] = 255;
    }
  }
  rCtx.putImageData(rImgData, 0, 0);
  const roughnessTexture = new THREE.CanvasTexture(roughnessCanvas);

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughnessMap: roughnessTexture,
    roughness: 0.8,
    metalness: 0.05,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.5,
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
