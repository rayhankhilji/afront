// Copy Aside's bundled Agent Manager extension and load shim.js before its own code,
// so the UI runs in stock Chromium (which lacks the private chrome.aside* APIs).
// Usage: node prepare-ext.mjs "<Aside Framework.framework>/Versions/<v>/Libraries/AsideAgentManager" <out-dir>
import { cpSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [src, out] = process.argv.slice(2);
if (!src || !out) throw new Error("usage: node prepare-ext.mjs <AsideAgentManager-dir> <out-dir>");
cpSync(src, out, { recursive: true });
cpSync(new URL("./shim.js", import.meta.url), join(out, "aside-shim.js"));
for (const f of readdirSync(out).filter((f) => f.endsWith(".html"))) {
  const p = join(out, f);
  writeFileSync(p, readFileSync(p, "utf8").replace(/<head>/i, '<head><script src="/aside-shim.js"></script>'));
}
const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"));
const sw = manifest.background?.service_worker;
if (sw) writeFileSync(join(out, sw), 'import "./aside-shim.js";\n' + readFileSync(join(out, sw), "utf8"));
console.log(`prepared ${out} (service worker: ${sw ?? "none"})`);
