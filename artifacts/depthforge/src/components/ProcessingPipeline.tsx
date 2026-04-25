import { motion } from "framer-motion";
import { Scissors, Brain, Box, Sparkles } from "lucide-react";

interface ProcessingPipelineProps {
  progresso: { msg: string; pct: number; etapa: number };
}

export function ProcessingPipeline({ progresso }: ProcessingPipelineProps) {
  const stages = [
    { id: 1, name: "Remoção de Fundo", icon: Scissors },
    { id: 2, name: "IA: Profundidade", icon: Brain },
    { id: 3, name: "Geometria 3D", icon: Box },
    { id: 4, name: "Texturização", icon: Sparkles },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="w-full max-w-2xl mx-auto px-6"
    >
      <div className="card-glass p-8 sm:p-12">
        <h3 className="font-display text-2xl font-semibold text-center mb-8">Processando a magia...</h3>
        
        <div className="flex justify-between relative mb-12">
          <div className="absolute top-1/2 left-0 w-full h-1 bg-border -translate-y-1/2 rounded-full overflow-hidden">
            <motion.div 
              className="h-full bg-gradient-to-r from-primary to-cyan-500"
              initial={{ width: "0%" }}
              animate={{ width: `${(progresso.etapa / 4) * 100}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
          
          {stages.map((stage) => {
            const Icon = stage.icon;
            const isActive = progresso.etapa >= stage.id;
            const isCurrent = progresso.etapa === stage.id;
            
            return (
              <div key={stage.id} className="relative z-10 flex flex-col items-center">
                <motion.div 
                  className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-colors duration-500 ${
                    isActive ? "bg-background border-primary text-primary" : "bg-background border-border text-muted-foreground"
                  }`}
                  animate={isCurrent ? { scale: [1, 1.1, 1], boxShadow: "0 0 15px rgba(124,58,237,0.5)" } : { scale: 1 }}
                  transition={{ repeat: isCurrent ? Infinity : 0, duration: 2 }}
                >
                  <Icon size={20} />
                </motion.div>
                <div className="absolute top-14 w-24 text-center">
                  <span className={`text-xs font-medium ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                    {stage.name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-16 text-center">
          <div className="h-2 w-full bg-background rounded-full overflow-hidden border border-border mb-4">
            <motion.div 
              className="h-full bg-primary"
              initial={{ width: "0%" }}
              animate={{ width: `${progresso.pct}%` }}
              transition={{ ease: "easeOut" }}
            />
          </div>
          <p className="text-sm text-muted-foreground font-mono">{progresso.msg}</p>
        </div>
      </div>
    </motion.div>
  );
}
