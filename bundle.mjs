import { build } from "esbuild";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const result = await build({
  metafile: true,
  entryPoints: {
    server: "apps/server/main.ts",
    desktop: "apps/desktop/main.ts",
  },
  bundle: true,
  platform: "node",
  external: ["electron"],
  format: "cjs",
  target: "node22",
  outdir: "dist",
  outExtension: { ".js": ".cjs" },
});
// Include copyright notices for the packages that are actually bundled.
const paths = new Set([
  "node_modules/@fontsource/cinzel",
  "node_modules/@fontsource/figtree",
]);
for (const input of Object.keys(result.metafile.inputs)) {
  const root = input.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0];
  if (root) paths.add(root);
}
const notices = [];
for (const dir of [...paths].sort()) {
  const pkg = JSON.parse(readFileSync(dir + "/package.json", "utf8"));
  const names = readdirSync(dir).filter((name) =>
    /^(license|licence|notice|copying)(\.|$)/i.test(name),
  );
  notices.push(
    pkg.name + " " + pkg.version + " · " + pkg.license,
    ...names.map((name) => readFileSync(dir + "/" + name, "utf8")),
  );
}
writeFileSync("dist/web/server-licenses.txt", notices.join("\n\n"));
