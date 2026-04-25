import { useState, useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Environment, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { Maximize2, Minimize2 } from "lucide-react";

function MeshScene({ mesh }: { mesh: THREE.Mesh }) {
  const { scene } = useThree();
  useEffect(() => {
    scene.add(mesh);
    return () => { scene.remove(mesh); };
  }, [mesh, scene]);
  return null;
}

interface ModelViewer3DProps {
  mesh: THREE.Mesh;
}

export function ModelViewer3D({ mesh }: ModelViewer3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);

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

  return (
    <div ref={containerRef} className="relative w-full h-[70vh] min-h-[500px] bg-background border border-border rounded-xl overflow-hidden shadow-2xl">
      <button
        onClick={toggleFullscreen}
        className="absolute top-4 right-4 z-10 p-2 bg-background/50 hover:bg-background/80 backdrop-blur-md rounded-lg text-muted-foreground hover:text-foreground transition-colors"
        title={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
      >
        {fullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
      </button>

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
