// Chat group fixtures: sessions, transcripts, projects, inbox. All data is fictional.
import { now } from "./00-core.mjs";

const iso = (msAgo) => new Date(now - msAgo).toISOString();
const MIN = 6e4, HR = 36e5, DAY = 864e5;
const MODEL = { provider: "aside", modelId: "gpt-6-sol", thinkingLevel: "medium", fastMode: false };
const usage = { input: 1200, output: 340, cacheRead: 0, cacheWrite: 0, totalTokens: 1540, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };

const user = (text, ts) => ({ role: "user", content: [{ type: "text", text }], timestamp: ts });
const asst = (content, ts, extra = {}) => ({
  role: "assistant", content, api: "openai-responses", provider: "aside", model: "gpt-6-sol",
  usage, stopReason: content.some((c) => c.type === "toolCall") ? "toolUse" : "stop", timestamp: ts, ...extra,
});
const text = (t) => ({ type: "text", text: t });
const call = (id, name, args) => ({ type: "toolCall", id, name, arguments: args });
const result = (id, name, t, ts, details) => ({ role: "toolResult", toolCallId: id, toolName: name, content: [{ type: "text", text: t }], isError: false, timestamp: ts, ...(details ? { details } : {}) });

// ---- Sessions ---------------------------------------------------------------
const S_MAIN = "ses_flights01";
const S_APPR = "ses_approve02";
const S_RUN = "ses_running03";

const base = (id, title, o = {}) => ({
  id, projectId: o.projectId ?? null, parentId: undefined, title,
  trigger: o.trigger ?? { type: "user", source: "tasks" },
  status: o.status ?? "idle", harnessId: "v1", model: o.model ?? MODEL, permissionMode: "guard",
  permission: undefined, contextWindow: { usedTokens: 18400, totalTokens: 400000 },
  queuedMessages: [], steeringMessages: [], cwd: "/Users/demo", suspension: o.suspension,
  toolState: { todo: { todos: [] } }, activeTabTargetId: undefined,
  browserBinding: { profileId: "Default", browserMode: "default", windowId: 1 },
  incognito: false, ephemeral: false, runtimeConfig: { memoryExtractionDisabled: false, proactiveMode: false, strictModelSelection: false, finalConfirm: false, takeScreenshotOnEverySnapshot: false, workingDirs: [] },
  readAt: iso(o.age ?? HR), pinned: !!o.pinned, createdAt: iso((o.age ?? HR) + 20 * MIN), updatedAt: iso(o.age ?? HR),
  transcriptRevision: 1, systemPrompt: "",
});

const SESSIONS = [
  base(S_RUN, "Compare noise-cancelling headphones", { status: "running", age: 2 * MIN, pinned: true }),
  base(S_APPR, "Book a table for Friday", { status: "suspended", age: 6 * MIN, suspension: {
    id: "sus_1", kind: "approval", toolCallId: "tc_appr_2", createdAt: iso(5 * MIN),
    request: { scope: { type: "browser", action: "navigate", url: "https://reserve.example.com/checkout" } },
  } }),
  base(S_MAIN, "Find flights to Lisbon in March", { age: 40 * MIN }),
  base("ses_inbox04", "Summarize unread newsletters", { age: 3 * HR, projectId: "prj_trip" }),
  base("ses_exp05", "Reconcile October expenses", { age: 5 * HR, projectId: "prj_finance" }),
  base("ses_gh06", "Triage new GitHub issues", { age: 1 * DAY, projectId: "prj_oss" }),
  base("ses_recipe07", "Weeknight pasta ideas", { age: 2 * DAY }),
  base("ses_tax08", "Draft reply to landlord", { age: 3 * DAY }),
];
const byId = Object.fromEntries(SESSIONS.map((s) => [s.id, s]));

