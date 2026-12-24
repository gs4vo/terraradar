import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = { "/api": process.env.API_PROXY ?? "http://localhost:3000" };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: api },
  preview: { port: 4173, proxy: api },
  build: { target: "es2022", chunkSizeWarningLimit: 1200 }
});
