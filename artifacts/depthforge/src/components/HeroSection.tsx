import { motion } from "framer-motion";

export function HeroSection() {
  return (
    <div className="relative pt-24 pb-12 px-6 sm:px-12 text-center overflow-hidden">
      <div className="absolute inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.15)_0%,transparent_70%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-w-3xl mx-auto"
      >
        <h1 className="font-display font-bold text-4xl sm:text-6xl text-foreground mb-6 leading-tight">
          Transforme qualquer foto em <span className="text-gradient">modelo 3D</span>
        </h1>
        <p className="text-lg sm:text-xl text-muted-foreground mb-8">
          A mágica acontece 100% localmente no seu browser. Nenhuma API externa, nenhum servidor de terceiros. Apenas IA pura rodando na sua máquina.
        </p>
      </motion.div>
    </div>
  );
}
