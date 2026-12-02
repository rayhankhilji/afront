// Chat group: models inventory for the composer picker, inbox, misc defaults. Fictional.
import { now } from "./00-core.mjs";
const iso = (ms) => new Date(now - ms).toISOString();
const lv = ["off", "low", "medium", "high"];
const m = (id, name, provider = "aside", extra = {}) => ({ id, name, provider, reasoning: true, contextWindow: 400000, maxTokens: 32000, availableThinkingLevels: lv, supportsFastMode: false, supportsVision: true, isCustom: false, ...extra });
const INVENTORY = {
  subscriptionPlan: "pro",
  availableModels: [
    m("gpt-6-sol", "GPT-6 Sol"), m("gpt-6-luna", "GPT-6 Luna"), m("gemini-3.6-flash", "Gemini 3.6 Flash"), m("grok-4.5", "Grok 4.5"),
    m("claude-sonnet-5", "Claude Sonnet 5", "anthropic"), m("claude-fable-5", "Claude Fable 5", "anthropic"),
  ],
  connectedProviders: [
    { providerId: "aside", type: "oauth", linked: true, state: "active" },
    { providerId: "anthropic", type: "api_key", state: "active" },
  ],
  visibleModelIdsByProvider: {
    aside: ["gpt-6-sol", "gpt-6-luna", "gemini-3.6-flash", "grok-4.5"],
    anthropic: ["claude-sonnet-5", "claude-fable-5"],
  },
};
const msg = (id, source, title, content, from, ageMs, state, origin) => ({ id, source, title, preview: content.slice(0, 80), content, from, metadata: origin ? { origin } : {}, receivedAt: iso(ageMs), deliveryState: state });
export default {
  "models.listSettingsInventory": INVENTORY,
  "models.getSubscriptionUsage": { providerId: "aside", windows: [], resetsAt: null },
  "inbox.overview": {
    messages: [
      msg("in1", "slack", "Maya Chen in #launch", "Can you pull together the launch checklist status before 3pm standup?", { id: "U1", name: "Maya Chen" }, 12 * 6e4, "delivered"),
      msg("in2", "email", "Weekly report", "Your weekly metrics report from Northwind Labs is ready to review.", { id: "n@example.com", name: "Northwind Labs" }, 2 * 36e5, "delivered"),
      msg("in3", "slack", "Alex Rivera in DM", "Reminder: the vendor invoice needs a receipt attached.", { id: "U2", name: "Alex Rivera" }, 5 * 36e5, "pending"),
      msg("in4", "email", "Calendar update", "Dinner with Priya moved to 8:00pm Thursday.", { id: "c@example.com", name: "Calendar" }, 26 * 36e5, "failed"),
    ],
    notificationGrants: [
      { origin: "https://mail.example.com", permission: "granted", grantedAt: iso(9 * 864e5), source: "native_ui" },
      { origin: "https://github.com", permission: "granted", grantedAt: iso(20 * 864e5), source: "api" },
    ],
  },
  "inbox.listNotificationGrants": [],
  "computerUse.status": { enabled: false, supported: false },
  "computerUse.takeAppshots": [],
  "meta.listOpenApps": [],
  "projects.listSkills": [],
  "projects.listFiles": ["AGENTS.md", "itinerary.md", "budget.csv", "hotel-shortlist.md"],
  "projects.readFile": (i) => ({ content: i?.fileName === "AGENTS.md" ? "# Portugal Trip\n\nPrefer boutique hotels near the old town. Budget: $3,000 total.\n\n- Avoid red-eye flights\n- Keep a flexible 2-day buffer in Porto\n" : "Notes", absolutePath: "/Users/demo/Aside/Projects/portugal-trip/" + (i?.fileName ?? "") }),
  "channels.connections.list": [],
  "routines.summary": { total: 0, active: 0 },
  "remoteControl.status": { enabled: false },
};

const CHATS = [
  ["ses_running03", "Compare noise-cancelling headphones", 2 * 6e4],
  ["ses_approve02", "Book a table for Friday", 6 * 6e4],
  ["ses_flights01", "Find flights to Lisbon in March", 40 * 6e4],
  ["ses_inbox04", "Summarize unread newsletters", 3 * 36e5],
  ["ses_exp05", "Reconcile October expenses", 5 * 36e5],
  ["ses_gh06", "Triage new GitHub issues", 864e5],
].map(([id, title, age]) => ({ id, title, updatedAt: iso(age) }));
export const routes = {
  "GET /session/for-chrome/recents": () => CHATS,
  "GET /session/for-chrome/search": ({ u }) => {
    const q = (u.searchParams.get("q") ?? "").toLowerCase();
    return CHATS.filter((c) => c.title.toLowerCase().includes(q));
  },
};
