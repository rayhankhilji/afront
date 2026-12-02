// memvault group: auth, onboarding, memories, password manager, payment use, routines. All data fictional.
import { readdirSync } from "node:fs";
import { ACCOUNT as CORE_ACCOUNT } from "./00-core.mjs";
import { join } from "node:path";
const now = Date.now();
const iso = (msAgo) => new Date(now - msAgo).toISOString();
const H = 36e5, D = 864e5;
const MEM = "/Users/demo/Library/Application Support/Aside/accounts/1/memory";

// ---- memory files ----
const FILES = {
  "MEMORY.md": `# Memory index\n\n- [User profile](USER.md)\n- People: [Priya Raman](people/priya-raman.md), [Marcus Lee](people/marcus-lee.md)\n- Projects: [Trail Atlas launch](projects/trail-atlas-launch.md)\n- Sites: [github.com](sites/github.com.md), [nytimes.com](sites/nytimes.com.md)\n\n_Last reorganised by dreaming on Tuesday._\n`,
  "USER.md": `# Demo User\n\n**Role:** Product designer at Example Co.\n**Timezone:** America/Los_Angeles\n\n## Preferences\n- Prefers concise summaries with a short list of next steps.\n- Likes dark mode in every app, and wants prices shown in USD.\n- Reads the New York Times and Hacker News every morning.\n\n## Working style\n- Deep work from 9:00 to 12:00; meetings after lunch.\n- Drafts live in Notion, final copy goes into Google Docs.\n`,
  "people/priya-raman.md": `# Priya Raman\n\nEngineering manager on the Trail Atlas team.\n\n- Email: priya.raman@example.com\n- Prefers async updates on Slack before 11:00.\n- Owns the mobile release checklist.\n`,
  "people/marcus-lee.md": `# Marcus Lee\n\nFreelance illustrator. Delivers map art for Trail Atlas.\n\n- Invoices monthly, net 30.\n- Email: marcus@example.com\n`,
  "projects/trail-atlas-launch.md": `# Trail Atlas launch\n\n**Status:** In progress, launch on the 14th.\n\n## Open items\n1. Finalise the pricing page copy.\n2. Book press embargo with three outlets.\n3. Ask Priya for the Android build.\n\n## Decisions\n- Free tier includes 5 saved routes.\n- Launch announcement goes out Tuesday 9:00 PT.\n`,
  "sites/github.com.md": `# github.com\n\nDemo User uses github.com for the trail-atlas organisation. Notifications are triaged each morning.\n`,
  "sites/nytimes.com.md": `# nytimes.com\n\nSigned in. Demo User reads the Morning briefing and the Cooking section.\n`,
  "episodic/2026-11-30.md": `# 30 November 2026\n\n- Compared three hiking boot models for the autumn trip.\n- Booked a table for six at a vegetarian restaurant on Friday.\n`,
  "episodic/2026-12-01.md": `# 1 December 2026\n\n- Drafted the launch announcement for Trail Atlas.\n- Renewed the domain trailatlas.example.com for two years.\n`,
};
const sizeOf = (k) => Buffer.byteLength(FILES[k]);
const fileList = Object.keys(FILES).map((p, i) => ({
  path: p, absolutePath: `${MEM}/${p}`, lastUpdatedAt: iso((i + 1) * 5 * H), sizeBytes: sizeOf(p),
}));

