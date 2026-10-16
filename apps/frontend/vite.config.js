import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173
    },
    preview: {
        port: 4173
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes("node_modules/maplibre-gl")) {
                        return "maplibre";
                    }
                    if (id.includes("node_modules/react") || id.includes("node_modules/scheduler")) {
                        return "react-vendor";
                    }
                    if (id.includes("node_modules/@tanstack") || id.includes("node_modules/zustand")) {
                        return "data-vendor";
                    }
                    if (id.includes("node_modules/lucide-react")) {
                        return "icons";
                    }
                    return undefined;
                }
            }
        }
    }
});
