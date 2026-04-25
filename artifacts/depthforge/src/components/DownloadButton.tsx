import { Download } from "lucide-react";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

interface DownloadButtonProps {
  mesh: THREE.Object3D;
}

export function DownloadButton({ mesh }: DownloadButtonProps) {
  const downloadGLB = async () => {
    try {
      const exporter = new GLTFExporter();
      const gltf = await new Promise((resolve, reject) => {
        exporter.parse(
          mesh,
          (result) => resolve(result),
          (err) => reject(err),
          { binary: true }
        );
      });
      
      const blob = new Blob([gltf as ArrayBuffer], { type: "model/gltf-binary" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `depthforge-${Date.now()}.glb`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export GLB:", err);
    }
  };

  return (
    <button
      onClick={downloadGLB}
      className="btn-primary flex items-center justify-center gap-2 py-3 px-8 rounded-full font-medium shadow-lg hover:shadow-primary/25 transition-all w-full sm:w-auto"
    >
      <Download size={18} />
      <span>Baixar Modelo (.glb)</span>
    </button>
  );
}