const usage = (t) => ({ input: t, output: Math.round(t / 9), cacheRead: Math.round(t * 0.6), cacheWrite: Math.round(t * 0.1), totalTokens: t + Math.round(t / 9), costUsd: t / 1e6 * 3 });
const model = { provider: "aside", modelId: "aside-fast" };
const change = (path, before, after, added, removed) => ({
  path, kind: before === null ? "created" : "modified", beforeContent: before, afterContent: after,
  beforeSha256: before === null ? null : "a1b2c3", afterSha256: "d4e5f6", addedLines: added, removedLines: removed,
  unifiedDiff: "",
});
const msg = (id, role, text) => (role === "user" ? { id, role, content: [{ type: "text", text }], timestamp: now } : { id, role, content: [{ type: "text", text }], api: "x", provider: "aside", model: "aside-fast", usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, stopReason: "stop", timestamp: now });
const HISTORY = [
  { id: "h1", type: "extraction", status: "success", trigger: "session_completed", sessionId: "s_trail", sessionTitle: "Draft launch announcement", startedAt: iso(2 * H), finishedAt: iso(2 * H - 9e3), elapsedMs: 9100, model, usage: usage(12400),
    result: { filesTouched: ["projects/trail-atlas-launch.md", "episodic/2026-12-01.md"], summary: "Added launch decisions and a daily note." },
    changes: [change("projects/trail-atlas-launch.md", FILES["projects/trail-atlas-launch.md"].replace("- Launch announcement goes out Tuesday 9:00 PT.\n", ""), FILES["projects/trail-atlas-launch.md"], 1, 0),
              change("episodic/2026-12-01.md", null, FILES["episodic/2026-12-01.md"], 4, 0)],
    messages: [msg("m1", "user", "Extract anything worth remembering from this session."), msg("m2", "assistant", "Saved the launch timing to the project page and logged today's work.")] },
  { id: "h2", type: "dreaming", status: "success", trigger: "manual_dreaming", startedAt: iso(20 * H), finishedAt: iso(20 * H - 31e3), elapsedMs: 31000, model, usage: usage(48200),
    result: { filesTouched: ["MEMORY.md", "USER.md"], summary: "Reorganised the index and merged duplicate preferences." },
    changes: [change("MEMORY.md", "# Memory\n\n- USER.md\n", FILES["MEMORY.md"], 7, 1), change("USER.md", "# Demo User\n\nProduct designer.\n", FILES["USER.md"], 12, 1)], messages: [] },
  { id: "h3", type: "extraction", status: "success", trigger: "session_completed", sessionId: "s_boots", sessionTitle: "Compare hiking boots", startedAt: iso(26 * H), finishedAt: iso(26 * H - 7e3), elapsedMs: 7000, model, usage: usage(9100),
    result: { filesTouched: ["episodic/2026-11-30.md"] }, changes: [change("episodic/2026-11-30.md", null, FILES["episodic/2026-11-30.md"], 3, 0)], messages: [] },
  { id: "h4", type: "dreaming", status: "skipped", trigger: "session_completed", startedAt: iso(3 * D), finishedAt: iso(3 * D - 400), elapsedMs: 400,
    result: { filesTouched: [], skippedReason: "Not enough new sessions since the last dream." }, changes: [], messages: [] },
  { id: "h5", type: "edit", status: "success", trigger: "settings_ui", startedAt: iso(4 * D), finishedAt: iso(4 * D - 200), elapsedMs: 200,
    result: { filesTouched: ["people/priya-raman.md"] }, changes: [change("people/priya-raman.md", "# Priya Raman\n", FILES["people/priya-raman.md"], 5, 0)], messages: [] },
];
const histById = Object.fromEntries(HISTORY.map((h) => [h.id, h]));

