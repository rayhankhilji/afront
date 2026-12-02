// Stand-in for the Aside daemon on 127.0.0.1:21420: logs every request and
// answers from a fixture table (fixtures.mjs). No Aside code runs here.
import http from "node:http";
import { appendFileSync } from "node:fs";
const log = process.argv[2] || "/dev/stdout";
const { handle } = await import(process.argv[3] || "./fixtures.mjs");
http.createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  const origin = req.headers.origin || "*";
  res.setHeader("access-control-allow-origin", origin);
  res.setHeader("access-control-allow-credentials", "true");
  res.setHeader("access-control-allow-headers", req.headers["access-control-request-headers"] || "*");
  res.setHeader("access-control-allow-methods", "GET,POST,PUT,DELETE,OPTIONS");
  if (req.method === "OPTIONS") return res.end();
  const out = await handle(req.method, req.url, body);
  appendFileSync(log, `${req.method} ${req.url.slice(0, 300)} ${body.slice(0, 200)} -> ${out.status}\n`);
  res.statusCode = out.status;
  res.setHeader("content-type", out.type || "application/json");
  res.end(typeof out.body === "string" ? out.body : JSON.stringify(out.body));
}).listen(21420, "127.0.0.1", () => console.log("mock daemon on 21420"));
