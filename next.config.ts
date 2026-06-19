import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Otras opciones de configuración aquí si las tuvieras */
  
  // Mover fuera de 'experimental'
  allowedDevOrigins: ["*.ngrok-free.app", "localhost:3000"],
};

export default nextConfig;