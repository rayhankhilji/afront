// Settings group fixtures. All data is fictional.
import { now } from "./00-core.mjs";
import chat from "./10-chat.mjs";

const iso = (msAgo) => new Date(now - msAgo).toISOString();
const MIN = 6e4, HR = 36e5, DAY = 864e5;
const ACCOUNT_ID = 1;

// ---- models -----------------------------------------------------------------
const LV = ["low", "medium", "high"];
const m = (provider, id, name, o = {}) => ({
  id, name, provider, reasoning: o.reasoning ?? true, contextWindow: o.ctx ?? 200000, maxTokens: o.max ?? 32000,
  availableThinkingLevels: o.levels ?? LV, supportsFastMode: !!o.fast, supportsVision: o.vision ?? true, isCustom: !!o.custom,
});
const MODELS = [
  m("anthropic", "claude-opus-4-5", "Claude Opus 4.5", { fast: true, ctx: 200000 }),
  m("anthropic", "claude-sonnet-4-5", "Claude Sonnet 4.5", { ctx: 1000000 }),
  m("anthropic", "claude-haiku-4-5", "Claude Haiku 4.5", { levels: ["low", "medium"] }),
  m("openai", "gpt-5.2", "GPT-5.2", { ctx: 400000, max: 128000, fast: true }),
  m("openai", "gpt-5-mini", "GPT-5 mini", { ctx: 400000, max: 128000, levels: ["low", "medium"] }),
  m("openai", "gpt-4.1", "GPT-4.1", { reasoning: false, ctx: 1000000, levels: [] }),
  m("google", "gemini-3-pro", "Gemini 3 Pro", { ctx: 1000000, max: 64000 }),
  m("google", "gemini-3-flash", "Gemini 3 Flash", { ctx: 1000000, max: 64000, levels: ["low", "medium"] }),
  m("openrouter", "meta-llama/llama-4-maverick", "Llama 4 Maverick", { reasoning: false, ctx: 1000000, levels: [] }),
  m("aside", "gpt-6-luna", "Aside Luna", { ctx: 400000 }),
  m("aside", "gpt-6-sol", "Aside Sol", { ctx: 400000 }),
];
const PROVIDERS = [
  { providerId: "anthropic", type: "api_key", state: "active" },
  { providerId: "openai", type: "oauth", state: "active", linked: true },
  { providerId: "google", type: "api_key", state: "active" },
  { providerId: "openrouter", type: "api_key", state: "active" },
  { providerId: "aside", type: "oauth", linked: true, state: "active" },
];
const visible = {};
for (const x of MODELS) (visible[x.provider] ??= []).push(x.id);
const INVENTORY = { subscriptionPlan: "pro", availableModels: MODELS, connectedProviders: PROVIDERS, visibleModelIdsByProvider: visible };

