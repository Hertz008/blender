import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { motion } from "framer-motion";
import type { ConversionHistoryItem } from "@/hooks/useConversion";

export function HistoryGrid() {
  const [history, setHistory] = useState<ConversionHistoryItem[]>([]);

  const loadHistory = () => {
    try {
      const stored = localStorage.getItem("depthforge_history");
      if (stored) {
        setHistory(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to load history", e);
    }
  };

  useEffect(() => {
    loadHistory();
    window.addEventListener("depthforge_history_updated", loadHistory);
    return () => window.removeEventListener("depthforge_history_updated", loadHistory);
  }, []);

  return (
    <div className="w-full max-w-5xl mx-auto px-6 py-16">
      <div className="flex items-center gap-2 mb-8">
        <Clock className="text-primary" size={24} />
        <h2 className="font-display text-2xl font-semibold">Conversões Recentes</h2>
      </div>

      {history.length === 0 ? (
        <div className="card-glass p-12 text-center text-muted-foreground border-dashed border-border/50">
          <p>Nenhuma conversão recente.</p>
          <p className="text-sm mt-2 opacity-70">Os modelos que você gerar aparecerão aqui.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {history.map((item, i) => (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              key={item.id}
              className="card-glass overflow-hidden group aspect-square relative"
            >
              <img 
                src={item.thumbnailDataURL} 
                alt="Thumbnail" 
                className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
              />
              <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-background/90 to-transparent">
                <p className="text-xs text-muted-foreground font-mono">
                  {new Date(item.createdAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
