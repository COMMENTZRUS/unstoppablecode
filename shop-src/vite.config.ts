import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import fs from "fs";
import path from "path";

function emitEbooksEntryPlugin(): Plugin {
  return {
    name: "emit-ebooks-entry",
    closeBundle() {
      const shopHtmlPath = path.resolve(__dirname, "../shop/index.html");
      const ebooksDir = path.resolve(__dirname, "../ebooks");
      const ebooksHtmlPath = path.join(ebooksDir, "index.html");
      if (!fs.existsSync(shopHtmlPath)) return;

      const shopHtml = fs.readFileSync(shopHtmlPath, "utf8");
      const ebooksHtml = shopHtml
        .replace(
          /<title>[\s\S]*?<\/title>/,
          "<title>E-Books — Unstoppable Code Books &amp; Direct PDFs</title>",
        )
        .replace(
          /<meta name="description" content="[^"]*"\s*\/>/,
          '<meta name="description" content="Official Unstoppable Code E-Books — Crooked Boomers, Crooked Lawyers, and Infinite Greed (instant direct PDF download). Pay with Card or USDC." />',
        );

      fs.mkdirSync(ebooksDir, { recursive: true });
      fs.writeFileSync(ebooksHtmlPath, ebooksHtml, "utf8");
    },
  };
}

export default defineConfig({
  base: "/shop/",
  plugins: [
    react(),
    nodePolyfills({
      include: ["buffer", "process", "stream", "crypto"],
      globals: { Buffer: true, global: true, process: true },
    }),
    emitEbooksEntryPlugin(),
  ],
  build: {
    outDir: path.resolve(__dirname, "../shop"),
    emptyOutDir: true,
    sourcemap: false,
  },
});