// ---- settings ---------------------------------------------------------------
const SETTINGS = {
  externalPasswordManagers: [],
  compaction: { enabled: true, reserveTokens: 16384, keepRecentTokens: 20000, thresholdPercent: 85, modelThresholdTokens: {} },
  retry: { enabled: true, maxRetries: 3, baseDelayMs: 2000, maxDelayMs: 60000 },
  customModels: [],
  defaultModel: { provider: "anthropic", modelId: "claude-sonnet-4-5", thinkingLevel: "medium", fastMode: false },
  defaultPermissionMode: "guard",
  cli: { ephemeral: true },
  imageGenerationModel: null,
  modelCategories: {},
  asideModelCatalog: { added: [], removed: [] },
  followUpBehavior: "queue",
  sidepanelSessionOnTabChange: "new-session",
  sidebarRecentChatLimit: "5",
  analytics: { enabled: true },
  experimental: { sync: true, kakaotalk: false, onboarding: false, asideCode: true, compactionLimits: true },
  paymentUse: { enabled: false, beforePaying: "ask", autoApproveUnderUsd: 50, cards: [], cardPrefs: {}, defaultCardId: null, spendingLimit: { enabled: false, period: "monthly", amountUsd: null, onReached: "ask" }, connectors: { stripe: false, shopify: false } },
  communication: { enabled: true, beforeSending: "ask", apps: { gmail: true, imessage: true, slack: true, linkedin: false, x: false, discord: true, telegram: true, whatsapp: true }, watchReplies: { enabled: true, duration: "3d" }, matchTone: { enabled: true, customInstructions: "Friendly but concise." }, identities: { agentPhone: { enabled: false, number: "" }, agentMail: { enabled: true, address: "demo-agent@example.com", forwardReplies: true } } },
  remix: { enabled: true, scripts: [{ host: "news.example.com", source: "document.body.style.maxWidth = '720px';", allFrames: false }] },
  lasso: {
    textSelectionEnabled: true, lassoSelectionEnabled: true, hotkey: "Alt",
    shortcuts: [
      { id: "text-selection-summarize", icon: "summary", type: "text-selection", name: "Summarize", color: "mono", action: { type: "prompt", prompt: "Summarize this text:\n{text}" } },
      { id: "text-selection-translate", icon: "translate", type: "text-selection", name: "Translate", color: "mono", action: { type: "prompt", prompt: "Translate this text to English:\n{text}" } },
      { id: "lasso-copy-code", icon: "terminal", type: "lasso", name: "Copy code", color: "mono", action: { type: "copy" } },
      { id: "lasso-search-image", icon: "image", type: "lasso", name: "Search image", color: "mono", action: { type: "prompt", prompt: "What is this image about?\n{image}" } },
    ],
  },
  memory: { enabled: true, episodicRetentionDays: 0, dreamingMinHours: 24, dreamingMinSessions: 5 },
  contextAwareness: { enabled: false, pausedUntil: null, rules: [], retentionDays: 14, captureTypedText: true, screenOcr: true },
  agentTabs: { closeAfterIdleMinutes: 15 },
  agentTaskNotifications: { needsAttention: true, taskCompletions: true, routineCompletions: false },
  completionSound: { enabled: true },
  timezone: "America/Los_Angeles",
  computerUse: true,
  computerUseApps: [],
  appshots: false,
  mcp: {
    toolInventoryMigrationVersion: 1,
    servers: {
      github: { enabled: true, transport: "streamable-http", url: "https://mcp.example.com/github", auth: { type: "auto" } },
      "notes-local": { enabled: true, transport: "stdio", command: "npx", args: ["-y", "@example/notes-mcp"], env: {} },
      "docs-search": { enabled: false, transport: "streamable-http", url: "https://docs.example.com/mcp", auth: { type: "none" } },
    },
    inventories: {
      github: { refreshedAt: iso(2 * HR), tools: [
        { name: "search_issues", title: "Search issues", description: "Search issues and pull requests in a repository.", inputSchema: { type: "object" } },
        { name: "create_issue", title: "Create issue", description: "Open a new issue with a title and body.", inputSchema: { type: "object" } },
        { name: "get_file", title: "Get file", description: "Read a file from a repository.", inputSchema: { type: "object" } },
      ] },
      "notes-local": { refreshedAt: iso(5 * HR), tools: [
        { name: "list_notes", title: "List notes", description: "List notes in the local vault.", inputSchema: { type: "object" } },
        { name: "append_note", title: "Append note", description: "Append text to a note.", inputSchema: { type: "object" } },
      ] },
    },
  },
};

