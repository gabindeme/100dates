import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // Rarely change, so browsers can keep them from one deployment to the next
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          vendor: ["axios", "i18next", "react-i18next", "socket.io-client", "sonner", "tailwind-merge"],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
