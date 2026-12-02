// Split an unminified Rolldown/esbuild bundle at its `// <source path>` region
// comments, recreating the original source tree so REA sees one file per module.
// Usage: node split-by-path-comments.mjs <bundle.mjs> <out-dir> [--first-party-only]
// Third-party pnpm store paths are shortened to node_modules/<pkg>/<file>.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const [bundle, outDir, flag] = process.argv.slice(2);
const lines = readFileSync(bundle, "utf8").split("\n");
const marker = /^\/\/ (\S+\.(?:[cm]?[jt]sx?|json))$/;
const index = [];
let current = { path: "_prelude.mjs", start: 1, body: [] };
const flush = () => {
  if (!current.body.length) return;
  const thirdParty = current.path.includes("node_modules/");
  if (flag === "--first-party-only" && (thirdParty || current.path === "_prelude.mjs")) return;
  let rel = thirdParty ? "node_modules/" + current.path.split("node_modules/").at(-1) : current.path.replace(/^(\.\.\/)+/, "");
  rel = normalize(rel.replace(/\0/g, "")).replace(/^(\.\.(\/|$))+/, "");
  if (!/\.m?js$/.test(rel)) rel += ".mjs";
  const file = join(outDir, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `// rea-split: "${current.path}" bundle-lines ${current.start}-${current.start + current.body.length - 1}\n${current.body.join("\n")}\n`);
  index.push({ file: rel, source: current.path, startLine: current.start, lines: current.body.length });
};
lines.forEach((line, i) => {
  const m = marker.exec(line);
  if (m) { flush(); current = { path: m[1], start: i + 1, body: [] }; }
  current.body.push(line);
});
flush();
writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 1));
console.log(`wrote ${index.length} modules to ${outDir}`);
