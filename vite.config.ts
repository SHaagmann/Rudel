import { defineConfig } from "vite";
export default defineConfig({
  publicDir: "assets",
  build: {
    outDir: "dist/web",
    target: "es2020",
    license: { fileName: "client-licenses.txt" },
  },
});