// ---- skills -----------------------------------------------------------------
const SK = (path, name, description, o = {}) => ({
  name, description, enabled: o.enabled ?? true, path, absolutePath: `/Users/demo/.aside/skills/${path}`,
  definitionPath: `${path}/SKILL.md`, creator: o.creator ?? "builtin", group: o.group ?? "builtin",
  siteSpecific: !!o.site, lastUpdatedAt: iso(3 * DAY),
  metadata: { name, description, ...(o.meta ?? {}) }, files: ["SKILL.md"],
});
const SKILLS = [
  SK("user/weekly-report", "weekly-report", "Collect the week's notes and draft a status report in my usual format.", { creator: "user", group: "user", meta: { autoInject: { keywords: ["weekly report", "status update"] } } }),
  SK("user/expense-helper", "expense-helper", "Pull receipts from email and fill in the monthly expense sheet.", { creator: "user", group: "user" }),
  SK("builtin/research", "research", "Plan and run multi-source web research and cite what was found.", {}),
  SK("builtin/form-filling", "form-filling", "Fill out web forms accurately using saved profile details.", {}),
  SK("builtin/data-extraction", "data-extraction", "Extract tables and lists from pages into structured data.", {}),
  SK("builtin/github", "github", "Work with GitHub issues, pull requests and code search.", { site: true, group: "builtin-site-specific", meta: { autoInject: { url: ["github.com/*"] } } }),
  SK("builtin/nytimes", "nytimes", "Read and summarize articles on nytimes.com.", { site: true, group: "builtin-site-specific", meta: { autoInject: { url: ["nytimes.com/*"] } } }),
  SK("builtin/skill-creator", "skill-creator", "Create a new skill from a description or a recorded task.", {}),
];
const SKILL_MD = (s) => `---\nname: ${s.name}\ndescription: ${s.description}\n---\n\n# ${s.name}\n\nUse this skill when the task matches the description above.\n\n## Steps\n\n1. Open the relevant pages and gather what you need.\n2. Summarize findings and cite the pages used.\n3. Ask before taking any action that changes data.\n`;

// ---- billing ----------------------------------------------------------------
const MICROS = 1_000_000;
const ADD_ON = {
  autoReload: { defaultChargeCents: 2000, defaultSpendLimitCents: 10000, defaultThresholdCents: 500, minChargeCents: 1000, minSpendLimitCents: 2000 },
  creditMicrosPerUsd: MICROS, discountTiers: [{ discountPercent: 5, minimumChargeCents: 5000 }, { discountPercent: 10, minimumChargeCents: 10000 }],
  maxChargeCents: 50000, minChargeCents: 1000,
  presets: [{ creditCents: 1000, creditMicros: String(10 * MICROS), discountPercent: 0 }, { creditCents: 2500, creditMicros: String(25 * MICROS), discountPercent: 0 }, { creditCents: 5000, creditMicros: String(50 * MICROS), discountPercent: 5 }, { creditCents: 10000, creditMicros: String(100 * MICROS), discountPercent: 10 }],
};
const SUBSCRIPTION = {
  plan: { slug: "pro", name: "Pro", tier: 1 }, status: "active", interval: "month",
  currentPeriodStart: iso(12 * DAY), currentPeriodEnd: new Date(now + 18 * DAY).toISOString(), cancelAtPeriodEnd: false,
  features: ["remote_control", "priority_models"],
};
const SUMMARY = {
  joined_at: iso(60 * DAY), subscription: SUBSCRIPTION,
  credit: { add_on_balance_micros: String(12 * MICROS), balance_micros: String(31 * MICROS), credit_micros_per_usd: MICROS, monthly_grant_micros: String(50 * MICROS), remaining_percent: 62, used_percent: 38, refresh_at: new Date(now + 18 * DAY).toISOString() },
  addOn: ADD_ON,
};
const FULL_SUB = {
  ...SUMMARY,
  autoReload: { canAutoReload: true, enabled: true, lastError: null, maxSpendCents: 10000, periodStart: iso(12 * DAY), reloadChargeCents: 2000, spentCents: 2000, thresholdCents: 500, thresholdMicros: String(5 * MICROS) },
  paymentMethod: { type: "card", brand: "visa", expMonth: 8, expYear: 2028, last4: "4242" },
  invoices: [
    { amountPaid: 2000, createdAt: iso(12 * DAY), currency: "usd", hostedInvoiceUrl: "https://invoice.example.com/in_1", id: "in_1", invoicePdf: null, number: "DEMO-0007", status: "paid", total: 2000 },
  ],
};
const USAGE_ITEMS = [
  ["Find flights to Lisbon in March", "claude-sonnet-4-5", "anthropic", "412000"],
  ["Reconcile October expenses", "gpt-5.2", "openai", "287000"],
  ["Triage new GitHub issues", "claude-sonnet-4-5", "anthropic", "198000"],
  ["Summarize unread newsletters", "gemini-3-flash", "google", "64000"],
  ["Weeknight pasta ideas", "claude-haiku-4-5", "anthropic", "22000"],
  ["Draft reply to landlord", "gpt-5-mini", "openai", "31000"],
].map(([t, mid, prov, c], i) => ({ id: `u${i}`, created_at: iso((i + 1) * 5 * HR), model_id: mid, model_provider: prov, session_id: `ses_${i}`, session_title: t, charged_micros: c, usage_kind: "model", usage_action: "agent" }));