// ---- Transcripts ------------------------------------------------------------
const T0 = now - 40 * MIN;
const flightsBody = [
  asst([text("I'll start by checking a couple of flight search sites for round trips to Lisbon in March.")], T0 + 5e3),
  asst([call("tc1", "repl", { title: "Open Google Flights", code: "const page = await tabs.openTab('https://www.google.com/travel/flights'); await page.snapshot();" })], T0 + 9e3),
  result("tc1", "repl", "Opened Google Flights. Page title: Google Flights - Find Cheap Flights", T0 + 12e3),
  asst([call("tc2", "repl", { title: "Type destination Lisbon", code: "await page.type('[aria-label=\"Where to?\"]', 'Lisbon');" })], T0 + 16e3),
  result("tc2", "repl", "Typed 'Lisbon' into destination field.", T0 + 18e3),
  asst([call("tc3", "repl", { title: "Select dates March 12 - 19", code: "await page.click('text=Mar 12'); await page.click('text=Mar 19');" })], T0 + 24e3),
  result("tc3", "repl", "Selected March 12 to March 19.", T0 + 27e3),
  asst([call("tc4", "websearch", { objective: "cheapest nonstop flights to Lisbon March 2027" })], T0 + 32e3),
  result("tc4", "websearch", "Found 6 results about nonstop fares from major hubs.", T0 + 36e3),
  asst([call("tc5", "webfetch", { url: "https://www.nytimes.com/travel/lisbon-guide" })], T0 + 40e3, {}),
  result("tc5", "webfetch", "Fetched the article.", T0 + 43e3, { title: "36 Hours in Lisbon" }),
  asst([call("tc6", "write_todos", { todos: [] })], T0 + 46e3),
  result("tc6", "write_todos", "Updated to-do list.", T0 + 47e3, {
    previousTodos: [], updatedTodos: [
      { id: "1", content: "Compare nonstop fares", status: "completed" },
      { id: "2", content: "Check baggage rules", status: "in_progress" },
      { id: "3", content: "Summarize best options", status: "pending" },
    ],
  }),
];
const FINAL1 = asst([text(
  "I found three good options for **March 12-19** from San Francisco to Lisbon (LIS):\n\n" +
  "| Airline | Stops | Price | Duration |\n|---|---|---|---|\n" +
  "| TAP Air Portugal | Nonstop via EWR | $612 | 14h 05m |\n" +
  "| Lufthansa | 1 stop (FRA) | $548 | 15h 40m |\n" +
  "| Iberia | 1 stop (MAD) | $571 | 16h 10m |\n\n" +
  "**My pick:** the Lufthansa itinerary is the cheapest and includes a free checked bag. Want me to hold it or look at hotels near Alfama next?"
)], T0 + 60e3);

const turn = (id, ordinal, input, finalMsg, o = {}) => ({
  id, ordinal, status: o.status ?? "completed", startedAt: o.start, finalStartedAt: o.start + 50e3,
  finishedAt: o.status === "working" || o.status === "waiting" ? undefined : o.start + 62e3,
  input, steeringMessages: [], trailingMessages: [], finalMessage: finalMsg ? [finalMsg] : undefined,
  hasBody: true, bodyVersion: 1, filesChanged: [], abortReason: undefined,
});

const BODIES = {}; // turnId -> messages
const TURNS = {}; // sessionId -> turns[]

TURNS[S_MAIN] = [
  turn("turn_a1", 1, [user("Find me flights from SFO to Lisbon in March, flexible by a few days. I prefer fewer stops.", T0)], FINAL1, { start: T0 }),
];
BODIES["turn_a1"] = [user("Find me flights from SFO to Lisbon in March, flexible by a few days. I prefer fewer stops.", T0), ...flightsBody, FINAL1];

const T1 = now - 8 * MIN;
const apprBody = [
  asst([text("I'll open the restaurant's booking page and reserve a table for two on Friday at 7:30pm.")], T1 + 3e3),
  asst([call("ta1", "repl", { title: "Open Casa Verde reservations", code: "await tabs.openTab('https://reserve.example.com/casa-verde');" })], T1 + 6e3),
  result("ta1", "repl", "Opened reservation page.", T1 + 9e3),
  asst([call("ta2", "repl", { title: "Pick Friday 7:30 PM, 2 guests", code: "await page.click('text=7:30 PM');" })], T1 + 14e3),
  result("ta2", "repl", "Selected Friday 7:30 PM for 2 guests.", T1 + 17e3),
  asst([text("The table is available. I need your approval before I confirm the booking.")], T1 + 20e3),
  asst([call("tc_appr_2", "repl", { title: "Confirm reservation", code: "await page.click('text=Confirm booking');" })], T1 + 22e3),
];
TURNS[S_APPR] = [turn("turn_b1", 1, [user("Book a table for two at Casa Verde this Friday around 7:30pm.", T1)], null, { start: T1, status: "waiting" })];
BODIES["turn_b1"] = [user("Book a table for two at Casa Verde this Friday around 7:30pm.", T1), ...apprBody];

const T2 = now - 3 * MIN;
TURNS[S_RUN] = [turn("turn_c1", 1, [user("Compare the top three noise-cancelling headphones under $400 and tell me which is best for flights.", T2)], null, { start: T2, status: "working" })];
BODIES["turn_c1"] = [user("Compare the top three noise-cancelling headphones under $400 and tell me which is best for flights.", T2),
  asst([text("Let me look at recent reviews and compare prices.")], T2 + 3e3),
  asst([call("tr1", "websearch", { objective: "best noise cancelling headphones under $400 reviews" })], T2 + 6e3),
  result("tr1", "websearch", "Found 8 results.", T2 + 9e3),
  asst([call("tr2", "webfetch", { url: "https://www.example.com/reviews/headphones" })], T2 + 12e3),
];

