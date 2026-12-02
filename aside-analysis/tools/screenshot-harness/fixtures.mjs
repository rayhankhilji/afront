// Fixture router for the stand-in daemon. Every request re-reads the modules in
// ./fixtures/*.mjs (cache-busted by mtime), so fixture edits apply without restart.
// Each module default-exports { "router.path": value | (input, ctx) => value } and may
// export `routes` = { "GET /path": value | (ctx) => ({status, body}) } for non-tRPC calls.
import { randomBytes } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const dir = new URL("./fixtures/", import.meta.url).pathname;

async function load() {
  const FIX = {};
  const ROUTES = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".mjs")).sort()) {
    try {
      const m = await import(join(dir, f) + "?t=" + statSync(join(dir, f)).mtimeMs);
      Object.assign(FIX, m.default ?? {});
      Object.assign(ROUTES, m.routes ?? {});
    } catch (e) {
      console.error("fixture load failed", f, e.message);
    }
  }
  return { FIX, ROUTES };
}

function inputs(u, body, n) {
  const raw = u.searchParams.get("input");
  const obj = raw ? JSON.parse(raw) : body ? JSON.parse(body) : undefined;
  if (!u.searchParams.get("batch")) return [obj];
  return Array.from({ length: n }, (_, i) => obj?.[i] ?? obj?.[String(i)]);
}

export async function handle(method, url, body) {
  const u = new URL(url, "http://127.0.0.1:21420");
  if (u.pathname === "/auth/daemon/challenge")
    return { status: 200, body: { challengeId: "c1", challenge: randomBytes(32).toString("base64") } };
  if (u.pathname === "/auth/daemon/session")
    return { status: 200, body: { access_token: "demo-token", expiresInSeconds: 43200 } };
  if (u.pathname === "/auth/daemon/verify") return { status: 200, body: { ok: true } };
  const { FIX, ROUTES } = await load();
  if (u.pathname.startsWith("/trpc/")) {
    const paths = decodeURIComponent(u.pathname.slice(6)).split(",");
    let ins = [];
    try {
      ins = inputs(u, body, paths.length);
    } catch {}
    const data = [];
    for (let i = 0; i < paths.length; i++) {
      const f = FIX[paths[i]];
      let v = null;
      try {
        v = typeof f === "function" ? await f(ins[i]?.json ?? ins[i], { u, method }) : f;
      } catch (e) {
        console.error(paths[i], e.message);
      }
      data.push({ result: { data: v === undefined ? null : v } });
    }
    return { status: 200, body: u.searchParams.get("batch") ? data : data[0] };
  }
  const r = ROUTES[`${method} ${u.pathname}`];
  if (r !== undefined) {
    const out = typeof r === "function" ? await r({ u, method, body }) : r;
    return out && out.status ? out : { status: 200, body: out };
  }
  return { status: 404, body: { error: "not mocked" } };
}
