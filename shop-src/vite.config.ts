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
      const ebooksTitle = "E-Books — Unstoppable Code Books &amp; Direct PDFs";
      const ebooksDesc =
        "Official Unstoppable Code E-Books — Crooked Boomers, Crooked Lawyers, and Infinite Greed (free instant PDF download — no card or email required).";

      const ebooksHtml = shopHtml
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${ebooksTitle}</title>`)
        .replace(
          /<meta name="description" content="[^"]*"\s*\/>/,
          `<meta name="description" content="${ebooksDesc}" />`,
        )
        .replace(
          /<link rel="canonical" href="[^"]*"\s*\/>/,
          '<link rel="canonical" href="https://unstoppablecode.com/ebooks/" />',
        )
        .replace(
          /<meta property="og:title" content="[^"]*"\s*\/>/,
          `<meta property="og:title" content="${ebooksTitle}" />`,
        )
        .replace(
          /<meta property="og:description" content="[^"]*"\s*\/>/,
          `<meta property="og:description" content="${ebooksDesc}" />`,
        )
        .replace(
          /<meta property="og:url" content="[^"]*"\s*\/>/,
          '<meta property="og:url" content="https://unstoppablecode.com/ebooks/" />',
        )
        .replace(
          /<meta property="og:image" content="[^"]*"\s*\/>/,
          '<meta property="og:image" content="https://unstoppablecode.com/assets/shop/infinite-greed-ebook.jpg" />',
        )
        .replace(
          /<meta name="twitter:title" content="[^"]*"\s*\/>/,
          `<meta name="twitter:title" content="${ebooksTitle}" />`,
        )
        .replace(
          /<meta name="twitter:description" content="[^"]*"\s*\/>/,
          `<meta name="twitter:description" content="${ebooksDesc}" />`,
        )
        .replace(
          /<meta name="twitter:image" content="[^"]*"\s*\/>/,
          '<meta name="twitter:image" content="https://unstoppablecode.com/assets/shop/infinite-greed-ebook.jpg" />',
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
      include: ["buffer", "process"],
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