// ---- settings (merged on top of sibling fixture files' settings.getAll) ----
const MV_SETTINGS = {
  memory: { enabled: true, episodicRetentionDays: 0, dreamingMinHours: 24, dreamingMinSessions: 5 },
  contextAwareness: { enabled: true, pausedUntil: null, rules: [
    { scope: "app", behavior: "do_not_observe", bundleId: "com.example.PrivateNotes" },
    { scope: "url", behavior: "do_not_observe", urlDomain: "bank.example.com" },
    { scope: "url", behavior: "observe", urlDomain: "github.com" },
  ], retentionDays: 14, captureTypedText: true, screenOcr: true },
  paymentUse: { enabled: true, beforePaying: "auto-under", autoApproveUnderUsd: 50,
    cards: [{ id: "card_1", brand: "Visa", last4: "4242", label: "Personal", expires: "08/28" }, { id: "card_2", brand: "Mastercard", last4: "5555", label: "Work", expires: "01/29" }],
    cardPrefs: { card_1: { enabled: true, usageNote: "Groceries and subscriptions." }, card_2: { enabled: true, usageNote: "" } },
    defaultCardId: "card_1", spendingLimit: { enabled: true, period: "monthly", amountUsd: 300, onReached: "ask" }, connectors: { stripe: false, shopify: true } },
};
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = isObj(b[k]) && isObj(a?.[k]) ? merge(a[k], b[k]) : b[k]; return o; };
async function settingsAll(input, ctx) {
  let base = {};
  const dir = new URL("./", import.meta.url).pathname;
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".mjs") && f < "30" && !f.startsWith("30")).sort()) {
    try {
      const m = await import(join(dir, f) + "?mv=" + Date.now());
      const v = m.default?.["settings.getAll"];
      const r = typeof v === "function" ? await v(input, ctx) : v;
      if (isObj(r)) base = merge(base, r);
    } catch {}
  }
  return merge(base, MV_SETTINGS);
}


// ---- routines ----
const routine = (id, name, prompt, rrule, o = {}) => ({
  id, name, prompt, rrule, type: "standalone", environment: "device", deviceId: "dev_1", revision: 3, appliedRevision: 3,
  parentSessionId: o.parent ?? null, projectId: o.projectId ?? null, channelId: null, status: o.status ?? "active",
  nextRunAt: new Date(now + (o.next ?? 14 * H)).toISOString(), metadata: { origin: { type: "user" } },
  sessionConfig: { notificationsEnabled: true, permissionMode: "default" },
  createdAt: iso(20 * D), updatedAt: iso(2 * D), pausedAt: o.status === "paused" ? iso(D) : null, deletedAt: null,
});
const ROUTINES = [
  routine("rt_news", "Morning news briefing", "Every morning, open nytimes.com and Hacker News, then summarise the five stories I should know about in under 200 words.", "FREQ=DAILY;BYHOUR=7;BYMINUTE=45", { parent: "ses_inbox04", next: 9 * H }),
  routine("rt_gh", "Triage GitHub notifications", "Go through my github.com notifications for the trail-atlas organisation, label new issues and draft replies for anything urgent.", "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;BYHOUR=9;BYMINUTE=0", { parent: "ses_gh06", projectId: "prj_oss", next: 11 * H }),
  routine("rt_exp", "Monthly expense reconciliation", "On the first of the month, reconcile last month's expenses against the bank export and list receipts that are missing.", "FREQ=MONTHLY;BYMONTHDAY=1;BYHOUR=10;BYMINUTE=0", { parent: "ses_exp05", projectId: "prj_finance", next: 28 * D }),
  routine("rt_price", "Watch boot prices", "Check three outdoor retailers for the Ridgeline hiking boots and tell me if the price drops below $140.", "FREQ=WEEKLY;BYDAY=FR;BYHOUR=17;BYMINUTE=30", { parent: "ses_recipe07", status: "paused" }),
];
const routineById = Object.fromEntries(ROUTINES.map((r) => [r.id, r]));

// ---- password manager ----
const PWM_ID = "6f1b6c52-0a4e-4f8e-9d0a-1f7d3b9c2a11";
const PWM_ACCOUNT = { id: PWM_ID, owner: { kind: "local" }, email: "demo@example.com", name: "Demo User", profileUrl: null, organizations: [], profileUpdatedAt: now - 5 * D, syncEnabled: true,
  authStatus: { isInitialized: true, isLocked: false, expiresAt: now + 4 * H, accountPasswordExposure: null, requiresPasswordVerification: false }, statusError: null };
