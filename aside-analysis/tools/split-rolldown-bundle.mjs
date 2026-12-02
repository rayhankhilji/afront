// Split a Rolldown/Rollup-style ESM bundle back into per-module files so each
// piece fits REA's per-source analysis limits.
//
// Usage: node split-rolldown-bundle.mjs <bundle.mjs> <out-dir> [rea-repo-root]
//
// Static heuristic (the bundle is parsed, never executed):
//   * Each `init_X = __esmMin(() => {…})` declarator closes ESM module X.
//   * Each `require_X = __commonJSMin(…)` declarator is CommonJS module X.
//   * Several modules can share one `var` statement; declarators without an
//     initializer attach to the next module declarator in that statement.
//   * Top-level functions/classes/vars hoisted since the previous boundary are
//     attributed to the first ESM module in the next boundary statement whose
//     initializer mentions them, otherwise to the first ESM module there.
//   * Import declarations go to 0000-imports.mjs; trailing statements to
//     9999-entry.mjs.
// index.json lists {file, name, kind, start, end, bytes} with spans into the
// original bundle so every piece can be traced back.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [bundlePath, outDir, reaRoot = "/home/user/afront"] = process.argv.slice(2);
if (!bundlePath || !outDir) {
  console.error("usage: node split-rolldown-bundle.mjs <bundle.mjs> <out-dir> [rea-repo-root]");
  process.exit(2);
}
const require = createRequire(join(resolve(reaRoot), "package.json"));
const { parseSync } = require("oxc-parser");

const source = readFileSync(bundlePath, "utf8");
const bytes = Buffer.from(source, "utf8");
const { program, errors } = parseSync("bundle.mjs", source, { sourceType: "module" });
if (errors?.length) console.error(`parser reported ${errors.length} error(s); first: ${errors[0].message}`);

// oxc spans may be UTF-8 byte offsets or UTF-16 offsets depending on version.
const spanIsBytes = bytes.length !== source.length && program.end === bytes.length;
const slice = (s, e) => (spanIsBytes ? bytes.subarray(s, e).toString("utf8") : source.slice(s, e));

const calleeName = (init) =>
  init?.type === "CallExpression" && init.callee.type === "Identifier" ? init.callee.name : null;

function declaratorKind(d) {
  const id = d.id?.type === "Identifier" ? d.id.name : null;
  const callee = calleeName(d.init);
  if (id && callee === "__esmMin") return { kind: "esm", name: id.replace(/^init_/, "") };
  if (id && callee === "__commonJSMin") return { kind: "cjs", name: id.replace(/^require_/, "") };
  return null;
}

const declaredName = (stmt) =>
  stmt.id?.name ?? (stmt.type === "VariableDeclaration" ? stmt.declarations[0]?.id?.name : null) ?? null;
const escapeRe = (s) => s.replace(/[$]/g, "\\$");
const mentions = (name, text) =>
  new RegExp(`(^|[^A-Za-z0-9_$])${escapeRe(name)}([^A-Za-z0-9_$]|$)`).test(text);
const varText = (decls) => `var ${decls.map((d) => slice(d.start, d.end)).join(",\n  ")};`;

mkdirSync(outDir, { recursive: true });
const index = [];
const used = new Map();
let ordinal = 0;
const safe = (n) => n.replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 80);

function emit(kind, name, body, start, end) {
  const base = safe(name);
  const n = (used.get(base) ?? 0) + 1;
  used.set(base, n);
  const file = `${String(++ordinal).padStart(4, "0")}-${kind}-${base}${n > 1 ? `__${n}` : ""}.mjs`;
  const text = `// rea-split: ${kind} module "${name}" bundle-span ${start}-${end}\n${body}\n`;
  writeFileSync(join(outDir, file), text);
  index.push({ file, name, kind, start, end, bytes: Buffer.byteLength(text) });
}

const imports = [];
let pending = [];
for (const stmt of program.body) {
  if (stmt.type === "ImportDeclaration") {
    imports.push(stmt);
    continue;
  }
  if (stmt.type !== "VariableDeclaration" || !stmt.declarations.some(declaratorKind)) {
    pending.push(stmt);
    continue;
  }
  const groups = [];
  let plain = [];
  for (const d of stmt.declarations) {
    const k = declaratorKind(d);
    if (!k) {
      plain.push(d);
      continue;
    }
    groups.push({ ...k, decls: [...plain, d], pre: [] });
    plain = [];
  }
  if (plain.length) groups.at(-1).decls.push(...plain);

  const esmGroups = groups.filter((g) => g.kind === "esm");
  for (const p of pending) {
    const name = declaredName(p);
    const owner =
      (name && esmGroups.find((g) => g.decls.some((d) => mentions(name, slice(d.start, d.end))))) ??
      esmGroups[0] ??
      groups[0];
    owner.pre.push(p);
  }
  pending = [];
  for (const g of groups) {
    const body = [...g.pre.map((p) => slice(p.start, p.end)), varText(g.decls)].join("\n");
    emit(g.kind, g.name, body, (g.pre[0] ?? g.decls[0]).start, g.decls.at(-1).end);
  }
}
if (imports.length) {
  writeFileSync(join(outDir, "0000-imports.mjs"), imports.map((s) => slice(s.start, s.end)).join("\n") + "\n");
  index.unshift({ file: "0000-imports.mjs", name: "imports", kind: "imports", start: imports[0].start, end: imports.at(-1).end });
}
if (pending.length) {
  writeFileSync(join(outDir, "9999-entry.mjs"), pending.map((s) => slice(s.start, s.end)).join("\n") + "\n");
  index.push({ file: "9999-entry.mjs", name: "entry", kind: "entry", start: pending[0].start, end: pending.at(-1).end });
}
writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 1));
const count = (k) => index.filter((e) => e.kind === k).length;
console.log(`wrote ${index.length} files (${count("esm")} esm, ${count("cjs")} cjs) to ${outDir}`);
