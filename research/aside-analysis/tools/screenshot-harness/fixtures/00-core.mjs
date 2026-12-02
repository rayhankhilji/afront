// Core account/auth fixtures shared by every screen. All data is fictional.
export const now = Date.now();
export const ACCOUNT = {
  id: 1,
  name: "Demo User",
  provider: "google",
  mode: "cloud",
  authStatus: "active",
  userId: "usr_demo",
  analyticsId: "a_demo",
  email: "demo@example.com",
  subscriptionPlan: "pro",
  onboardingCompletedAt: new Date(now - 864e5 * 30).toISOString(),
  createdAt: now - 864e5 * 60,
};
export default {
  "accounts.get": ACCOUNT,
  "accounts.current": ACCOUNT,
  "accounts.ensureProfileAccount": ACCOUNT,
  "accounts.resolveProfileAccount": ACCOUNT,
  "accounts.resolveProfileAccountByProfile": ACCOUNT,
  "accounts.list": [ACCOUNT],
  "accounts.auth.me": {
    userId: "usr_demo",
    name: "Demo User",
    email: "demo@example.com",
    plan: "pro",
    profileUrl: null,
    onboardingCompletedAt: ACCOUNT.onboardingCompletedAt,
    features: [],
  },
  "settings.getAll": {},
};