// Short generic history for the other sessions
for (const [sid, tid, q, a] of [
  ["ses_inbox04", "turn_d1", "Summarize my unread newsletters from this week.", "You have 7 unread newsletters. The highlights: a design digest about variable fonts, a product update from Northwind Labs, and a weekly market recap. Nothing needs a reply."],
  ["ses_exp05", "turn_e1", "Reconcile October expenses against the bank export.", "I matched 42 of 44 transactions. Two are missing receipts: **Cafe Rio $18.40** and **Metro Parking $9.00**."],
  ["ses_gh06", "turn_f1", "Triage new issues on the acme/widgets repo.", "I labeled 5 issues (3 bug, 1 docs, 1 question) and flagged #214 as a likely regression."],
  ["ses_recipe07", "turn_g1", "Give me five quick weeknight pasta ideas.", "Here are five: lemon-garlic spaghetti, cacio e pepe, pesto gnocchi, sausage & broccolini orecchiette, and tomato-burrata linguine."],
  ["ses_tax08", "turn_h1", "Draft a polite reply to my landlord about the heater.", "Here is a draft: *Hi Marcus, the heater in the living room stopped working on Tuesday...*"],
]) {
  const t = now - 3 * HR;
  const fin = asst([text(a)], t + 20e3);
  TURNS[sid] = [turn(tid, 1, [user(q, t)], fin, { start: t })];
  BODIES[tid] = [user(q, t), fin];
}

const previewItem = (s) => {
  const turns = TURNS[s.id] ?? [];
  const t = turns.at(-1);
  const final = t?.finalMessage?.[0];
  const { transcriptRevision, systemPrompt, ...rest } = s;
  return {
    ...rest, unread: s.id === "ses_inbox04", waiting: false, previewText: final ? final.content.find((c) => c.type === "text").text.slice(0, 160)
      : s.suspension ? "Aside wants to click Confirm booking" : undefined,
    latestRun: {
      id: 1, turnId: t?.id ?? "empty", bodyVersion: 1, hasBody: true, steeringMessages: [], trailingMessages: [], sessionId: s.id,
      userMessage: t?.input ?? [], filesChanged: [], tokenUsage: usage, startedAt: iso(new Date(s.createdAt).getTime() ? now - new Date(s.createdAt).getTime() : 0),
      lastMessageTimestamp: s.updatedAt, jsonlReadOffset: 0, jsonlReadSize: 1, resumeAttempts: 0,
      ...(s.status === "idle" ? { finishedAt: s.updatedAt } : {}), ...(final ? { finalAssistantMessage: [final] } : {}),
    },
  };
};

// ---- Projects ---------------------------------------------------------------
const PROJECTS = [
  { id: "prj_trip", name: "Portugal Trip", description: "Flights, hotels and itinerary for March in Lisbon and Porto.", instructions: "Prefer boutique hotels near the old town. Budget: $3,000 total.", icon: "✈️", color: "blue", createdAt: iso(14 * DAY), updatedAt: iso(3 * HR), archivedAt: null, workspacePath: "/Users/demo/Aside/Projects/demo", sessionCount: 3 },
  { id: "prj_finance", name: "Household Finance", description: "Monthly reconciliation, receipts and tax prep.", instructions: "Never move money. Read-only on bank sites.", icon: "💰", color: "green", createdAt: iso(40 * DAY), updatedAt: iso(5 * HR), archivedAt: null, workspacePath: "/Users/demo/Aside/Projects/demo", sessionCount: 5 },
  { id: "prj_oss", name: "Widgets OSS", description: "Maintainer chores for the acme/widgets repository.", instructions: "Use conventional commit style in replies.", icon: "🧩", color: "purple", createdAt: iso(60 * DAY), updatedAt: iso(1 * DAY), archivedAt: null, workspacePath: "/Users/demo/Aside/Projects/demo", sessionCount: 9 },
];

export default {
  "sessions.get": (i) => byId[i?.sessionId] ?? SESSIONS[2],
  "sessions.list": SESSIONS,
  "sessions.listPreviewItems": (i) => {
    let items = SESSIONS.filter((s) => !i?.projectId || s.projectId === i.projectId);
    if (i?.projectIds?.length) items = items.filter((s) => i.projectIds.includes(s.projectId));
    if (i?.sessionIds?.length) items = items.filter((s) => i.sessionIds.includes(s.id));
    if (i?.q) items = items.filter((s) => s.title.toLowerCase().includes(i.q.toLowerCase()));
    if (i?.cursor) items = items.slice(i.cursor);
    return items.slice(0, i?.limit ?? 50).map(previewItem);
  },
  "sessions.turns.list": (i) => ({ transcriptRevision: 1, nextCursor: undefined, turns: TURNS[i?.sessionId] ?? [] }),
  "sessions.turns.messages": (i) => ({ messages: BODIES[i?.turnId] ?? [], nextCursor: undefined, revision: 1, bodyVersion: 1 }),
  "sessions.turns.activeMessages": (i) => {
    const t = (TURNS[i?.sessionId] ?? []).at(-1);
    return t && !t.finishedAt ? BODIES[t.id] ?? [] : [];
  },
  "sessions.messages": (i) => (TURNS[i?.sessionId] ?? []).flatMap((t) => BODIES[t.id] ?? []),
  "sessions.messageRows": [],
  "sessions.listRuns": [],
  "sessions.childSessions": [],
  "sessions.files.list": [],
  "sessions.tabs.list": [],
  "sessions.shareStatus": null,
  "sessions.liveToolCalls": [],
  "routines.list": [],
  "projects.list": PROJECTS,
  "projects.get": (i) => PROJECTS.find((p) => p.id === i?.projectId) ?? PROJECTS[0],
};
