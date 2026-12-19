import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import path from "path";

export default defineConfig({
  base: "/shop/",
  plugins: [
    react(),
    nodePolyfills({
      include: ["buffer", "process", "stream", "crypto"],
      globals: { Buffer: true, global: true, process: true },
    }),
  ],
  build: {
    outDir: path.resolve(__dirname, "../shop"),
    emptyOutDir: true,
    sourcemap: false,
  },
});