// ---- account / devices ------------------------------------------------------
const DEVICES = [
  { id: "dev_1", deviceName: "Demo's MacBook Pro", platform: "macos", isCurrent: true, lastUsedAt: iso(1 * MIN), lastSeenAt: iso(1 * MIN), appVersion: "1.42.0" },
  { id: "dev_2", deviceName: "Studio iMac", platform: "macos", isCurrent: false, lastUsedAt: iso(2 * DAY), lastSeenAt: iso(2 * DAY), appVersion: "1.41.3" },
  { id: "dev_3", deviceName: "Work Laptop", platform: "windows", isCurrent: false, lastUsedAt: iso(9 * DAY), lastSeenAt: iso(9 * DAY), appVersion: "1.40.9" },
];

// ---- channels ---------------------------------------------------------------
const CONNECTIONS = [
  { id: "conn_slack", platform: "slack", displayName: "Demo Workspace", enabled: true, status: "connected", projectId: null, lastUsedAt: iso(3 * HR), createdAt: iso(20 * DAY), updatedAt: iso(3 * HR) },
  { id: "conn_tg", platform: "telegram", displayName: "demo_agent_bot", enabled: true, status: "connected", projectId: "prj_trip", lastUsedAt: iso(1 * DAY), createdAt: iso(10 * DAY), updatedAt: iso(1 * DAY) },
];
const POLICY = { dm: { access: "pairing" }, group: { access: "only_me", requireMention: true }, delivery: { whileRunning: "steer", interruptCommands: ["/stop", "stop", "cancel"], debounceMs: 2000 } };

// ---- sessions (statistics / archived) --------------------------------------
const listChat = (k, i) => {
  const f = chat[k];
  return typeof f === "function" ? f(i) : f;
};
const ARCH_TITLES = ["Plan a weekend trip to Porto", "Compare standing desks", "Research heat pump rebates", "Clean up old calendar invites", "Draft a thank-you note to the team", "Find a dentist near the office", "Renew library card", "Summarize the quarterly newsletter"];
const synthSessions = (n) => {
  const base = listChat("sessions.list")[0];
  return Array.from({ length: n }, (_, i) => {
    const day = Math.floor((i * 37) % 80) + (i % 5 === 0 ? 0 : 0);
    return { ...base, id: `ses_stat_${i}`, title: `Session ${i}`, createdAt: iso(day * DAY + (i % 7) * HR), updatedAt: iso(day * DAY) };
  });
};
const archivedItems = () => {
  const src = listChat("sessions.listPreviewItems", { limit: 8 });
  return ARCH_TITLES.map((t, i) => {
    const s = src[i % src.length];
    const age = (i + 2) * DAY;
    return { ...s, id: `ses_arch_${i}`, title: t, status: "idle", suspension: undefined, pinned: false, unread: false, archivedAt: iso(age - HR), updatedAt: iso(age), createdAt: iso(age + HR) };
  });
};

