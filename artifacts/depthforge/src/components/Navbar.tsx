import { Link } from "wouter";

export function Navbar() {
  return (
    <nav className="w-full py-6 px-6 sm:px-12 flex justify-between items-center border-b border-white/5 bg-background/80 backdrop-blur-md sticky top-0 z-50">
      <Link href="/" className="font-display font-bold text-2xl tracking-tight text-gradient">
        DepthForge
      </Link>
      <div className="hidden sm:flex gap-6 text-sm font-medium text-muted-foreground">
        <a href="#como-funciona" className="hover:text-foreground transition-colors">Como funciona</a>
        <a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-foreground transition-colors">GitHub</a>
      </div>
    </nav>
  );
}
