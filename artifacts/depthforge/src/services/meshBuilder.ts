import * as THREE from "three";

export const INTENSIDADE_PADRAO = 1.2;
const ALFA_LIMITE = 32; // 0-255: pixels com alfa abaixo são considerados fundo
const FATOR_COSTAS = 0.45; // profundidade das costas em relação à frente
const RESOLUCAO_MESH = 220;
const PERCENTIL_BAIXO = 0.02;
const PERCENTIL_ALTO = 0.98;

/**
 * Reamostra a máscara de alfa para o tamanho do mapa de profundidade,
 * usando o canal A (índice 3) do RGBA original.
 */
function reamostrarAlpha(
  alphaSource: { data: Uint8ClampedArray; width: number; height: number },
  destWidth: number,
  destHeight: number
): Uint8Array {
  const out = new Uint8Array(destWidth * destHeight);
  for (let py = 0; py < destHeight; py++) {
    const ay = Math.floor((py / (destHeight - 1)) * (alphaSource.height - 1));
    for (let px = 0; px < destWidth; px++) {
      const ax = Math.floor((px / (destWidth - 1)) * (alphaSource.width - 1));
      out[py * destWidth + px] =
        alphaSource.data[(ay * alphaSource.width + ax) * 4 + 3];
    }
  }
  return out;
}

/** Suavização box-blur 3x3 só nos pixels do objeto. */
function suavizarMapaDepth(
  depth: Float32Array,
  alpha: Uint8Array,
  w: number,
  h: number
): Float32Array {
  const out = new Float32Array(depth.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha[i] <= ALFA_LIMITE) {
        out[i] = depth[i];
        continue;
      }
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const ni = ny * w + nx;
          if (alpha[ni] <= ALFA_LIMITE) continue;
          sum += depth[ni];
          count++;
        }
      }
      out[i] = count > 0 ? sum / count : depth[i];
    }
  }
  return out;
}

/** Calcula percentis baixo e alto do mapa de profundidade no foreground. */
function calcularPercentis(
  depth: Float32Array,
  alpha: Uint8Array
): { lo: number; hi: number } {
  let minV = Infinity;
  let maxV = -Infinity;
  let total = 0;
  for (let i = 0; i < depth.length; i++) {
    if (alpha[i] <= ALFA_LIMITE) continue;
    const v = depth[i];
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
    total++;
  }
  if (!isFinite(minV) || !isFinite(maxV) || total === 0) {
    return { lo: 0, hi: 1 };
  }
  const range = maxV - minV || 1;
  const BINS = 512;
  const hist = new Uint32Array(BINS);
  for (let i = 0; i < depth.length; i++) {
    if (alpha[i] <= ALFA_LIMITE) continue;
    const bin = Math.min(BINS - 1, Math.floor(((depth[i] - minV) / range) * BINS));
    hist[bin]++;
  }
  const targetLo = total * PERCENTIL_BAIXO;
  const targetHi = total * PERCENTIL_ALTO;
  let cum = 0;
  let binLo = 0;
  let binHi = BINS - 1;
  for (let i = 0; i < BINS; i++) {
    cum += hist[i];
    if (cum >= targetLo) {
      binLo = i;
      break;
    }
  }
  cum = 0;
  for (let i = 0; i < BINS; i++) {
    cum += hist[i];
    if (cum >= targetHi) {
      binHi = i;
      break;
    }
  }
  return {
    lo: minV + (binLo / BINS) * range,
    hi: minV + ((binHi + 1) / BINS) * range,
  };
}

