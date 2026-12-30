import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// Only this entry point and the original media belong in the public deployment.
export default defineConfig({
  envDir: false,
  publicDir: false,
  build: { outDir: "dist-viewing/release/public", emptyOutDir: true },
  plugins: [
    {
      name: "public-viewing",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          return html.replace("/src/main.jsx", "/src/public-main.jsx")
            .replace("Discover original videos on StreamSphere, follow creators and save your favorite lessons.",
              "Explore twelve short visual lessons on sound, motion and geometry. Watch for free without an account.")
            .replace("Explore Motion Lab and discover independent video creators.", "Twelve silent lessons about patterns and motion.")
            .replace('<script src="/theme.js"></script>', "")
            .replace('href="/mark.svg"', 'href="./public/mark.svg"');
        },
      },
    },
    tailwindcss(),
  ],
});
