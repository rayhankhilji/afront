// Copy of shoot.mjs with identical offline flags, plus an init script giving chrome.asideBrowserImport fixtures. Optional ext id via ID env.
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [ext, listPath, outDir, only] = process.argv.slice(2);
const ID = process.env.EXT_ID ?? "fjdhphbdlfjogobdofoaagnlnkoibdge";
const shots = JSON.parse(readFileSync(listPath, "utf8")).filter((s) => !only || s.name.includes(only));
mkdirSync(outDir, { recursive: true });
const ctx = await chromium.launchPersistentContext(mkdtempSync((process.env.TMPDIR ?? "/tmp") + "/aside-shot-"), {
  channel: "chromium", headless: true, deviceScaleFactor: 2, colorScheme: "light",
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--no-proxy-server",
         "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"],
});
if (process.env.ONB) await ctx.addInitScript(() => { window.__ONB = true; });
await ctx.addInitScript(() => {
  if (location.protocol !== "chrome-extension:" || typeof chrome === "undefined") return;
  window.addEventListener("unhandledrejection", (e) => console.error("UNHANDLED " + (e.reason?.message || e.reason) + (e.reason?.stack||"").slice(0,300)));
  const d = (b, id, name) => ({ sourceId: b, profileId: id, id, name, dataKinds: ["history", "bookmarks", "cookies", "passwords"], lastUsedAt: new Date(Date.now() - 36e5).toISOString() });
  const sources = [
    { id: "chrome", name: "Google Chrome", profiles: [d("chrome", "Default", "Personal"), d("chrome", "Profile 1", "Work")], supportsAllProfiles: false, supportedDataKinds: ["history", "bookmarks", "cookies", "passwords", "autofill"], dataKinds: ["history", "bookmarks", "cookies", "passwords"] },
    { id: "firefox", name: "Firefox", profiles: [d("firefox", "default-release", "default-release")], supportsAllProfiles: false, supportedDataKinds: ["history", "bookmarks", "cookies", "passwords", "autofill"], dataKinds: ["history", "bookmarks", "cookies", "passwords"] },
    { id: "brave", name: "Brave", profiles: [d("brave", "Default", "Default")], supportsAllProfiles: false, supportedDataKinds: ["history", "bookmarks", "cookies", "passwords", "autofill"], dataKinds: ["history", "bookmarks", "cookies", "passwords"] },
    { id: "safari", name: "Safari", profiles: [], requiresFileImport: true },
  ];
  const noop = { addListener() {}, removeListener() {}, hasListener: () => false };
  const prog = (jobId, state) => ({ jobId, sourceId: "chrome", state, currentDataKind: "history", completedDataKinds: [], errorMessage: null });
  const imp = { getImportSources: async () => sources, cancelImport: async () => {}, onImportProgress: noop, startImport: async () => ({ jobId: "job1" }), getImportProgress: async (j) => prog(j, "running") };
  if (window.__ONB) {
    const profile = { bindingVersion: 1, profileId: "Default", chromiumProfileId: "Default", profilePath: "/Users/demo/Library/Application Support/Aside/Default", profileName: "Personal", asideUserId: "usr_demo", boundUserId: "usr_demo", boundAccountId: 2, localOnly: false, color: "#5b8def" };
    const fx = { getProfileContext: profile, getProfiles: [profile], signDaemonAuthChallenge: { signedChallenge: "c2lnbmF0dXJl" }, setProfileAccount: true };
    const make = (path) => new Proxy(function () {}, {
      get(_t, prop) {
        if (prop === "then" || typeof prop === "symbol") return undefined;
        if (prop === "addListener" || prop === "removeListener" || prop === "hasListener") return () => false;
        return make(path ? `${path}.${prop}` : prop);
      },
      apply(_t, _this, args) { const v = fx[path]; const cb = args.find((a) => typeof a === "function"); if (cb) setTimeout(() => cb(v), 0); return Promise.resolve(v); },
    });
    try { Object.defineProperty(chrome, "asideAccount", { value: make(""), configurable: false, writable: false }); } catch {}
  }
  try { Object.defineProperty(chrome, "asideBrowserImport", { value: imp, configurable: false, writable: false }); } catch {}
});
if (!ctx.serviceWorkers().length) await ctx.waitForEvent("serviceworker", { timeout: 10000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 1500));
const report = [];
for (const s of shots) {
  const page = await ctx.newPage();
  await page.setViewportSize(s.viewport ?? { width: 1280, height: 800 });
  if (s.colorScheme) await page.emulateMedia({ colorScheme: s.colorScheme });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200) + (process.env.STACK ? (e.stack || "").slice(200, 600) : "")));
  page.on("console", (m) => process.env.ALLCON && console.log("CON", m.type(), m.text().slice(0,300)) || m.type() === "error" && !m.text().includes("WebSocket") && !m.text().includes("ERR_NAME_NOT_RESOLVED") && errors.push(m.text().slice(0, 200)));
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
  console.log(`${s.name} -> ${report.at(-1).final} | ${text.slice(0, 90)}${errors.length ? " | ERR " + errors[0].slice(0, 200).replace(/\n/g, " ") : ""}`);
  await page.close();
}
writeFileSync(`${outDir}/_report.json`, JSON.stringify(report, null, 1));
await ctx.close();