export function construirMesh3D(
  texturaBitmap: ImageBitmap,
  depthData: Float32Array,
  depthWidth: number,
  depthHeight: number,
  alphaSource: { data: Uint8ClampedArray; width: number; height: number },
  intensidadeInicial: number = INTENSIDADE_PADRAO
): THREE.Mesh {
  // ─── 1) Pré-processamento do mapa de profundidade ──────────────────
  const alphaDepth = reamostrarAlpha(alphaSource, depthWidth, depthHeight);
  const depthSuave = suavizarMapaDepth(depthData, alphaDepth, depthWidth, depthHeight);
  const { lo, hi } = calcularPercentis(depthSuave, alphaDepth);
  const range = hi - lo || 1;

  // Mapa normalizado [0,1] já com clipping de outliers — aumenta muito o contraste.
  const depthNorm = new Float32Array(depthSuave.length);
  for (let i = 0; i < depthSuave.length; i++) {
    if (alphaDepth[i] <= ALFA_LIMITE) {
      depthNorm[i] = 0;
    } else {
      depthNorm[i] = Math.max(0, Math.min(1, (depthSuave[i] - lo) / range));
    }
  }

  // ─── 2) Construção da geometria com VOLUME (frente + costas) ───────
  const segs = RESOLUCAO_MESH;
  const verticesPorFace = (segs + 1) * (segs + 1);
  const totalVertices = verticesPorFace * 2;

  const positions = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);
  const profundidadesPorVertice = new Float32Array(verticesPorFace);
  const alfaPorVertice = new Uint8Array(verticesPorFace);

  for (let py = 0; py <= segs; py++) {
    for (let px = 0; px <= segs; px++) {
      const i = py * (segs + 1) + px;
      const u = px / segs;
      const v = 1 - py / segs;
      const x = (u - 0.5) * 3;
      const y = (v - 0.5) * 3;

      // Amostra profundidade e alfa
      const dx = Math.min(depthWidth - 1, Math.floor(u * (depthWidth - 1)));
      const dy = Math.min(depthHeight - 1, Math.floor((1 - v) * (depthHeight - 1)));
      const di = dy * depthWidth + dx;
      const z01 = depthNorm[di];
      const a = alphaDepth[di];

      profundidadesPorVertice[i] = z01;
      alfaPorVertice[i] = a;

      const z = a > ALFA_LIMITE ? z01 * intensidadeInicial : 0;

      // Vértice da FRENTE (Z positivo)
      positions[i * 3 + 0] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      uvs[i * 2 + 0] = u;
      uvs[i * 2 + 1] = v;

      // Vértice das COSTAS (Z negativo, mais raso)
      const j = verticesPorFace + i;
      positions[j * 3 + 0] = x;
      positions[j * 3 + 1] = y;
      positions[j * 3 + 2] = -z * FATOR_COSTAS;
      uvs[j * 2 + 0] = u;
      uvs[j * 2 + 1] = v;
    }
  }

  // Índices: triângulos da frente (CCW) + triângulos das costas (CW invertido)
  const indices: number[] = [];
  const isOpaco = (idx: number) => alfaPorVertice[idx] > ALFA_LIMITE;

  for (let py = 0; py < segs; py++) {
    for (let px = 0; px < segs; px++) {
      const a = py * (segs + 1) + px;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      // Só desenha o quad se pelo menos um vértice for opaco — evita
      // render desnecessário do background totalmente transparente.
      if (!(isOpaco(a) || isOpaco(b) || isOpaco(c) || isOpaco(d))) continue;
      // Frente
      indices.push(a, c, b, b, c, d);
      // Costas (vértices deslocados em +verticesPorFace, ordem invertida)
      const A = a + verticesPorFace;
      const B = b + verticesPorFace;
      const C = c + verticesPorFace;
      const D = d + verticesPorFace;
      indices.push(A, B, C, B, D, C);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  geometry.userData["depthForge"] = {
    profundidades: profundidadesPorVertice,
    alfa: alfaPorVertice,
    intensidade: intensidadeInicial,
    verticesPorFace,
    fatorCostas: FATOR_COSTAS,
    alfaLimite: ALFA_LIMITE,
  };

  // ─── 3) Texturas ───────────────────────────────────────────────────
  const texture = new THREE.CanvasTexture(texturaBitmap as any);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const roughnessCanvas = document.createElement("canvas");
  roughnessCanvas.width = depthWidth;
  roughnessCanvas.height = depthHeight;
  const rCtx = roughnessCanvas.getContext("2d")!;
  const rImgData = rCtx.createImageData(depthWidth, depthHeight);
  for (let i = 0; i < depthNorm.length; i++) {
    const opaco = alphaDepth[i] > ALFA_LIMITE;
    const v = opaco ? Math.floor((1 - depthNorm[i]) * 180 + 40) : 220;
    rImgData.data[i * 4] = v;
    rImgData.data[i * 4 + 1] = v;
    rImgData.data[i * 4 + 2] = v;
    rImgData.data[i * 4 + 3] = 255;
  }
  rCtx.putImageData(rImgData, 0, 0);
  const roughnessTexture = new THREE.CanvasTexture(roughnessCanvas);

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughnessMap: roughnessTexture,
    roughness: 0.75,
    metalness: 0.05,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.5,
  });

  return new THREE.Mesh(geometry, material);
}

/**
 * Reaplica a intensidade do relevo num mesh já gerado, sem reprocessar a IA.
 * Atualiza tanto a face frontal quanto as costas espelhadas.
 */
export function aplicarIntensidade(mesh: THREE.Mesh, intensidade: number): void {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const data = geometry.userData["depthForge"] as
    | {
        profundidades: Float32Array;
        alfa: Uint8Array;
        intensidade: number;
        verticesPorFace: number;
        fatorCostas: number;
        alfaLimite: number;
      }
    | undefined;
  if (!data) return;

  const posicoes = geometry.attributes.position as THREE.BufferAttribute;
  const { profundidades, alfa, verticesPorFace, fatorCostas, alfaLimite } = data;

  for (let i = 0; i < verticesPorFace; i++) {
    const z = alfa[i] > alfaLimite ? profundidades[i] * intensidade : 0;
    posicoes.setZ(i, z);
    posicoes.setZ(verticesPorFace + i, -z * fatorCostas);
  }
  data.intensidade = intensidade;
  posicoes.needsUpdate = true;
  geometry.computeVertexNormals();
}