const PWM_SETTINGS = { autofillEnabled: true, submitAfterAutofill: true, showInlineMenu: "on-focus", showSuggestionCard: true, enableSavePrompt: true, enableChangePasswordPrompt: true, autoCopyTotp: true,
  neverSaveDomains: ["bank.example.com"], useBuiltinPasswordManager: true, allowAutofillOnHttp: false, disableInIncognito: false, equivalentDomains: [["apple.com", "icloud.com"], ["google.com", "youtube.com", "gmail.com"]],
  biometricUnlockEnabled: false, biometricSetupPromptDismissed: false, accountPasswordVerificationInterval: 30, agentAccessPolicy: "while-unlocked", externalPasswordManagerProviders: [] };
const VAULTS = [
  { id: "vault_personal", name: "Personal", description: "Everyday logins", icon: "key", appearance: null, type: "personal", orgId: null, role: "manage", shared: false, createdAt: now - 60 * D, updatedAt: now - 2 * D },
  { id: "vault_family", name: "Family", description: "Shared with Alex and Sam", icon: "home", appearance: null, type: "shared", orgId: null, role: "write", shared: true, createdAt: now - 40 * D, updatedAt: now - 9 * D },
];
const baseItem = (i, o) => ({ id: "item_" + i, vaultId: "vault_personal", category: "001", title: "", subtitle: "", urls: [], tags: [], favorite: false, state: "active", reprompt: false, sections: [], notes: "", attachments: [],
  createdAt: now - (i + 3) * D, updatedAt: now - i * D, loginFields: [], loginType: "password", passkeys: [], passwordHistory: [], conflicts: [], ...o });
const login = (i, d, u, o = {}) => baseItem(i, { title: d, subtitle: u, urls: [{ href: "https://" + d, label: "website" }], loginFields: [{ id: "u", name: "username", value: u, designation: "username", fieldType: "T" }, { id: "p", name: "password", value: "correct-horse-battery", designation: "password", fieldType: "P" }], ...o });
const card = (i, title, type, num, o = {}) => baseItem(i, { category: "002", title, subtitle: "•••• " + num.slice(-4), sections: [{ id: "sec", label: "", fields: [
  { id: "type", label: "Type", value: { type: "creditCardType", creditCardType: type } },
  { id: "ccnum", label: "Number", value: { type: "creditCardNumber", creditCardNumber: num } },
  { id: "expiry", label: "Expiry", value: { type: "string", string: "08/28" } }] }], ...o });
const ITEMS = [
  login(0, "github.com", "demo-user", { favorite: true }), login(1, "nytimes.com", "demo@example.com"), login(2, "notion.so", "demo@example.com"), login(3, "figma.com", "demo@example.com", { tags: ["work"] }),
  login(4, "netflix.com", "family@example.com", { vaultId: "vault_family" }), login(5, "amazon.com", "demo@example.com", { vaultId: "vault_family" }),
  card(6, "Personal Visa", "visa", "4242424242424242"), card(7, "Work Mastercard", "mastercard", "5555555555554444"),
  baseItem(8, { category: "003", title: "Wi-Fi at the cabin", subtitle: "", notes: "Network: TrailCabin-5G" }),
];

