import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, Image as ImageIcon } from "lucide-react";
import { motion } from "framer-motion";

interface UploadZoneProps {
  onFileSelect: (file: File) => void;
}

export function UploadZone({ onFileSelect }: UploadZoneProps) {
  const [preview, setPreview] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      const url = URL.createObjectURL(file);
      setPreview(url);
      // Brief delay to show preview before starting
      setTimeout(() => {
        onFileSelect(file);
      }, 800);
    }
  }, [onFileSelect]);

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': [],
      'image/png': [],
      'image/webp': []
    },
    maxSize: 10 * 1024 * 1024,
    multiple: false
  });

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="w-full max-w-2xl mx-auto px-6"
    >
      <div
        {...getRootProps()}
        className={`card-glass p-12 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center min-h-[300px] ${
          isDragActive ? 'border-primary bg-primary/5' : ''
        } ${isDragReject ? 'border-destructive bg-destructive/5' : ''}`}
      >
        <input {...getInputProps()} />
        
        {preview ? (
          <div className="relative w-48 h-48 rounded-xl overflow-hidden shadow-2xl">
            <img src={preview} alt="Preview" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-background/50 flex items-center justify-center backdrop-blur-sm">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          </div>
        ) : (
          <>
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 text-primary">
              <UploadCloud size={32} />
            </div>
            <h3 className="font-display text-xl font-semibold mb-2">Arraste sua foto para cá</h3>
            <p className="text-muted-foreground mb-6">ou clique para selecionar do seu computador</p>
            
            <div className="flex items-center gap-4 text-xs text-muted-foreground/70">
              <div className="flex items-center gap-1"><ImageIcon size={14} /> JPG, PNG, WEBP</div>
              <div className="w-1 h-1 rounded-full bg-border" />
              <div>Máx 10MB</div>
              <div className="w-1 h-1 rounded-full bg-border" />
              <div>Min 200x200px</div>
            </div>

            <button className="btn-primary mt-8 px-8 py-3 rounded-full font-medium">
              Enviar foto
            </button>
          </>
        )}
      </div>
    </motion.div>
  );
}
