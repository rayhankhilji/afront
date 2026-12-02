// Load the copied Aside Agent extension in an offline Chromium and probe one URL.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdtempSync } from "node:fs";
const [ext, url, out, waitMs = "4000"] = process.argv.slice(2);
const ctx = await chromium.launchPersistentContext(mkdtempSync((process.env.TMPDIR ?? "/tmp") + "/aside-shot-"), {
  channel: "chromium", headless: true, viewport: { width: 1280, height: 800 },
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--no-proxy-server",
         "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"],
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 10000 }).catch(() => null);
console.log("sw:", sw?.url());

const page = await ctx.newPage();
page.on("console", (m) => console.log("console", m.type(), m.text().slice(0, 300)));
page.on("request", (r) => r.url().startsWith("http") && console.log("req", r.method(), r.url().slice(0,160)));
page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 300)));
await page.goto(url).catch((e) => console.log("goto", e.message));
await page.waitForTimeout(Number(waitMs));
console.log("final url:", page.url());
await page.screenshot({ path: out });
console.log((await page.innerText("body").catch(() => "")).slice(0, 800));
await ctx.close();
