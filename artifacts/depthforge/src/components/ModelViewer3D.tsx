import { useState, useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Environment, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { Maximize2, Minimize2, Mountain, RotateCcw } from "lucide-react";
import { aplicarIntensidade, INTENSIDADE_PADRAO } from "@/services/meshBuilder";

function MeshScene({ mesh }: { mesh: THREE.Object3D }) {
  const { scene } = useThree();
  useEffect(() => {
    scene.add(mesh);
    return () => { scene.remove(mesh); };
  }, [mesh, scene]);
  return null;
}

interface ModelViewer3DProps {
  mesh: THREE.Object3D;
}

function ehMeshDepthForge(obj: THREE.Object3D): obj is THREE.Mesh {
  return (obj as THREE.Mesh).isMesh === true &&
    !!((obj as THREE.Mesh).geometry as THREE.BufferGeometry)?.userData?.["depthForge"];
}

export function ModelViewer3D({ mesh }: ModelViewer3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const ehOnline = mesh.userData?.["depthForgeOnline"] === true;
  const meshRelevo = ehMeshDepthForge(mesh) ? (mesh as THREE.Mesh) : null;
  const [intensidade, setIntensidade] = useState<number>(() => {
    if (!meshRelevo) return INTENSIDADE_PADRAO;
    const data = (meshRelevo.geometry as THREE.BufferGeometry).userData?.["depthForge"] as
      | { intensidade: number }
      | undefined;
    return data?.intensidade ?? INTENSIDADE_PADRAO;
  });

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch((err) => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  // Sincroniza o estado da intensidade quando o mesh muda (nova conversão)
  useEffect(() => {
    if (!meshRelevo) return;
    const data = (meshRelevo.geometry as THREE.BufferGeometry).userData?.["depthForge"] as
      | { intensidade: number }
      | undefined;
    setIntensidade(data?.intensidade ?? INTENSIDADE_PADRAO);
  }, [mesh, meshRelevo]);

  const handleIntensityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!meshRelevo) return;
    const value = parseFloat(e.target.value);
    setIntensidade(value);
    aplicarIntensidade(meshRelevo, value);
  };

  const resetIntensity = () => {
    if (!meshRelevo) return;
    setIntensidade(INTENSIDADE_PADRAO);
    aplicarIntensidade(meshRelevo, INTENSIDADE_PADRAO);
  };

  return (
    <div ref={containerRef} className="relative w-full h-[70vh] min-h-[500px] bg-background border border-border rounded-xl overflow-hidden shadow-2xl">
      <button
        onClick={toggleFullscreen}
        className="absolute top-4 right-4 z-10 p-2 bg-background/50 hover:bg-background/80 backdrop-blur-md rounded-lg text-muted-foreground hover:text-foreground transition-colors"
        title={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
      >
        {fullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
      </button>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(420px,calc(100%-2rem))]">
        {meshRelevo ? (
          <div className="card-glass px-4 py-3 flex items-center gap-3">
            <div className="flex items-center gap-2 text-muted-foreground shrink-0">
              <Mountain size={16} className="text-primary" />
              <span className="text-xs font-medium uppercase tracking-wider hidden sm:inline">
                Relevo
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={3}
              step={0.05}
              value={intensidade}
              onChange={handleIntensityChange}
              className="depth-slider flex-1"
              aria-label="Intensidade do relevo"
            />

            <span className="text-xs font-mono text-foreground w-10 text-right tabular-nums">
              {intensidade.toFixed(2)}x
            </span>

            <button
              onClick={resetIntensity}
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors shrink-0"
              title="Restaurar relevo padrão"
              aria-label="Restaurar relevo padrão"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        ) : ehOnline ? (
          <div className="card-glass px-4 py-2 flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-xs font-medium text-cyan-300 uppercase tracking-wider">
              Modelo 3D real • IA Hunyuan3D-2
            </span>
          </div>
        ) : null}
      </div>

      <Canvas camera={{ position: [0, 0, 4], fov: 45 }} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={["#0A0A0F"]} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 5, 5]} intensity={1} color="#7C3AED" />
        <directionalLight position={[-5, -5, -5]} intensity={1} color="#06B6D4" />
        
        <MeshScene mesh={mesh} />
        
        <ContactShadows position={[0, -1.5, 0]} opacity={0.4} scale={10} blur={2} far={4} />
        <Environment preset="studio" />
        <OrbitControls 
          autoRotate={autoRotate}
          autoRotateSpeed={0.8}
          onStart={() => setAutoRotate(false)}
          enableDamping
          dampingFactor={0.05}
        />
      </Canvas>
    </div>
  );
}
