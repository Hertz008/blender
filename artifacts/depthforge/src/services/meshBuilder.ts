import * as THREE from "three";

export function construirMesh3D(
  texturaBitmap: ImageBitmap,
  depthData: Float32Array,
  depthWidth: number,
  depthHeight: number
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

  for (let i = 0; i < posicoes.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const px = Math.floor(u * (depthWidth - 1));
    const py = Math.floor((1 - v) * (depthHeight - 1));
    const idx = py * depthWidth + px;
    const profundidade = (depthData[idx] - minD) / range;
    posicoes.setZ(i, profundidade * 1.5);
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
