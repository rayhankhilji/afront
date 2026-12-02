// Screenshot a list of Aside extension routes in an offline Chromium.
// Usage: node shoot.mjs <ext-dir> <shots.json> <out-dir> [only-name-substring]
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [ext, listPath, outDir, only] = process.argv.slice(2);
const ID = "fjdhphbdlfjogobdofoaagnlnkoibdge";
const shots = JSON.parse(readFileSync(listPath, "utf8")).filter((s) => !only || s.name.includes(only));
mkdirSync(outDir, { recursive: true });
const ctx = await chromium.launchPersistentContext(mkdtempSync((process.env.TMPDIR ?? "/tmp") + "/aside-shot-"), {
  channel: "chromium", headless: true, deviceScaleFactor: 2, colorScheme: "light",
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--no-proxy-server",
         "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"],
});
if (!ctx.serviceWorkers().length) await ctx.waitForEvent("serviceworker", { timeout: 10000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 1500));
const report = [];
for (const s of shots) {
  const page = await ctx.newPage();
  await page.setViewportSize(s.viewport ?? { width: 1280, height: 800 });
  if (s.colorScheme) await page.emulateMedia({ colorScheme: s.colorScheme });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 900)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 900)));
  const url = s.url.startsWith("chrome-extension://") || s.url.startsWith("http") ? s.url : `chrome-extension://${ID}/${s.url}`;
  await page.goto(url).catch((e) => errors.push("goto " + e.message.slice(0, 120)));
  await page.waitForTimeout(s.wait ?? 3500);
  for (const a of s.actions ?? []) {
    try {
      if (a.click) await page.click(a.click, { timeout: 3000 });
      if (a.hover) await page.hover(a.hover, { timeout: 3000 });
      if (a.fill) await page.fill(a.fill[0], a.fill[1], { timeout: 3000 });
      if (a.press) await page.keyboard.press(a.press);
      if (a.eval) await page.evaluate(a.eval);
      await page.waitForTimeout(a.wait ?? 800);
    } catch (e) { errors.push("action " + JSON.stringify(a) + " " + e.message.slice(0, 100)); }
  }
  await page.screenshot({ path: `${outDir}/${s.name}.png`, fullPage: !!s.fullPage });
  const text = (await page.innerText("body").catch(() => "")).replace(/\s+/g, " ").slice(0, 160);
  report.push({ name: s.name, final: page.url().replace(`chrome-extension://${ID}/`, ""), text, errors: [...new Set(errors)].slice(0, 4) });
  console.log(`${s.name} -> ${report.at(-1).final} | ${text.slice(0, 90)}${errors.length ? " | ERR " + errors[0] : ""}`);
  await page.close();
}
writeFileSync(`${outDir}/_report.json`, JSON.stringify(report, null, 1));
await ctx.close();
