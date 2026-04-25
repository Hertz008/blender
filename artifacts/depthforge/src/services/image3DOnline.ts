import { Client } from "@gradio/client";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * Reconstrução 3D real via Hugging Face Spaces (Hunyuan3D-2 da Tencent).
 *
 * Roda gratuitamente em GPU compartilhada do HF — pode ficar em fila ou
 * voltar 503 quando estiver lotado. O chamador deve fazer fallback pro
 * modo local se isto falhar.
 */
const SPACE_ID = "tencent/Hunyuan3D-2";

export interface OnlineProgress {
  msg: string;
  pct: number;
}

export async function gerarModelo3DOnline(
  file: File,
  onProgress: (p: OnlineProgress) => void
): Promise<THREE.Object3D> {
  onProgress({ msg: "Conectando ao serviço de IA Hunyuan3D-2...", pct: 5 });

  let client: Client;
  try {
    client = await Client.connect(SPACE_ID);
  } catch (e: any) {
    throw new Error(
      "Não foi possível conectar ao serviço de IA online. Tente novamente em alguns minutos ou use o modo local."
    );
  }

  onProgress({ msg: "Enviando imagem pra IA gerar o modelo 3D...", pct: 15 });

  // /generation_all aceita imagem + parâmetros e devolve dois arquivos GLB
  // (sem textura e com textura). A gente quer o segundo.
  const args = {
    caption: "",
    image: file,
    mv_image_front: null,
    mv_image_back: null,
    mv_image_left: null,
    mv_image_right: null,
    steps: 30,
    guidance_scale: 5.5,
    seed: 1234,
    octree_resolution: 256,
    check_box_rembg: true,
    num_chunks: 8000,
    randomize_seed: true,
  };

  let resultado: any;
  try {
    const submission: any = client.submit("/generation_all", args);
    let lastPct = 20;
    for await (const ev of submission) {
      if (ev?.type === "status") {
        if (ev.queue && typeof ev.position === "number") {
          onProgress({
            msg: `Na fila do servidor (posição ${ev.position + 1}). Aguardando GPU...`,
            pct: 18,
          });
        } else if (ev.stage === "pending") {
          onProgress({ msg: "Servidor processando sua imagem na GPU...", pct: 30 });
        } else if (ev.stage === "generating") {
          lastPct = Math.min(85, lastPct + 5);
          onProgress({ msg: "IA gerando o modelo 3D...", pct: lastPct });
        }
      } else if (ev?.type === "data") {
        resultado = ev.data;
      }
    }
  } catch (e: any) {
    throw new Error(
      "O serviço de IA está sobrecarregado no momento (resposta " +
        (e?.message || "desconhecida") +
        "). Tente novamente ou use o modo local."
    );
  }

  if (!resultado || !Array.isArray(resultado)) {
    throw new Error("Resposta inválida do serviço de IA.");
  }

  // Estrutura de retorno do generation_all:
  // [0] = arquivo GLB sem textura, [1] = arquivo GLB com textura
  const glbInfo = resultado[1] || resultado[0];
  const glbUrl: string | undefined = glbInfo?.url || glbInfo?.path;
  if (!glbUrl) {
    throw new Error("Modelo 3D não veio na resposta da IA.");
  }

  onProgress({ msg: "Baixando modelo 3D gerado...", pct: 90 });

  // Se a URL for relativa, monta com o host do space.
  const fullUrl = glbUrl.startsWith("http")
    ? glbUrl
    : `https://${SPACE_ID.replace("/", "-").toLowerCase()}.hf.space/file=${glbUrl}`;

  const resposta = await fetch(fullUrl);
  if (!resposta.ok) {
    throw new Error("Falha ao baixar o modelo 3D gerado.");
  }
  const buffer = await resposta.arrayBuffer();

  onProgress({ msg: "Carregando geometria...", pct: 96 });

  const loader = new GLTFLoader();
  const gltf = await new Promise<any>((res, rej) => {
    loader.parse(buffer, "", res, rej);
  });

  const objeto = gltf.scene as THREE.Object3D;

  // Normaliza tamanho pra caber no viewer (3 unidades como o relevo local).
  const box = new THREE.Box3().setFromObject(objeto);
  const tamanho = new THREE.Vector3();
  box.getSize(tamanho);
  const maxDim = Math.max(tamanho.x, tamanho.y, tamanho.z) || 1;
  const escala = 2.4 / maxDim;
  objeto.scale.setScalar(escala);

  const centro = new THREE.Vector3();
  box.getCenter(centro);
  objeto.position.sub(centro.multiplyScalar(escala));

  // Marca como "online" pro slider de relevo saber que não se aplica.
  objeto.userData["depthForgeOnline"] = true;

  return objeto;
}
