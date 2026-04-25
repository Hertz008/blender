import { useState, useRef, useCallback, useEffect } from "react";
import { removerFundo } from "../services/backgroundRemoval";
import { construirMesh3D } from "../services/meshBuilder";
import { gerarModelo3DOnline } from "../services/image3DOnline";
import * as THREE from "three";

export type Status = "idle" | "processando" | "concluido" | "erro";
export type ModoConversao = "local" | "online";

export interface ConversionHistoryItem {
  id: string;
  thumbnailDataURL: string;
  createdAt: number;
}

export function useConversion() {
  const [status, setStatus] = useState<Status>("idle");
  const [progresso, setProgresso] = useState({ msg: "", pct: 0, etapa: 0 });
  const [mesh, setMesh] = useState<THREE.Object3D | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [modo, setModo] = useState<ModoConversao>("local");
  const workerRef = useRef<Worker | null>(null);

  // Expose detection helpers
  useEffect(() => {
    if (typeof WebAssembly === "undefined") {
      setErro("Seu browser não suporta WebAssembly. Use Chrome 90+ ou Firefox 90+.");
      setStatus("erro");
    }
  }, []);

  const saveToHistory = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 256;
        const scaleSize = MAX_WIDTH / img.width;
        canvas.width = MAX_WIDTH;
        canvas.height = img.height * scaleSize;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataURL = canvas.toDataURL("image/jpeg", 0.8);
        
        try {
          const historyRaw = localStorage.getItem("depthforge_history");
          const history: ConversionHistoryItem[] = historyRaw ? JSON.parse(historyRaw) : [];
          const newItem: ConversionHistoryItem = {
            id: Date.now().toString(),
            thumbnailDataURL: dataURL,
            createdAt: Date.now(),
          };
          const updatedHistory = [newItem, ...history].slice(0, 8);
          localStorage.setItem("depthforge_history", JSON.stringify(updatedHistory));
          window.dispatchEvent(new Event("depthforge_history_updated"));
        } catch (e) {
          console.error("Failed to save history", e);
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const converter = useCallback(async (file: File) => {
    if (typeof WebAssembly === "undefined") return; // Early exit if WASM is not supported

    setStatus("processando");
    setErro(null);

    // 1. Validate file
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErro("Formato inválido. Use JPG, PNG ou WEBP.");
      setStatus("erro");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErro("Arquivo muito grande. O limite é 10MB.");
      setStatus("erro");
      return;
    }
    
    // Check image dimensions
    try {
      const dim = await new Promise<{w: number, h: number}>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve({w: img.width, h: img.height}); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(); };
        img.src = url;
      });
      if (dim.w < 200 || dim.h < 200) {
        setErro("Imagem muito pequena. O tamanho mínimo é 200x200px.");
        setStatus("erro");
        return;
      }
    } catch {
      setErro("Falha ao ler a imagem.");
      setStatus("erro");
      return;
    }

    const tempoLimite = modo === "online" ? 360000 : 120000; // online pode demorar mais
    const timeoutId = setTimeout(() => {
      workerRef.current?.terminate();
      workerRef.current = null;
      setErro(
        modo === "online"
          ? "O serviço de IA online está demorando demais. Tente novamente ou volte pro modo local."
          : "A análise demorou muito. Tente com uma imagem menor ou mais simples."
      );
      setStatus("erro");
    }, tempoLimite);

    try {
      // ─── MODO ONLINE: reconstrução 3D real via Hunyuan3D-2 ───
      if (modo === "online") {
        try {
          const objeto = await gerarModelo3DOnline(file, ({ msg, pct }) =>
            setProgresso({ msg, pct, etapa: 2 })
          );
          setMesh(objeto);
          setProgresso({ msg: "Modelo 3D pronto!", pct: 100, etapa: 4 });
          setStatus("concluido");
          saveToHistory(file);
          clearTimeout(timeoutId);
          return;
        } catch (errOnline: any) {
          // Fallback automático pro modo local se o serviço falhar
          setProgresso({
            msg: "Serviço online indisponível, voltando pro modo local...",
            pct: 5,
            etapa: 1,
          });
        }
      }

      // FASE 1: remover fundo
      setProgresso({ msg: "Removendo fundo...", pct: 5, etapa: 1 });
      const { blob, imageData, width, height } = await removerFundo(
        file,
        (msg, pct) => setProgresso({ msg, pct, etapa: 1 })
      );

      const texturaBitmap = await createImageBitmap(blob);

      // FASE 2: estimativa de profundidade via Web Worker
      setProgresso({ msg: "Iniciando análise 3D...", pct: 20, etapa: 2 });

      if (typeof Worker === "undefined") {
        console.warn("Web Worker não suportado. A conversão pode ser lenta.");
      }

      // Guardamos uma cópia do canal alfa antes de transferir o buffer pro
      // worker, senão o ArrayBuffer fica destacado e não conseguimos mais
      // ler os pixels para mascarar o mesh.
      const alfaCopia = new Uint8ClampedArray(imageData.data);
      const alfaWidth = imageData.width;
      const alfaHeight = imageData.height;

      const depthResult = await new Promise<{
        depthData: Float32Array;
        depthWidth: number;
        depthHeight: number;
      }>((resolve, reject) => {
        if (!workerRef.current) {
          workerRef.current = new Worker(
            new URL("../workers/depthWorker.ts", import.meta.url),
            { type: "module" }
          );
        }
        workerRef.current.onmessage = (e) => {
          const { type, msg, pct, depthData, depthWidth, depthHeight, message } = e.data;
          if (type === "progress") {
            setProgresso({ msg, pct: 20 + pct * 0.5, etapa: 2 });
          } else if (type === "done") {
            resolve({
              depthData: new Float32Array(depthData),
              depthWidth,
              depthHeight,
            });
          } else if (type === "error") {
            reject(new Error(message));
          }
        };
        workerRef.current.onerror = (e) => reject(new Error(e.message));
        workerRef.current.postMessage(
          { imageData: imageData.data.buffer, width, height },
          [imageData.data.buffer]
        );
      });

      // FASE 3 + 4: construir mesh com textura
      setProgresso({ msg: "Construindo geometria 3D...", pct: 75, etapa: 3 });
      const meshGerado: THREE.Object3D = construirMesh3D(
        texturaBitmap,
        depthResult.depthData,
        depthResult.depthWidth,
        depthResult.depthHeight,
        { data: alfaCopia, width: alfaWidth, height: alfaHeight }
      );

      setProgresso({ msg: "Aplicando texturas e iluminação...", pct: 90, etapa: 4 });
      await new Promise(r => setTimeout(r, 300)); 

      setMesh(meshGerado);
      setProgresso({ msg: "Modelo pronto!", pct: 100, etapa: 4 });
      setStatus("concluido");
      saveToHistory(file);

    } catch (err: any) {
      setErro(err.message || "Erro desconhecido no processamento.");
      setStatus("erro");
    } finally {
      clearTimeout(timeoutId);
    }
  }, [modo]);

  const resetar = useCallback(() => {
    setStatus("idle");
    setMesh(null);
    setErro(null);
    setProgresso({ msg: "", pct: 0, etapa: 0 });
  }, []);

  return { status, progresso, mesh, erro, converter, resetar, modo, setModo };
}
