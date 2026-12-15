import { resolve } from 'node:path';
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build:{
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
      },
    }
  },
  server: {
    port: 5000,
    proxy: {
      "/api/v2.0": "http://localhost:8443",
    },
    allowedHosts: [".oceannavigator.ca"],
  },
});
