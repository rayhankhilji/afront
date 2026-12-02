// Stand-ins for Aside's private Chromium extension APIs (chrome.aside*), which
// stock Chromium lacks. Calls resolve to fixture values or undefined.
(() => {
  if (typeof chrome === "undefined") return;
  const profile = { bindingVersion: 1, profileId: "Default", chromiumProfileId: "Default", profilePath: "/Users/demo/Library/Application Support/Aside/Default", profileName: "Personal", asideUserId: "usr_demo", boundUserId: "usr_demo", boundAccountId: 1, localOnly: false, color: "#5b8def" };
  const fixtures = {
    "asideAccount.getProfileContext": profile,
    "asideAccount.getProfiles": [profile],
    "asideAccount.signDaemonAuthChallenge": { signedChallenge: "c2lnbmF0dXJl" },
    "asideAccount.setProfileAccount": true,
    "asideBrowserPreferences.get": {},
    "asideBrowserPreferences.getAutoPipEnabled": true,
    "asideBrowserPreferences.getKeyboardShortcuts": [
      [34061, "Command+S"], [52500, "Command+Shift+A"], [34062, "Command+Alt+Right"], [34063, "Command+Alt+Left"],
      [34068, "Command+E"], [34067, "Command+T"], [34071, "Command+Shift+C"], [34057, "Command+Shift+Backslash"],
      [34066, "Command+Shift+Minus"], [34069, "Alt+Space"],
    ].map(([commandId, shortcut]) => ({ commandId, shortcut })),
    "asideBrowserPreferences.getLanguageSettings": { preferredLanguages: ["en-US", "en"], spellCheckEnabled: true, spellCheckSupported: true },
    "asideBrowserPreferences.getSupportedLanguages": {
      languages: [
        ["en-US", "English (United States)", "English (United States)"], ["en", "English", "English"],
        ["en-GB", "English (United Kingdom)", "English (United Kingdom)"], ["es", "Spanish", "español"],
        ["fr", "French", "français"], ["de", "German", "Deutsch"], ["ja", "Japanese", "日本語"],
        ["pt-PT", "Portuguese (Portugal)", "português (Portugal)"],
      ].map(([code, displayName, nativeDisplayName]) => ({ code, displayName, nativeDisplayName })),
    },
    "asideBrowserPreferences.getDefaultBrowserState": { isDefault: false, canSet: true },
    "asideBrowserPreferences.setKeyboardShortcut": true,
    "asideBrowserPreferences.resetKeyboardShortcut": true,
    "asideBrowserPreferences.setShortcutHandlingSuspended": true,
    "asideMiniPopup.getEnabled": true,
    "asideMiniPopup.getShortcut": "⌥Space",
    "asideBrowserImport.getImportSources": [],
    "asideOmnibox.getSuggestions": [],
  };
  const make = (path) => new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === "then" || typeof prop === "symbol") return undefined;
      if (prop === "addListener" || prop === "removeListener" || prop === "hasListener") return () => false;
      return make(path ? `${path}.${prop}` : prop);
    },
    apply(_t, _this, args) {
      const v = fixtures[path];
      const cb = args.find((a) => typeof a === "function");
      if (cb) setTimeout(() => cb(v), 0);
      return Promise.resolve(typeof v === "function" ? v(...args) : v);
    },
  });
  for (const ns of ["asideAccount", "asideAdblock", "asideBrowserImport", "asideBrowserPreferences", "asideNotification", "asideOmnibox", "asideMiniPopup", "asideWebView", "asideLaunchExtension"]) {
    try { Object.defineProperty(chrome, ns, { value: make(ns), configurable: true }); } catch {}
  }
})();