const PROFILE = (b, id, name, used) => ({ sourceId: b, profileId: id, id, name, dataKinds: ["history", "bookmarks", "cookies", "passwords"], lastUsedAt: iso(used) });
const BROWSERS = [
  { name: "Google Chrome", isDefault: true, profiles: [PROFILE("chrome", "Default", "Personal", 2 * H), PROFILE("chrome", "Profile 1", "Work", 3 * D)] },
  { name: "Firefox", isDefault: false, profiles: [PROFILE("firefox", "default-release", "default-release", 9 * D)] },
  { name: "Brave", isDefault: false, profiles: [PROFILE("brave", "Default", "Default", 20 * D)] },
];
// Account 2 = a fresh, not-yet-onboarded profile used only by the onboarding screenshots (runner passes profileId "Onboarding").
const ACCOUNT2 = { ...CORE_ACCOUNT, id: 2, name: "Demo User", authStatus: "paused", onboardingCompletedAt: undefined, createdAt: now };
const isOnb = (i) => i?.accountId === 2 || i?.profileId === "Onboarding" || i?.boundAccountId === 2;
export default {
  "accounts.get": (i) => (isOnb(i) ? ACCOUNT2 : CORE_ACCOUNT),
  "accounts.current": (i) => (isOnb(i) ? ACCOUNT2 : CORE_ACCOUNT),
  "accounts.ensureProfileAccount": (i) => (isOnb(i) ? ACCOUNT2 : CORE_ACCOUNT),
  "accounts.resolveProfileAccount": (i) => (isOnb(i) ? ACCOUNT2 : CORE_ACCOUNT),
  "accounts.resolveProfileAccountByProfile": (i) => (isOnb(i) ? ACCOUNT2 : CORE_ACCOUNT),
  "accounts.list": [CORE_ACCOUNT],
  "settings.getAll": settingsAll,
  "analytics.isExperimentalEligible": true,
  "analytics.isFeatureEnabled": true,
  "routines.list": ROUTINES,
  "routines.get": (i) => routineById[i?.routineId] ?? ROUTINES[0],
  "routines.summary": { active: 3, paused: 1 },
  "passwordManager.accounts.list": { currentPwmAccountId: PWM_ID, accounts: [PWM_ACCOUNT] },
  "passwordManager.auth.status": PWM_ACCOUNT.authStatus,
  "passwordManager.auth.biometricStatus": { available: true, enrolled: false, supported: true, enabled: false, kind: "touch-id" },
  "passwordManager.settings.get": PWM_SETTINGS,
  "passwordManager.sync.status": { enabled: true, state: "synced", lastSyncedAt: now - 12 * 6e4, pending: 0, error: null },
  "passwordManager.vault.getSnapshot": { vaults: VAULTS, vaultAccess: [], keysets: [], items: ITEMS, idAliases: [], securityProfile: null, revision: { vaultRevision: 1 } },
  "passwordManager.org.getOrganization": null,
  "passwordManager.import.applePasswordsImportSupport": { supported: true, available: true },
  "externalPasswordManagers.list": [],
  "externalPasswordManagers.importPreferences": { providers: [] },
  "externalPasswordManagers.migrationPlan": { providers: [], steps: [] },
  "onboarding.detectPasswordManagers": [
    { id: "1password", metadata: { detectionSources: [{ type: "local-app", label: "App installed" }], currentProfileInstalled: false } },
    { id: "bitwarden", metadata: { detectionSources: [{ type: "browser-extension", label: "Google Chrome Personal", browserName: "Google Chrome", profileName: "Personal" }], currentProfileInstalled: false } },
  ],
  "onboarding.detectBrowsers": BROWSERS,
  "onboarding.getBrowserImportState": { running: false },
  "onboarding.analyzeUserApps": { apps: [] },
  "models.listSettingsInventory": { subscriptionPlan: "pro", connectedProviders: [], availableModels: [], visibleModelIdsByProvider: {} },
  "memory.getDirectory": MEM,
  "memory.indexStatus": { engine: "local", phase: "ready", indexedChunks: 214, processedFiles: 9, totalFiles: 9, error: null, updatedAt: now - 3 * H },
  "memory.listFiles": fileList,
  "memory.readFile": (i) => {
    const p = i?.filePath; const f = fileList.find((x) => x.path === p);
    return { content: FILES[p] ?? "", absolutePath: f?.absolutePath ?? `${MEM}/${p}`, lastUpdatedAt: f?.lastUpdatedAt ?? null };
  },
  "memory.writeFile": (i) => ({ content: i.content, absolutePath: `${MEM}/${i.filePath}`, lastUpdatedAt: iso(0) }),
  "memory.listHistory": () => ({ entries: HISTORY, nextCursor: null }),
  "memory.getHistoryEntry": (i) => histById[i?.historyEntryId] ?? HISTORY[0],
  "memory.getDreamState": { lastDreamAt: now - 20 * H, lastDreamAttemptAt: now - 20 * H, sessionsSinceLastDream: 2 },
};
export const routes = { "GET /auth/callback/status": { status: 200, body: { status: "pending" } } };
