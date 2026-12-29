import { defineConfig } from "vite";
import { version } from "./package.json";
export default defineConfig({
  define: { "import.meta.env.VITE_RUDEL_VERSION": JSON.stringify(version) },
  publicDir: "assets",
  build: {
    outDir: "dist/web",
    target: "es2020",
    license: { fileName: "client-licenses.txt" },
  },
});