export default {
  "analytics.isExperimentalEligible": true,
  "analytics.isFeatureEnabled": true,
  "settings.getAll": SETTINGS,
  "settings.getCompletionSound": { fileName: null },
  "accounts.summary": { currentAccountId: 1, accounts: [{ id: 1, name: "Demo User", email: "demo@example.com", mode: "cloud", hasSession: true, profileBindings: [{ profileId: "Default", profileIndex: 0, profilePath: "/Users/demo/Library/Application Support/Aside/Default", updatedAt: now }] }] },
  "accounts.auth.devices": DEVICES,
  "accounts.auth.syncKeyStatus": { state: "ready" },
  "accounts.deviceCodePending": { requests: [] },
  "accounts.auth.syncRecoveryNudge": null,
  "billing.getSummary": SUMMARY,
  "billing.getSubscription": FULL_SUB,
  "billing.getUsage": () => ({ items: USAGE_ITEMS, has_more: false, next_cursor: null }),
  "models.listSettingsInventory": INVENTORY,
  "models.listAvailable": MODELS,
  "models.listCredentials": PROVIDERS.filter((p) => p.type !== "oauth" || p.providerId !== "aside").map((p) => ({ providerId: p.providerId, type: p.type })),
  "models.listAvailableImages": [{ provider: "openai", id: "gpt-image-1", name: "GPT Image 1" }],
  "models.listAsideModelIds": ["gpt-6-luna", "gpt-6-sol"],
  "models.searchAsideModels": [],
  "models.ensureRoutingSelectionsAvailable": null,
  "projects.getSkillsDirectory": "/Users/demo/.aside/skills",
  "projects.listSkillsForSettings": SKILLS,
  "projects.readSkillFile": (i) => {
    const p = String(i?.skillPath ?? "");
    const s = SKILLS.find((x) => p === x.definitionPath || p === x.path) ?? SKILLS[0];
    return { content: SKILL_MD(s), lastUpdatedAt: iso(3 * DAY), metadata: s.metadata };
  },
  "agentRuntime.status": { installed: true, version: "1.8.2", latestVersion: "1.8.2", updateAvailable: false },
  "agentRuntime.job": { state: "idle" },
  "remoteControl.status": { status: "connected", hostId: "host_demo", deviceName: "Demo's MacBook Pro" },
  "developers.checkCliInstallation": { platform: "darwin-arm64", installCommand: "curl -fsSL https://example.com/install-cli.sh | sh", installed: true, commandPath: "/usr/local/bin/aside", currentVersion: "0.9.4", latestVersion: "0.9.4", updateAvailable: false },
  "developers.checkAgentInstallations": {
    agents: ["codex", "claude-code", "cursor", "opencode", "openclaw", "hermes", "t3-code"].map((id, i) => ({ id, installed: i < 4, dir: { config: `/Users/demo/.${id}`, skills: `/Users/demo/.${id}/skills` }, skill: { installed: i < 2, path: `/Users/demo/.${id}/skills/aside-browser/SKILL.md` }, sharedRuntimeSkills: false })),
    general: { id: "general", installed: true, dir: { config: null, skills: "/Users/demo/.agents/skills" }, skill: { installed: true, path: "/Users/demo/.agents/skills/aside-browser/SKILL.md" } },
  },
  "developers.getCliSettings": { accountId: 1, defaultProfileId: 0, defaultProfileSelector: "Default", saveSessions: true },
  "developers.getAsideBrowserSkill": { filename: "SKILL.md", content: "# Aside Browser\n" },
  "channels.connections.list": CONNECTIONS,
  "channels.policies.get": POLICY,
  "channels.pairing.list": [{ id: "pair_1", connectionId: "conn_slack", code: "K7QD-29XM", displayName: "Jordan Lee", platformUserId: "U0DEMO1", createdAt: iso(10 * MIN), expiresAt: new Date(now + HR).toISOString() }],
  "channels.principals.list": [{ id: "prin_1", connectionId: "conn_slack", platformUserId: "U0DEMO0", displayName: "Demo User", role: "owner", createdAt: iso(20 * DAY) }],
  "sessions.list": (i) => {
    const base = listChat("sessions.list", i);
    return i?.archived === "include" && i?.parent === "root" ? [...base, ...synthSessions(95)] : base;
  },
  "sessions.listPreviewItems": (i) => (i?.archived === "only" ? archivedItems().slice(i.cursor ?? 0, (i.cursor ?? 0) + (i.limit ?? 20)) : listChat("sessions.listPreviewItems", i)),
  "onboarding.analyzeUserApps": {
    window: { days: 30 }, scannedVisits: 1842, droppedHosts: 37,
    apps: ["github.com", "notion.so", "figma.com", "linear.app", "slack.com", "docs.google.com", "mail.google.com", "calendar.google.com", "nytimes.com", "stripe.com", "vercel.com", "youtube.com", "reddit.com", "amazon.com", "airbnb.com", "spotify.com"].map((host, i) => ({ host, score: 90 - i * 4, activeDays: 28 - i })),
  },
};
export const routes = {};
