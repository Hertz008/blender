import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { UploadZone } from "@/components/UploadZone";
import { ProcessingPipeline } from "@/components/ProcessingPipeline";
import { ModelViewer3D } from "@/components/ModelViewer3D";
import { DownloadButton } from "@/components/DownloadButton";
import { HistoryGrid } from "@/components/HistoryGrid";
import { useConversion } from "@/hooks/useConversion";
import { AlertCircle, RotateCcw, Sparkles, Zap } from "lucide-react";

export default function Home() {
  const { status, progresso, mesh, erro, converter, resetar, modo, setModo } = useConversion();
  const [webGlSupported, setWebGlSupported] = useState(true);

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      if (!gl) setWebGlSupported(false);
    } catch {
      setWebGlSupported(false);
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground overflow-x-hidden selection:bg-primary/30">
      <Navbar />

      <main className="flex-1 w-full max-w-screen-2xl mx-auto flex flex-col items-center">
        {!webGlSupported && (
          <div className="w-full max-w-2xl mx-auto mt-8 px-6">
            <div className="card-glass p-4 border-destructive/50 bg-destructive/10 flex items-start gap-3">
              <AlertCircle className="text-destructive shrink-0 mt-0.5" />
              <p className="text-sm text-destructive-foreground">
                Seu dispositivo não suporta renderização 3D (WebGL). Tente no Chrome em um computador.
              </p>
            </div>
          </div>
        )}

        <HeroSection />

        <div className="w-full min-h-[400px] flex flex-col items-center justify-center mb-16 relative">
          <AnimatePresence mode="wait">
            {status === "idle" && (
              <motion.div
                key="upload"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="w-full flex flex-col items-center gap-6"
              >
                <div className="card-glass p-1.5 inline-flex items-center gap-1 rounded-full">
                  <button
                    onClick={() => setModo("local")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                      modo === "local"
                        ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    aria-pressed={modo === "local"}
                  >
                    <Zap size={16} />
                    Modo Rápido (offline)
                  </button>
                  <button
                    onClick={() => setModo("online")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                      modo === "online"
                        ? "bg-cyan-500 text-white shadow-lg shadow-cyan-500/30"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    aria-pressed={modo === "online"}
                  >
                    <Sparkles size={16} />
                    Modo IA Real (online)
                  </button>
                </div>

                <p className="text-xs text-muted-foreground max-w-md text-center -mt-2">
                  {modo === "local"
                    ? "Relevo 3D instantâneo no seu navegador. Privado e sempre disponível."
                    : "Reconstrução 3D real com IA Hunyuan3D-2 (Tencent). Gratuito, mas pode demorar 1-3 min e depende do servidor da Hugging Face."}
                </p>

                <UploadZone onFileSelect={converter} />
              </motion.div>
            )}

            {status === "processando" && (
              <ProcessingPipeline key="processing" progresso={progresso} />
            )}

            {status === "concluido" && mesh && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-5xl mx-auto px-6 flex flex-col items-center gap-6"
              >
                <ModelViewer3D mesh={mesh} />
                
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
                  <DownloadButton mesh={mesh} />
                  <button
                    onClick={resetar}
                    className="flex items-center justify-center gap-2 py-3 px-6 rounded-full font-medium border border-border hover:bg-muted/50 transition-colors w-full sm:w-auto text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw size={18} />
                    <span>Nova Conversão</span>
                  </button>
                </div>
              </motion.div>
            )}

            {status === "erro" && (
              <motion.div
                key="error"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-2xl mx-auto px-6"
              >
                <div className="card-glass border-destructive/50 p-8 sm:p-12 flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-6">
                    <AlertCircle size={32} />
                  </div>
                  <h3 className="font-display text-xl font-semibold mb-2">Ops, algo deu errado</h3>
                  <p className="text-muted-foreground mb-8 max-w-md">{erro || "Ocorreu um erro desconhecido durante o processamento."}</p>
                  
                  <button
                    onClick={resetar}
                    className="flex items-center justify-center gap-2 py-3 px-8 rounded-full font-medium border border-border hover:bg-muted/50 transition-colors text-foreground"
                  >
                    <RotateCcw size={18} />
                    <span>Tentar Novamente</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <HistoryGrid />
      </main>
    </div>
  );
}
