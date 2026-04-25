import * as THREE from "three";

export const INTENSIDADE_PADRAO = 1.5;
const ALFA_LIMITE = 64;
const RESOLUCAO_MESH = 240;
const PERCENTIL_BAIXO = 0.02;
const PERCENTIL_ALTO = 0.98;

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
      if (alpha[i] <= ALFA_LIMITE) { out[i] = depth[i]; continue; }
      let sum = 0; let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy; if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx; if (nx < 0 || nx >= w) continue;
          const ni = ny * w + nx;
          if (alpha[ni] <= ALFA_LIMITE) continue;
          sum += depth[ni]; count++;
        }
      }
      out[i] = count > 0 ? sum / count : depth[i];
    }
  }
  return out;
}

function calcularPercentis(
  depth: Float32Array,
  alpha: Uint8Array
): { lo: number; hi: number } {
  let minV = Infinity, maxV = -Infinity, total = 0;
  for (let i = 0; i < depth.length; i++) {
    if (alpha[i] <= ALFA_LIMITE) continue;
    const v = depth[i];
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
    total++;
  }
  if (!isFinite(minV) || !isFinite(maxV) || total === 0) return { lo: 0, hi: 1 };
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
  let cum = 0, binLo = 0, binHi = BINS - 1;
  for (let i = 0; i < BINS; i++) { cum += hist[i]; if (cum >= targetLo) { binLo = i; break; } }
  cum = 0;
  for (let i = 0; i < BINS; i++) { cum += hist[i]; if (cum >= targetHi) { binHi = i; break; } }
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
  const alphaDepth = reamostrarAlpha(alphaSource, depthWidth, depthHeight);
  const depthSuave = suavizarMapaDepth(depthData, alphaDepth, depthWidth, depthHeight);
  const { lo, hi } = calcularPercentis(depthSuave, alphaDepth);
  const range = hi - lo || 1;

  const depthNorm = new Float32Array(depthSuave.length);
  for (let i = 0; i < depthSuave.length; i++) {
    if (alphaDepth[i] <= ALFA_LIMITE) depthNorm[i] = 0;
    else depthNorm[i] = Math.max(0, Math.min(1, (depthSuave[i] - lo) / range));
  }

  // Plane simples — relief 2.5D, sem volume falso atrás.
  const geometry = new THREE.PlaneGeometry(3, 3, RESOLUCAO_MESH, RESOLUCAO_MESH);
  const posicoes = geometry.attributes.position;
  const uv = geometry.attributes.uv;

  const profundidadesPorVertice = new Float32Array(posicoes.count);
  const alfaPorVertice = new Uint8Array(posicoes.count);

  for (let i = 0; i < posicoes.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const px = Math.min(depthWidth - 1, Math.floor(u * (depthWidth - 1)));
    const py = Math.min(depthHeight - 1, Math.floor((1 - v) * (depthHeight - 1)));
    const di = py * depthWidth + px;
    const z01 = depthNorm[di];
    const a = alphaDepth[di];
    profundidadesPorVertice[i] = z01;
    alfaPorVertice[i] = a;
    posicoes.setZ(i, a > ALFA_LIMITE ? z01 * intensidadeInicial : 0);
  }
  (posicoes as THREE.BufferAttribute).needsUpdate = true;
  geometry.computeVertexNormals();

  geometry.userData["depthForge"] = {
    profundidades: profundidadesPorVertice,
    alfa: alfaPorVertice,
    intensidade: intensidadeInicial,
    alfaLimite: ALFA_LIMITE,
  };

  const texture = new THREE.CanvasTexture(texturaBitmap as any);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    alphaTest: 0.5,
    transparent: false,
    roughness: 0.75,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  return new THREE.Mesh(geometry, material);
}

export function aplicarIntensidade(mesh: THREE.Mesh, intensidade: number): void {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const data = geometry.userData["depthForge"] as
    | { profundidades: Float32Array; alfa: Uint8Array; intensidade: number; alfaLimite: number }
    | undefined;
  if (!data) return;
  const posicoes = geometry.attributes.position as THREE.BufferAttribute;
  const { profundidades, alfa, alfaLimite } = data;
  for (let i = 0; i < posicoes.count; i++) {
    posicoes.setZ(i, alfa[i] > alfaLimite ? profundidades[i] * intensidade : 0);
  }
  data.intensidade = intensidade;
  posicoes.needsUpdate = true;
  geometry.computeVertexNormals();
}
