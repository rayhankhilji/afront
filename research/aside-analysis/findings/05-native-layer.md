# Aside native layer: static findings

Scope: the native (non-JavaScript) layer of the Aside macOS arm64 app (version 1.0.1125.1, bundle `at.studio.AsideBrowser`), the native daemon wrapper apps, and the Windows installer stub. The daemon JS and the two extensions' JS are out of scope.

Path shorthands used below (all absolute paths live under the scratchpad):

- `$A` = `dl/app/Aside.app` (the extracted app bundle)
- `$V` = `$A/Contents/Frameworks/Aside Framework.framework/Versions/1.0.1125.1`
- `$W` = `dl/AsideInstaller-x64.exe` (Windows stub, 11,425,856 bytes)
- `$N` = `n5/` (this task's working directory: parsers, string dumps, decoded profiles, carved payloads)
- `$FS` = `$N/framework.strings.txt` (`strings -n 6` of `$V/Aside Framework`, 401,051 lines; line numbers below refer to this file)

Evidence tags: **CONFIRMED** = read directly from a parsed file, plist, script or binary string. **INFERRED** = strongly suggested by names or strings, not verified by execution or by a second source.

## Summary

- **Base browser.** Chromium **158.0.8127.90** (branch-head 8127_36). The single shipped framework is a Chromium "chrome" build with an Aside fork layer. Aside-named Chromium source paths are about 55 of 8,980 unique source paths in the binary (about 0.6 percent, a lower bound). They cover the sidebar and tab UI, sync, profile creation, a component installer for the daemon, PostHog, adblock, and an importer WebUI.
- **Private extension APIs.** Eight `aside*` extension namespaces (asideAccount, asideAdblock, asideBrowserImport, asideBrowserPreferences, asideMiniPopup, asideNotification, asideOmnibox, asideWebView) are compiled in as JSON schemas. They are gated by `at.studio.Aside.ext.private.*` permissions and one `at.studio.Aside.blink.expose-wv` permission.
- **Aperitif** is not a rendering engine and not a headless browser. `libaperitif.dylib` is a Chromium-derived macOS Seatbelt sandbox shim with one exported function, `_AperitifCheckInitialized`. The four "Aside Helper (Aperitif …)" process variants link it and the same framework. A feature flag named `kAperitifHelpers` probably selects them (INFERRED).
- **Signing.** Team ID **8CPD4K4TBB** (Developer ID Application: At Inc.). The main app has hardened runtime with library validation enforced and no App Sandbox. The framework and libaperitif are signed without hardened runtime. The daemon and Aperitif helper use library-validation-disabling entitlements.
- **Updater.** Chromium's own updater ("chrome/updater", Omaha 4 protocol) plus a Google Keystone compatibility shim. Update feed: `https://browser-omaha.aside.com`. A privileged helper (`at.studio.AsideBrowser.UpdaterPrivilegedHelper`, SMJobBless) has identifier-only client requirements.
- **Windows.** The 11.4 MB stub is a PE32+ wrapper around Chromium's updater, not an Aside browser installer. The updater payload is embedded as an LZMA/BCJ2 7z (nested) in an RT resource of custom type `B7`. The browser itself is fetched later through Omaha (INFERRED).
- **Preloaded components, fonts, scripting.** The IWA key distribution, Privacy Sandbox attestations and MEI preload components are stock Chromium. Geist fonts are bundled. The AppleScript dictionary is the stock Chromium `scripting.sdef` and includes a JavaScript-execution command. `install.sh` is Chromium's 2011 install script.
- **Telemetry and endpoints found in native code.** PostHog ingest (`us.i.posthog.com`), Aside Omaha, crashpad (`browser-crashpad.aside.com`), sync (`browser-sync.asidehq.com`), and a localhost daemon control API on `127.0.0.1:21420`.
- **Secrets.** No credential-grade secrets found. One PostHog project key (`phc_…`) is embedded (client-side analytics key, redacted).

## Method, tool coverage and limits

REA was run with `node scripts/rea.mjs`. `rea doctor` reports the host as Ubuntu 24.04, Ghidra/IDA/JADX/Kuna unconfigured, and Hopper unavailable.

What worked (evidence IDs in brackets):

- `inspect-binary-hardening` on `libaperitif.dylib` [ev_10cf9bebbf5367fab64817efeaf71567ae3969d2c53347942ede1751c9c56112], on `Aside.app/Contents/MacOS/Aside` [ev_5800e84db37e5cfd2e7966a0d57c4f925302d3f397ecdb19070fd7f18f5c3904], on `AsideUpdater` [ev_4dd03bfd859d8068db38a9046fecce34ca9890fb3d2edde810397e116faceada], on the Aperitif renderer helper [ev_397934fee7824c6ed689869b196f19c19a6ac8bb6b5400835dcb0e9e81fbd1ae], and on the Windows stub [ev_af90a50841eaadf939612d187647e85709844b6f74394c7013dc0a47b965694d] and carved `updater.exe` [ev_ecb12464820bdc1495f4225cc7ddd65c1cb3a64c3efc4d089f4b75d6201e1ca7].
- `inspect-pe-resources` on the stub (full evidence [ev_15ff62da2ff5084ef7698bd4251047a4e7bd2b95f56d38fc102b73f5c90abe65]), `inspect-pe-imports` on the stub [ev_fdb5a60909b6b3884ed12b2bf1b58855e12d832f8f91f5e950fb0a6bcb97dca2] and on `updater.exe` [ev_529f2ec15d80175cb0dc34d276a2aa75557c966f51f2c94eca73fa87f01a4518], `inspect-pe-overlay` on the stub [ev_22a5ea57c866b3b560761fa64ddd04e2ba062c6b519d827aa10b4251cf16bbf3], `inspect-pe-certificates` on `updater.exe` [ev_99d02c1c7538a6a91c762ac0ce8edd2ba553777935885e572f8bf416d4273d93].
- `audit-release-exposure` on the app bundle [ev_ce86842697c84388d0e36d4b6c92bcdca31e591e8601d579f5f04e3952b655de]; `inspect-artifact` on the app [ev_ea3095a0fabd34289bfca51cd23c653cbc8f6ccf8b57f2635f5f5eb87231716e] and on the stub (inspection with substeps).
- `inspect-macho-function-starts`, `inspect-native-initializers`, `trace-dylib-resolution` on `libaperitif.dylib` (these ran, outputs not separately digested).

What did not work, and why:

- `inspect-signature`, `inspect-plist`, `inspect-macho`: `capability_unavailable`, "Native macOS utilities require macOS." These need `codesign`/`plutil`/`lipo`, which this Linux host lacks.
- `inspect-asset-catalog` on `Assets.car`: "unsupported binary format".
- `inspect-pe-certificates` on the stub: `unsupported_target`, "PKCS#7 signedData is malformed: TBSCertificate extension critical must be omitted for FALSE or encoded as DER TRUE." The overlay analysis places a 24,128-byte certificate table at offset 11,401,728, so a signature is present but REA's parser rejects it. Not resolved.
- `inspect-binary-hardening` on `Aside Framework` (260 MB) exceeds REA's 64 MB default limit and was not run.

Substitutes written for this task (in `$N`):

- `macho.py`: Mach-O load commands, dylib and rpath lists, build version, UUID, section list, and the export trie (CONFIRMED against the `libaperitif` and framework exports).
- `sigparse.py`: SuperBlob walk, CodeDirectory (flags, identifier, team ID at CD+48), embedded entitlements, and CMS certificate subjects via `openssl pkcs7`. This reads the signature; it does **not** validate the signature chain, the code requirement, or resource hashes.
- Provisioning profiles decoded with `openssl smime -verify -noverify` (content read, CMS signature not checked).
- `sections.py`: Mach-O section extraction (used for the privileged helper's embedded plists).
- `7z` (7-Zip 23.01) was used to list and extract the Windows payload into fresh directories.

---

## 1. Chromium base, fork, Aside WebUI pages and private extension APIs

### What it does

Aside is a stock-architecture Chromium browser with an Aside feature layer compiled into the same framework binary. The framework is `$V/Aside Framework`, a 260 MB arm64 dylib with identity `at.studio.AsideBrowser.framework`. It exports three entry points: `_ChromeMain`, `_ChromeAppModeStart_v8`, `_ChromeWebAppShortcutCopierMain` (CONFIRMED by export-trie parse). The app's `CFBundleExecutable` is `Aside` (53,888 bytes), a small launcher binary; its exact relationship to the framework was not parsed further.

### Version and fork identity (step by step)

1. The app-mode template plist carries `CFBundleShortVersionString` = `158.0.8127.90` and `CFBundleVersion` = `8127.90` (CONFIRMED, `$V/Resources/app_mode-Info.plist`). The framework's own strings contain the same version (`$FS:124477`, `$FS:153084`).
2. Framework and updater Info.plists carry `SCMRevision` = `c1ff4094daf96842585398f5900fbe632f25e501-refs/branch-heads/8127_36@{#34}` (CONFIRMED). The branch is `8127_36`. I did not verify the upstream commit.
3. The app's own version is `1.0.1125.1` (`CFBundleShortVersionString`, `CFBundleVersion` = `1125.1`), and the Windows stub reports the same product version.
4. Build toolchain: `DTSDKName` = `macosx27.2`, `DTXcode` = `2720` / `DTXcodeBuild` = `27B52`, `LSMinimumSystemVersion` = `13.0`, `LSRequiresNativeExecution` = true (CONFIRMED, `$A/Contents/Info.plist`).
5. Fork footprint: `$FS` contains 8,980 unique `../../` source paths. 55 are Aside-named, in these directories: `chrome/browser/ui` (27), `chrome/browser/component_updater` (6), `chrome/browser/sync` (5), `chrome/browser/extensions` (5), `chrome/browser/profiles` (4), `chrome/browser/signin` (2), `chrome/browser/aside_posthog` (2), `components/aside_adblock/content` (2), `components/aside_posthog` (1), `chrome/browser/preloading` (1). This is a lower bound, since assert and log strings only keep some paths.

### Aside subsystems visible from source-path strings (CONFIRMED names, INFERRED roles)

- Accounts and sync: `aside_account_api.cc`, `aside_accounts_state_reader.cc`, `aside_account_password_gate.cc`, `aside_sync_auth_manager.cc`, `aside_sync_encryption_controller.cc`, `aside_sync_profile_service.cc`, `aside_sync_refresh_watchdog.cc`, `aside_cookie_sync_service.cc`.
- Daemon lifecycle: `component_updater/aside_daemon_launcher_mac.mm` (`LaunchAsideDaemonApp`), `aside_daemon_process_watcher.cc`, `aside_daemon_shutdown_request.cc`, `signin/aside_daemon_authorizer.cc`. See section 7.
- Profiles and import: `profiles/aside_profile_creation.cc`, `aside_profile_data_copier.cc`, `ui/webui/aside_importer/*` (Chromium and Firefox profile importers, `firefox_cookie_importer.cc`, `chromium_profile_migrator.cc`).
- Adblock: `components/aside_adblock/content/browser/aside_adblock_service.cc` and `renderer/aside_adblock_render_frame_observer.cc`. Mojo interface `aside_adblock.mojom.CosmeticFilterHost` (`$FS:243945`). Block message `Blocked by Aside` (`$FS:244054`).
- Analytics: `chrome/browser/aside_posthog/` and `components/aside_posthog/posthog_client.cc` (see the Telemetry table below).
- UI: `ui/views/tabs/aside_agent_tabs_button.cc`, `ui/views/frame/aside_tab_switcher*.cc`, `aside_sidebar_hover_controller.cc`, `aside_mini_popup_controller.cc`, `aside_profile_menu_view.cc`, `ui/autofill/aside_vault_settings_request.cc` (vault settings), and `aside_update_badge_model.cc`.
- Keystone-era component names: `component_updater/aside_component_installer.cc`, `aside_component_update_service.cc` (component directories `mac-arm64`, `Aside Daemon.app`, `aside-daemon`, `password-manager`, `agent-manager`; log file `aside_component_update.log`; cache `aside_component_crx_cache`).

### Private extension APIs (CONFIRMED names; INFERRED meaning)

Eight private extension namespaces have JSON schema definitions embedded in the binary (`$FS:126657`–`$FS:126664`):

| Namespace | Example members (CONFIRMED) | Likely role (INFERRED) |
|---|---|---|
| `asideAccount` | `asideAccount.ProfileInfo`, `asideAccount.JsonObject` | Account and profile state for the Aside account |
| `asideAdblock` | `AdblockState`, `AdblockDiagnostics`, `AddSubscriptionOptions`, `RequestTestResult`, `SaveCustomRulesOptions` (`$FS:126658`) | Adblock management UI API |
| `asideBrowserImport` | `asideBrowserImport.JsonObject` (`$FS:126659`) | Import from other browsers |
| `asideBrowserPreferences` | `TabStyle`, `VerticalTabInsertionPosition`, `KeyboardShortcut` (`$FS:126660`) | Browser layout and shortcut preferences |
| `asideMiniPopup` | `asideMiniPopup.State` (`$FS:126661`) | Mini popup window |
| `asideNotification` | (schema at `$FS:126662`) | Notifications |
| `asideOmnibox` | `submitQuery`, `queryAutocomplete`, `openLensSearch`, `setActiveModelMode`, `setActiveToolMode`, `openAutocompleteMatch` (`$FS:348095` and nearby) | Omnibox AI query entry; "model mode" and "tool mode" suggest model and tool selection |
| `asideWebView` | `attachTab`, `detach`, `getState`, `onDevToolsChanged` (`$FS:126664`) | Webview attach and detach |

Permissions that gate these APIs (CONFIRMED strings):

- `at.studio.Aside.ext.private.account`, `.adblock`, `.browser-import`, `.capture-tab-without-userinteraction`, `.launch-extension`, `.notification`, `.omnibox`, `.pref-get-set` (`$FS:223743` onward; the `permission:` forms are at `$FS:223803`–`$FS:223812`).
- `at.studio.Aside.blink.expose-wv` (`$FS:223741`, `$FS:223812`). The name suggests exposing a Blink feature to a web view; the exact gating is INFERRED.

The mapping from permission to namespace is INFERRED from names. Extension manifests for the two bundled extensions were not inspected here (out of scope).

### Aside WebUI pages and resource packs

- `chrome://aside-import-data/` (`$FS:93484`). The page is served from `$ex/aside_resources/16242.html`, `<title>Aside Importer</title>`, with `16243.js` (Lit, `chrome://resources/lit/v3_0/lit.rollup.js`). The first line of the HTML reads `Copyright 2026 At Your Side Inc.` (CONFIRMED).
- `chrome://aside-adblock` (`$FS:97064`).
- Toolbar entries `webui-toolbar:aside_extension` and `webui-toolbar:aside_search_sm` (`$FS:260471`, `$FS:260488`).
- `$ex/aside_resources/` holds 14 resources: ids 16230–16241 (12 PNG and SVG assets, the largest 721 KB) plus 16242.html and 16243.js. The pak alone does not map ids to names. `aside_symbol.svg` is the searchbox icon (`$FS` `//resources/cr_components/searchbox/icons/aside_symbol.svg`).
- Icon set: the binary contains a large `kAside*Icon` family (for example `kAsideAnthropicIcon` at `$FS:122281`, `kAsideClaudeIcon` at `$FS:122362`, `kAsideCodexIcon` at `$FS:122370`, `kAsideAppleIntelligenceIcon`). These look like provider icons for a model selector (INFERRED).

### Providers and libraries

Chromium 158 (BoringSSL, Mojo, Blink, V8, Skia, Dawn), Apple frameworks (AppKit, Metal, ScreenCaptureKit weakly, SkyLight weakly, CryptoKit, Security, LocalAuthentication, AuthenticationServices), Swift runtime (weak). PostHog (see below). Google endpoints inherited from Chromium (see section 4 and the telemetry table).

### Evidence

- `$A/Contents/Frameworks/Aside Framework.framework/Versions/1.0.1125.1/Resources/app_mode-Info.plist` — `CFBundleShortVersionString: '158.0.8127.90'`.
- `$V/Resources/Info.plist` — `SCMRevision: 'c1ff4094daf96842585398f5900fbe632f25e501-refs/branch-heads/8127_36@{#34}'`, `CFBundleIdentifier: 'at.studio.AsideBrowser.framework'`.
- `$A/Contents/Info.plist` — `CFBundleIdentifier: 'at.studio.AsideBrowser'`, `ASVersion: '1.0.1125.1'`, `NSPrincipalClass: 'BrowserCrApplication'`, `NSAppleScriptEnabled: True`, `OSAScriptingDefinition: 'scripting.sdef'`.
- `$FS:124477` — `158.0.8127.90`.
- `$FS:126657`–`$FS:126664` — `{"namespace":"asideAccount",…}` through `{"namespace":"asideWebView",…}`.
- `$FS:223741` — `at.studio.Aside.blink.expose-wv`; `$FS:223743` — `at.studio.Aside.ext.private.account`; `$FS:223803`–`$FS:223812` — `permission:at.studio.Aside.ext.private.*` and `permission:at.studio.Aside.blink.expose-wv`.
- `$FS:93484` — `chrome://aside-import-data/`; `$FS:97064` — `chrome://aside-adblock`.
- `$S/ex/aside_resources/16242.html:1` — `<!-- Copyright 2026 At Your Side Inc. -->`; `16242.html:7` — `<title>Aside Importer</title>`.
- `$FS:261562` — `../../chrome/browser/aside_posthog/aside_posthog_service.cc`; `$FS:263831` — `../../chrome/browser/component_updater/aside_daemon_launcher_mac.mm`.

### Open questions / limits

- Chromium patch delta cannot be computed without the upstream source. The Aside-named source paths are a lower bound.
- The framework exports and `_ChromeMain` symbol are present but I did not verify whether Aside patches the stock `chrome_main` path.

---

## 2. What "Aperitif" is

### Verdict

Aperitif is a **macOS Seatbelt sandbox shim and a family of helper-process variants**, not a second rendering engine and not an agent-side headless browser. Evidence and confidence:

- CONFIRMED: `libaperitif.dylib` (arm64, 87,632 bytes, UUID `4c4c444755553144a1ce0a6d8ae371ff`, install name `@executable_path/../Frameworks/Aside Framework.framework/Versions/1.0.1125.1/Libraries/libaperitif.dylib`). It has exactly one exported symbol, `_AperitifCheckInitialized`. It links only `/usr/lib/libsandbox.1.dylib` and `/usr/lib/libSystem.B.dylib`. It contains no Blink, V8, network or CDP symbols.
- CONFIRMED: its strings are sandbox-specific: `Failed to create seatbelt sandbox server`, `SandboxSerializer: Failed to deserialize policy`, `SandboxSerializer: Failed to apply compiled policy`, `SeatbeltExec: %s %s failed`, `Failed to install the delegating zone as default`, `org.chromium.sandbox`, `--seatbelt-client=`, and `_sandbox_init_with_parameters` / `_sandbox_apply` imports. It also carries PartitionAlloc's delegating malloc-zone code (`DelegatingDefaultZoneForPartitionAlloc`).
- CONFIRMED: the framework has the same switch (`--seatbelt-client=`, `$FS:117242`).
- CONFIRMED: four helper bundles link `libaperitif.dylib` and `Aside Framework` at load time (`@executable_path/../../../../Libraries/libaperitif.dylib`, `@executable_path/../../../../Aside Framework`). They import `_AperitifCheckInitialized`. These are the "Aside Helper (Aperitif …)" variants: `Aperitif`, `Aperitif Renderer`, `Aperitif GPU`, and `Aperitif Alerts`.
- CONFIRMED: the framework's feature list contains `kAperitifHelpers` (`$FS:182512`). That it is the switch that chooses these helper variants is INFERRED from the name and the adjacent helper-name strings.
- CONFIRMED: non-Aperitif helpers (`Aside Helper`, `(Renderer)`, `(GPU)`, `(Alerts)`) link only `libsandbox` and `libSystem`, so they load the framework at runtime rather than at link time (INFERRED from load commands).

### Process and helper table

| Helper bundle | Bundle ID (Info.plist) | Links framework + libaperitif | Signing flags | Entitlements |
|---|---|---|---|---|
| Aside Helper | `at.studio.AsideBrowser.helper` | no | 0x10a00 (runtime, restrict, kill) | `com.apple.security.cs.disable-library-validation` |
| Aside Helper (Renderer) | `at.studio.AsideBrowser.helper.renderer` | no | 0x10a00 | `com.apple.security.cs.allow-jit` |
| Aside Helper (GPU) | `at.studio.AsideBrowser.helper` | no | 0x10a00 | `com.apple.security.cs.allow-jit` |
| Aside Helper (Alerts) | `at.studio.AsideBrowser.framework.AlertNotificationService` | no | 0x12a00 | none |
| Aside Helper (Aperitif) | `at.studio.AsideBrowser.helper` | yes | 0x10a00 | `com.apple.security.cs.disable-library-validation` |
| Aside Helper (Aperitif Renderer) | `at.studio.AsideBrowser.helper.renderer` | yes | 0x10a00 | `com.apple.security.cs.allow-jit` |
| Aside Helper (Aperitif GPU) | `at.studio.AsideBrowser.helper` | yes | 0x10a00 | `com.apple.security.cs.allow-jit` |
| Aside Helper (Aperitif Alerts) | `at.studio.AsideBrowser.framework.AlertNotificationService` | yes | 0x12a00 | none |

All helpers have `LSUIElement` = 1 and `CFBundleShortVersionString` = `1.0.1125.1`.

### How it works (step by step, INFERRED where marked)

1. The browser process decides, via `kAperitifHelpers`, whether to launch a child from the Aperitif helper set or the standard set (INFERRED).
2. The child is launched with `--seatbelt-client=<fd>` (CONFIRMED switch name), which passes a handle for a sandbox policy.
3. The child calls the exported `AperitifCheckInitialized` (CONFIRMED import), which loads and applies the compiled Seatbelt profile through `sandbox_init_with_parameters` or `sandbox_apply`, and deserializes "source mode" policies through `SandboxSerializer` (CONFIRMED strings; INFERRED that this runs at helper start-up).
4. The helper runs Chromium code from the same framework binary.

The Aperitif helpers hard-link the framework, which means they run Chromium code in-process without the dlopen step used by the standard helpers (INFERRED). Their stated purpose is not documented in the binary.

### What it is not

- Not a second engine: there is one `Aside Framework` binary and one Blink and V8. The Aperitif helpers link the same framework.
- Not an agent-side headless browser: `libaperitif` has no remote-control API, no CDP symbols and no agent-facing exports. The framework contains stock Chromium headless sources (`chrome/browser/headless/*`), but no Aside entry point that uses them was found (INFERRED negative).
- The string `Aperitif` appears nowhere in the daemon source (`$S/pretty/pp-daemon-main.mjs`, zero matches) or the Agent Manager sources (one match, in an extracted framework-strings dump).

### Hardening of libaperitif (REA, CONFIRMED)

From [ev_10cf9bebbf5367fab64817efeaf71567ae3969d2c53347942ede1751c9c56112]: PIE not applicable (MH_DYLIB), stack execution disabled, heap execution disabled, no `__RESTRICT`, code signature present (presence only), not encrypted, no arm64e, stack protector enabled (`___stack_chk_fail` import). Hardened runtime was not assessed by REA (it defers to a signature reader that cannot run here); my CodeDirectory parse shows flags 0x0 (no runtime flag).

### Providers and libraries

Apple libsandbox (Seatbelt), libSystem, PartitionAlloc (Chromium allocator), Chromium logging.

### Evidence

- `$V/Libraries/libaperitif.dylib` — exported symbol `_AperitifCheckInitialized` (Mach-O export trie).
- `$V/Libraries/libaperitif.dylib` (strings) — `Failed to create seatbelt sandbox server`; `SandboxSerializer: Failed to apply compiled policy: %s`; `SeatbeltExec: %s %s failed`; `org.chromium.sandbox`.
- `$FS:117242` — `--seatbelt-client=`.
- `$FS:182512` — `kAperitifHelpers`.
- `$FS:206189`–`206191` — ` (Aperitif)`, ` (Aperitif Renderer)`, ` (Aperitif GPU)`; `$FS:244048` — ` (Aperitif Alerts)`.
- `$V/Helpers/Aside Helper (Aperitif).app/Contents/Info.plist` — `CFBundleDisplayName: 'Aside Helper (Aperitif)'`, `CFBundleIdentifier: 'at.studio.AsideBrowser.helper'`, `LSUIElement: '1'`.
- `$V/Helpers/Aside Helper (Aperitif).app/Contents/MacOS/Aside Helper (Aperitif)` — load commands `@executable_path/../../../../Libraries/libaperitif.dylib`, `@executable_path/../../../../Aside Framework`; import `_AperitifCheckInitialized`.
- `$V/Helpers/Aside Helper (Aperitif Renderer).app/Contents/MacOS/...` — entitlement `com.apple.security.cs.allow-jit: true`.

### Open questions / limits

- Which browser-side code selects Aperitif helpers, and for which site or process types, is not determined from strings alone.
- Whether Aperitif helpers host untrusted content differently from standard helpers was not established.

---

## 3. Code signing, team ID, entitlements, provisioning profiles, keychain

### What it does

Every Mach-O code object I parsed (app, framework, libaperitif, helpers, updater, privileged helper, daemon, Computer Use, Password Importer) is Developer ID signed under team **8CPD4K4TBB**. The app runs with hardened runtime and library validation enforced. It is not App-Sandboxed; the Chromium sandbox handles child processes instead.

### Signing summary (parsed with `sigparse.py`; chain and resource hashes not validated)

| Code object | Identifier | Team | CodeDirectory flags | Runtime | Notes |
|---|---|---|---|---|---|
| `Contents/MacOS/Aside` | `at.studio.AsideBrowser` | 8CPD4K4TBB | 0x12a00 | yes | kill, restrict, require-library-validation, runtime |
| `Aside Framework` | `at.studio.AsideBrowser.framework` | 8CPD4K4TBB | 0x0 | no | library-validation not enforced on the framework itself |
| `libaperitif.dylib` | `libaperitif` | 8CPD4K4TBB | 0x0 | no | |
| Helpers (see section 2) | | 8CPD4K4TBB | 0x10a00 or 0x12a00 | yes | |
| `AsideUpdater.app` | `at.studio.AsideUpdater` | 8CPD4K4TBB | 0x12a00 | yes | no entitlements |
| `AsideSoftwareUpdate.bundle` | `at.studio.AsideKeystone` | 8CPD4K4TBB | 0x12a00 | yes | no entitlements |
| Privileged helper | `at.studio.AsideBrowser.UpdaterPrivilegedHelper` | 8CPD4K4TBB | 0x12a00 | yes | no entitlements |
| Aside Daemon (`aside-daemon`) | `at.studio.AsideBrowser.daemon` | 8CPD4K4TBB | 0x10000 | yes | see section 7 |
| Aside Computer Use | `at.studio.AsideBrowser.computer-use` | 8CPD4K4TBB | 0x10000 | yes | see section 7 |
| Aside Password Importer (appex) | `at.studio.AsideBrowser.PasswordImporter` | 8CPD4K4TBB | 0x10000 | yes | App Sandbox on |

The CMS certificate chain (for the main app) is `Developer ID Application: At Inc. (8CPD4K4TBB)` → `Developer ID Certification Authority G2` → `Apple Root CA`. The signer name and the Windows signer name differ (see section 6).

### Entitlements

Main app (`Aside.app`, embedded entitlements, CONFIRMED):

- `com.apple.application-identifier` = `8CPD4K4TBB.at.studio.AsideBrowser`
- `com.apple.developer.web-browser.public-key-credential` = true
- `com.apple.security.device.audio-input`, `.bluetooth`, `.camera`, `.print`, `.usb` = true
- `com.apple.security.personal-information.location` and `.photos-library` = true
- `keychain-access-groups` = `8CPD4K4TBB.at.studio.AsideBrowser.{cryptography, devicetrust, secure-payment-confirmation, unexportable-keys, webauthn, webauthn-uvk}`
- **absent**: `com.apple.security.app-sandbox`, `com.apple.security.get-task-allow`, any `cs.allow-jit` or `disable-library-validation`.

Daemon and helpers:

- `aside-daemon`: `keychain-access-groups` = `…AsideBrowser.cryptography`; `com.apple.security.cs.allow-jit`, `allow-unsigned-executable-memory`, `disable-library-validation` = true.
- Computer Use: `com.apple.security.automation.apple-events`, `com.apple.security.personal-information.addressbook` = true.
- Password Importer: `com.apple.security.app-sandbox` = true, `com.apple.security.network.client` = true, `com.apple.developer.authentication-services.autofill-credential-provider` = true, keychain group `…AsideBrowser.cryptography`.

### Provisioning profiles (decoded plists; CMS signature not verified)

`embedded.provisionprofile` files are Developer ID profiles (`ProvisionsAllDevices` = true, zero `ProvisionedDevices`, one developer certificate each, `TeamIdentifier` = `8CPD4K4TBB`, `TeamName` = `At Inc.`, `Platform` = `OSX`):

- Main app profile: name `Aside Browser`, created 2026-10-04 09:32:23, expires 2044-09-29. Entitlements include `com.apple.developer.authentication-services.autofill-credential-provider` and `com.apple.developer.web-browser.public-key-credential`, and keychain groups `8CPD4K4TBB.*`. The profile grants autofill credential-provider rights that the signed entitlements do not request. The app can only use what its signature requests, so this is an observation rather than a defect.
- Daemon profile: name `Aside Daemon`, created 2026-05-05 10:04:15, expires 2044-04-30; keychain groups `8CPD4K4TBB.*`.
- Password Importer profile: name `Aside Password Importer`, created 2026-05-05 10:29:14, expires 2044-04-30.

### Keychain, Secure Enclave and post-quantum keys

- Keychain access groups above. The group names appear to map to Chromium features (INFERRED): `unexportable-keys` (`crypto/apple/unexportable_key_apple.mm`, `components/unexportable_keys/`), `webauthn` / `webauthn-uvk` (passkeys), `devicetrust` (enterprise device trust), `secure-payment-confirmation`, and `cryptography` (CONFIRMED names in `$FS:83618`).
- Secure Enclave: strings `CanCreateSecureEnclaveKeyPairBlocking`, `Crypto.SecureEnclaveOperation.Apple.` (`$FS:98591`), and `Device trust key rotation failed. The secure enclave is not supported.`.
- Post-quantum: the framework references CryptoKit `SecureEnclave.MLDSA65.PrivateKey` symbols (for example `$FS:394550`), a composite label `COMPSIG-MLDSA44-ECDSA-P256-SHA256` (`$FS:333741`), and BoringSSL ML-DSA and ML-KEM (`third_party/boringssl/src/crypto/evp/p_mldsa.cc`). The marketing claim of a post-quantum install key on macOS 26 is consistent with these symbols; that the install key uses them is INFERRED.
- Windows TPM: no NCrypt or Platform Crypto Provider usage was found in the stub or `updater.exe` (the TPM hits were noise). TPM-backed keys are unverified on Windows.

### Hardened runtime and library validation

Main app: runtime and REQUIRE_LV enforced, so only Apple-signed or same-team libraries load. The Aperitif helper and the daemon disable library validation, and the daemon also allows unsigned executable memory (Node SEA). These are the security-relevant relaxations.

### Info.plist highlights (CONFIRMED)

- `NSAppTransportSecurity` → `NSAllowsArbitraryLoads` = true in the main app and in the updater bundles.
- `LSFileQuarantineEnabled` = true.
- `ASWebAuthenticationSessionWebBrowserSupportCapabilities` → `IsSupported`, `EphemeralBrowserSessionIsSupported`, `CallbackURLMatchingIsSupported` = true.
- `CFBundleURLTypes` = `http`, `https`, `file`.
- `NSBonjourServices` = `_googlecast._tcp`.
- Usage strings are in `Contents/Resources/en.lproj/InfoPlist.strings`, not in the top-level Info.plist: camera, microphone, audio capture, location, Bluetooth (always and peripheral), local network, and web-authn public key credential. All read `"Once Aside has access, websites will be able to ask you for access."` except local network (`"This will allow you to select from available devices and display content on them."`).

### Providers and libraries

Apple code signing (`codesign`, `security`), CryptoKit, Security.framework, Keychain Services, LocalAuthentication, AuthenticationServices.

### Evidence

- `$N/sig-main.txt` (sigparse output) — `"identifier": "at.studio.AsideBrowser"`, `"teamID": "8CPD4K4TBB"`, `"flags": "0x12a00"`.
- `$A/Contents/MacOS/Aside` embedded entitlements — `keychain-access-groups` list (as above); `com.apple.security.device.camera: true`.
- `$N/prov/app.plist` — `Name: Aside Browser`, `TeamName: At Inc.`, `Entitlements.keychain-access-groups: ['8CPD4K4TBB.*']`.
- `$N/prov/daemon.plist`, `$N/prov/pwimp.plist` — as above.
- `$FS:83618` — `8CPD4K4TBB.at.studio.AsideBrowser.cryptography`.
- `$FS:98591` — `Crypto.SecureEnclaveOperation.Apple.`.
- `$FS:333741` — `COMPSIG-MLDSA44-ECDSA-P256-SHA256`.
- `$FS:394550` — `_$s9CryptoKit13SecureEnclaveO7MLDSA65O10PrivateKeyV…` (CryptoKit SecureEnclave MLDSA65 PrivateKey).
- `$A/Contents/Resources/en.lproj/InfoPlist.strings` — `NSCameraUsageDescription = "Once Aside has access, websites will be able to ask you for access.";`.

### Open questions / limits

- Signature validity, CMS chain trust, and resource-seal integrity were not verified (no `codesign` available).
- Whether the TLS and Keychain entitlements behave as the profile declares was not tested.

---

## 4. The updater

### What it does

Aside updates its macOS and Windows installs through Chromium's updater, adapted for Aside. The updater speaks the Omaha 4 protocol to `https://browser-omaha.aside.com`. A Google Keystone compatibility shim is bundled, and a privileged helper performs system-scope installs.

### Components (macOS, `$V/Helpers/…`)

- `AsideUpdater.app` (`at.studio.AsideUpdater`, LSUIElement, arm64 Mach-O, 5,357,232 bytes). Chromium updater code, including `updater::UpdaterImpl`, `updater.proto.Omaha4UsageStatsMetadata`, and log strings `Sending Omaha request:` and `Omaha response received:`.
- `AsideUpdater.app/Contents/Helpers/AsideSoftwareUpdate.bundle` (`at.studio.AsideKeystone`, version `1.0.1125.1`). Contains `Helpers/ksadmin` (2,588,304 bytes; `MacOS/ksadmin` is a symlink to `../Helpers/ksadmin`), `Helpers/ksinstall` (1,729,744 bytes), and `Resources/AsideSoftwareUpdateAgent.app` (`at.studio.AsideKeystone.Agent`).
- Keystone shim strings: `Reinstalling Keystone shims.`, `Failed to launch ksinstall.`, `Keystone path '`, `Keystone.ticketstore`, `.keystone_install` / `.keystone_postinstall` / `.keystone_preinstall`, launchd plist names `at.studio.AsideKeystone.agent.plist`, `at.studio.AsideKeystone.daemon.plist`, `at.studio.AsideKeystone.xpcservice.plist`, and a legacy name `com.google.Keystone` (`asideupdater.strings.txt:4832`, `:4871`–`:4893`, `:5119`, `:5124`).
- Mach services and XPC names: `at.studio.AsideUpdater.update`, `at.studio.AsideUpdater.update-internal.`, `at.studio.AsideUpdater.wake`, `at.studio.AsideUpdater.wake.system`.
- Privileged helper: `Contents/Library/LaunchServices/at.studio.AsideBrowser.UpdaterPrivilegedHelper` (see below).
- `install.sh` (see section 5) is run by the app when moving from a disk image (`$FS:262176` "Could not locate install.sh"; `$FS:262192` "install.sh: exit status").
- No Sparkle updater is present (the 15 "sparkle" hits are sparkle icons).

### Privileged helper

- Bundle: `Contents/Library/LaunchServices/at.studio.AsideBrowser.UpdaterPrivilegedHelper` (arm64; embedded `__TEXT,__info_plist` and `__TEXT,__launchd_plist` sections).
- Main app `Info.plist` → `SMPrivilegedExecutables` = `{"at.studio.AsideBrowser.UpdaterPrivilegedHelper": "identifier \"at.studio.AsideBrowser.UpdaterPrivilegedHelper\""}` (CONFIRMED).
- Helper `__TEXT,__info_plist` → `SMAuthorizedClients` = `identifier "at.studio.AsideBrowser"`, `identifier "at.studio.AsideBrowser.beta"`, `identifier "at.studio.AsideBrowser.canary"`, `identifier "at.studio.AsideBrowser.dev"`.
- Helper `__TEXT,__launchd_plist` → `Label` = `at.studio.AsideBrowser.UpdaterPrivilegedHelper`, `MachServices` = `at.studio.AsideBrowser.UpdaterPrivilegedHelper`.
- Observation (INFERRED security note): the client requirements are identifier-only, with no anchor to Apple and no Team ID. Any Developer ID signer can choose a bundle identifier, so identifier-only requirements are weaker than anchored ones. Whether the helper performs extra checks in code was not verified.
- Installation references `_SMJobBless` (framework strings `$FS:395756`, `$FS:397886`); the framework also references `_AuthorizationExecuteWithPrivileges` (base/mac/launchd.cc paths).

### Feed URLs and what they are used for

| URL | Where found | Role |
|---|---|---|
| `https://browser-omaha.aside.com` | `$FS:94486`; `asideupdater.strings.txt:4877`; stub strings | Aside Omaha endpoint (update checks, app install metadata) (CONFIRMED string, INFERRED request semantics) |
| `https://tools.google.com/service/update2` | `asideupdater.strings.txt:5584`; `ksinstall.strings.txt:895`; agent and ksadmin | Google update endpoint used by the Keystone and Chromium updater code (CONFIRMED string; use INFERRED) |
| `https://update.googleapis.com` | Windows stub (`stub.strings.txt`) | Chromium stock updater endpoint (CONFIRMED string; use INFERRED) |
| `https://clients2.google.com/cr/staging_report` | `asideupdater.strings.txt` | Chromium staging report (CONFIRMED string) |
| `https://dl.google.com/update2/installers/icons/` | framework and Windows stub | Chromium icon fetch (CONFIRMED string) |
| `https://play.googleapis.com/staging/log/` | framework | Chromium logging (CONFIRMED string) |

The Omaha app GUID for Aside is `{822e45a2-1677-4f9e-8052-23cf82713869}` with `appname=Aside`, `needsadmin=prefers`, `usagestats=0` (CONFIRMED in the Windows stub and `updater.exe`). The macOS value is not separately confirmed (INFERRED same product GUID).

Windows-side registry locations seen in the stub (`stub.u16.strings.txt`): `Software\Aside\Update\`, `Software\Aside\Update\ClientState\`, `Software\Aside\Update\ClientStateMedium\`, `Software\Aside\Enrollment\`, `Software\Policies\Aside\Update\`, `Software\Policies\Aside\CloudManagement\` (policy and enrollment keys). These are the enterprise management hooks.

### Steps (macOS, INFERRED from strings, CONFIRMED components)

1. Launchd starts `AsideUpdater` (LSUIElement agent) and the Keystone agent.
2. The updater reads its ticket store (`Keystone.ticketstore`) and the `ASIDE_USAGE_STATS_ENABLED` setting.
3. Omaha check: POST to `browser-omaha.aside.com` with an Omaha 4 request carrying `UsageStats` metadata (`app_version`, `cpu_architecture`, `os_version`, `platform`, `o4_omaha_cohort_id`).
4. Install: a system-scope install goes through the privileged helper; a user-scope install runs `install.sh` to copy the bundle.
5. Keystone compatibility: `ksinstall` is run to reinstall shims for Keystone clients.

### Windows updater (for comparison)

- Services: `Aside Updater Service`, `Aside Updater Internal Service` (description "Keeps your Aside software up to date…"), scheduled tasks `AsideUpdateTaskMachine` and `AsideUpdateTaskUser`, COM server `AsideUpdate.Update3WebMachine` / `Update3WebUser`, install directory `\Aside\AsideUpdater\bin\updater.exe`.

### Providers and libraries

Chromium updater (`chrome/updater`), Keystone compatibility (`chrome/updater/mac/keystone`), Omaha 4 protocol and protobufs, Google update endpoints. Apple `ServiceManagement` (SMJobBless), `Security`, `SystemConfiguration`, `CFNetwork`.

### Evidence

- `$V/Helpers/AsideUpdater.app/Contents/Info.plist` — `CFBundleIdentifier: 'at.studio.AsideUpdater'`, `LSUIElement: True`.
- `$V/Helpers/AsideUpdater.app/Contents/Helpers/AsideSoftwareUpdate.bundle/Contents/Info.plist` — `CFBundleIdentifier: 'at.studio.AsideKeystone'`.
- `$V/Helpers/…/Helpers/ksadmin` and `ksinstall` — present; `MacOS/ksadmin` symlink target `../Helpers/ksadmin`.
- `$N/asideupdater.strings.txt:4877` — `https://browser-omaha.aside.com`; `:4832` — `Reinstalling Keystone shims`; `:5119` — `Failed to launch ksinstall`.
- `$A/Contents/Info.plist` — `SMPrivilegedExecutables: {'at.studio.AsideBrowser.UpdaterPrivilegedHelper': 'identifier "at.studio.AsideBrowser.UpdaterPrivilegedHelper"'}`.
- privileged helper `__info_plist` — `SMAuthorizedClients` (four identifier entries).
- `$N/stub.strings.txt:39481` — `\appguid={822e45a2-1677-4f9e-8052-23cf82713869}&appname=Aside&needsadmin=prefers&usagestats=0`.
- `$N/stub.u16.strings.txt:264` — `Software\Policies\Aside\Update\`.

### Open questions / limits

- The Omaha request path (`/service/update2`-style) is not visible as a string; the full request shape was not captured.
- Whether `tools.google.com` and `update.googleapis.com` are contacted at runtime, or are only compiled-in fallbacks, was not determined.
- Helper requirement strength (identifier-only) was not tested.

---

## 5. AppleScript, preloaded components, fonts and install.sh

### AppleScript

- `Contents/Resources/scripting.sdef` (16,777 bytes, referenced by `OSAScriptingDefinition`). It is the stock Chromium dictionary: `Standard Suite` (core), and `Chromium Suite` (code `CrSu`). It has no Aside-specific class or command (grep for "Aside" returns zero matches).
- Classes: application, window, tab (`CrTb`), bookmark folder (`CrBF`), bookmark item (`CrBI`).
- Commands include `reload`, `go back`, `go forward`, `view source`, `stop`, `undo`, `redo`, and `execute` (code `CrSuExJa`, `sdef` line 334).
- `execute` takes a tab specifier and a `javascript` parameter (`JvSc`) and returns `any`. Via AppleScript, a script can run arbitrary JavaScript in a tab. The app's cocoa handler is `handlesExecuteJavascriptScriptCommand:`.
- The app declares `NSAppleScriptEnabled` = true.

### Preloaded components

- `Libraries/IwaKeyDistribution/`: manifest `"name": "Iwa Key Distribution"`, `"version": "2026.10.12.0"`, `"is_preloaded": true`, payload `iwa-key-distribution.pb` (3,917 bytes). Stock Chromium component (name and layout). INFERRED: list of signing keys for Isolated Web Apps.
- `Libraries/PrivacySandboxAttestationsPreloaded/`: `"name": "Privacy Sandbox Attestations"`, `"version": "2025.7.18.0"`, `"pre_installed": true`, payload `privacy-sandbox-attestations.dat` (7,624 bytes). Stock Chromium.
- `Libraries/MEIPreload/`: `"name": "MEI Preload"`, `"version": "1.0.7.1652906823"`, `"update_url": "https://clients2.google.com/service/update2/crx"`, `"description": "Contains preloaded data for Media Engagement"`, payload `preloaded_data.pb` (8,254 bytes). Stock Chromium, but its update URL is a Google endpoint (CONFIRMED).

### Fonts

- 18 Geist TTF files in `$V/Resources/` (`Geist-Thin`, `ExtraLight`, `Light`, `Regular`, `Medium`, `SemiBold`, `Bold`, `ExtraBold`, `Black`, each with an `Italic` variant), registered by `chrome/app/geist_font_registration_mac.mm` (`$FS:153126`, message `Failed to register Geist font resource:`).
- The Password Manager extension ships Geist Mono (`geist-mono-CNic6Mot.ttf`) and a Geist Latin variable WOFF2 (`geist-latin-wght-normal-Dm3htQBi.woff2`) under `Libraries/AsidePasswordManager/assets/`. The Agent Manager assets also reference Geist.

### install.sh

- `$V/Resources/install.sh` (6,356 bytes), `#!/bin/bash -p`, header "Copyright 2011 The Chromium Authors", BSD license. It is the stock Chromium installer script (it references `chrome/installer/mac/keystone_install.sh`).
- Behaviour: requires absolute `SRC` and non-existing `DEST`; copies with `rsync --links --recursive --perms --times`; calls `lsregister -f DEST`; sets permissions (`a+rX,u+w,go-w`), and makes the bundle admin-writable when installed under `/Applications` and not run as root (or root-owned when run as root).
- The app invokes it when running from a disk image (strings `$FS:262176`, `$FS:262192`).

### Providers and libraries

Chromium scripting (`OSAScriptingDefinition`), Geist (Vercel typeface, OFL; attribution INFERRED from the name), rsync, lsregister.

### Evidence

- `$A/Contents/Resources/scripting.sdef:334` — `<command name="execute" code="CrSuExJa" description="Execute a piece of javascript.">`.
- `$A/Contents/Resources/scripting.sdef:191` — `<suite name="Chromium Suite" code="CrSu"`.
- `$V/Libraries/MEIPreload/manifest.json` — `"update_url": "https://clients2.google.com/service/update2/crx"`.
- `$V/Libraries/IwaKeyDistribution/manifest.json` — `"version": "2026.10.12.0"`.
- `$V/Libraries/PrivacySandboxAttestationsPreloaded/manifest.json` — `"version": "2025.7.18.0"`.
- `$V/Resources/install.sh:1-2` — `#!/bin/bash -p`; `:3` — `# Copyright 2011 The Chromium Authors`.
- `$FS:153121`–`$FS:153126` — Geist font names and `chrome/app/geist_font_registration_mac.mm`.

### Open questions / limits

- The IWA key set and the attestation data were not decoded (protobuf, not decoded here).

---

## 6. Windows installer (`dl/AsideInstaller-x64.exe`)

### What it is

`AsideInstaller-x64.exe` is a 11,425,856-byte PE32+ (x86-64) stub, product name `Aside Installer (x64)`, version `1.0.1125.1`. It is not the Aside browser. It is a Chromium-updater setup wrapper: it carries Chromium updater code, an embedded compressed updater, and an uninstall script. Installer technology: a custom self-extracting wrapper around Chromium's own updater setup. No MSI, NSIS, Inno or WiX markers were found (CONFIRMED by string search).

### Structure

- Sections (REA overlay, `inspect-pe-overlay`): `.text`, `.rdata`, `.data`, `.pdata`, `.fptable`, `.ltfsmap`, `.tls`, `CPADinfo`, `LZMADEC`, `_RDATA`, `malloc_h`, `.rsrc`, `.reloc` (13 sections). Several non-standard section names (`CPADinfo`, `LZMADEC`, `malloc_h`, `.ltfsmap`) appear; their origin was not determined; none of the Chromium or Aside strings I checked explains them.
- Overlay: one range, the certificate table, at offset 11,401,728, size 24,128 (REA). No appended payload beyond the table.
- Resources (REA full evidence): 333 resources, 318 of type RT_STRING (6), 10 RT_ICON (3), 1 RT_BITMAP (2), 1 RT_GROUP_ICON (14), 1 RT_VERSION (16), 1 RT_MANIFEST (24), plus one custom type named `B7` (UTF-16 `B7`) with one resource named **`UPDATER.PACKED.7Z`**, 2,975,851 bytes, sha256 `1631c2d9ad3752ad1c772019288cb3eab96b1dbd057827390f587408ee59cd6b`, language 1033.
- Hardening (REA): DYNAMIC_BASE, HIGH_ENTROPY_VA, NX, Control Flow Guard enabled (`IMAGE_GUARD_CF_INSTRUMENTED`), Authenticode and debug directories present; FORCE_INTEGRITY and NO_SEH disabled.

### Nested payload

1. `UPDATER.PACKED.7Z` (carved from the `B7` resource) is a 7z archive, method `LZMA:10m BCJ2`, containing a single file `updater.7z` (10,201,719 bytes).
2. `updater.7z` (method Copy) contains `bin/uninstall.cmd` (651 bytes) and `bin/updater.exe` (10,200,880 bytes, PE32+ x86-64, sha256 `a3a8289a26275c3e1adf399cebe91f8d2960a9c2594d8914cf2696a2a7d8bd6a`).
3. `uninstall.cmd` deletes a directory passed as `--dir`, only if the path contains `\Aside\AsideUpdater`. It retries 30 times, one second apart.

`updater.exe` imports 24 DLLs (586 imports, 2 delay-load). Network: WINHTTP.dll (WinHttpOpen, WinHttpConnect, WinHttpSendRequest, WinHttpReceiveResponse, WinHttpGetProxyForUrl, WinHttpCrackUrl, WinHttpSetStatusCallback). Services: ADVAPI32 and KERNEL32. Also WS2_32 and Secur32, WTSAPI32, USERENV.

The stub itself imports WinHTTP (WinHttpOpen, WinHttpSendRequest, WinHttpReadData, WinHttpGetProxyForUrl, WinHttpSetStatusCallback), so it can make HTTP requests itself. It also imports `CreateServiceW`, `CreateProcessW`, `ShellExecuteExW`, `RegCreateKeyExW`, `CreateEnvironmentBlock`, and the WTS session APIs (`WTSGetActiveConsoleSessionId`, `WTSQuerySessionInformationW`).

### Where it downloads from

- Stub (`$N/stub.strings.txt`): the Omaha endpoint `https://browser-omaha.aside.com` and the app GUID string (`$N/stub.strings.txt:39481`). The Chromium-stock hosts `https://update.googleapis.com`, `https://dl.google.com/update2/installers/icons/`, `https://clients2.google.com/cr/staging_report` also appear.
- The updater is embedded, so it does not need a download. The Aside browser payload is **not** in the stub (the stub has only the updater), so it must come from Omaha at runtime (INFERRED from the resource sizes and the WinHTTP imports).

### Signature

- REA `inspect-pe-certificates` rejected the stub's PKCS#7 blob as malformed (see Method). The certificate table is present (overlay range).
- `updater.exe`'s PKCS#7 parses. Signer: CN `AT YOUR SIDE INC` (organization `AT YOUR SIDE INC`, San Francisco, California, US), with the chain `Microsoft ID Verified Code Signing PCA 2021` → `Microsoft ID Verified CS AOC CA 03` → `Microsoft Identity Verification Root Certificate Authority 2020` (CONFIRMED structure; signature and digest validity **not** verified). The chain shape suggests Microsoft's managed code-signing service (INFERRED).
- The macOS signer name is `At Inc.` (section 3). The Windows signer name is `AT YOUR SIDE INC`. Both are legal names from the same company (INFERRED). The Chromium-derived code shows the copyright line `At Your Side Inc.` (section 1).

### Evidence

- `$N/pe-res-full.out` — resource record `type: "B7"`, `name: "UPDATER.PACKED.7Z"`, `payload.location.bytes: 2975851`, `payload.sha256: 1631c2d9…`.
- `$N/carve/UPDATER.PACKED.7Z.bin` — 7z header `377abcaf271c`; `7z l` output: `Method = LZMA:10m BCJ2`.
- `$N/carve/l1/updater.7z` — `7z l` output: `bin/updater.exe` 10,200,880 bytes; `bin/uninstall.cmd` 651 bytes.
- `$N/carve/l2/bin/uninstall.cmd` — `rem Deletes recursively the directory specified by the --dir command line argument…`; `@echo %Directory% | FindStr /L \Aside\AsideUpdater`.
- `$N/pe-imp.out` (summary) — 18 DLLs, 453 imports, imphash `07ffd2d48485ea0b3ec428e22defa699`.
- `$N/pe-cert-upd.out` — signer `organizationName=AT YOUR SIDE INC`.
- `$N/stub.u16.strings.txt:551` — `UPDATER.PACKED.7Z`; `:552` — `updater.7z`; `:385` — `\bin\updater.exe`; `:356` — `cmd.exe` (UTF-16 strings of the stub).
- `$N/stub.u16.strings.txt` — `Aside Installer (x64)`, `AsideUpdater`, `Software\Aside\Update\ClientState\`, `Software\Policies\Aside\Update\`.

### Providers and libraries

Chromium updater (`chrome/updater`), LZMA SDK / 7-Zip container, WinHTTP, Microsoft Authenticode (Microsoft code-signing CA chain), Windows services and scheduled tasks, COM Update3Web.

### Open questions / limits

- The stub's signature was not validated; REA's parser rejects it, so whether it is valid on Windows is unknown.
- Whether the stub fetches anything other than Omaha metadata was not confirmed (no runtime observation).

---

## 7. Daemon wrapper apps: Aside Daemon.app and Aside Computer Use.app

### Aside Daemon.app

- Path: `$V/Libraries/AsideDaemon/mac-arm64/Aside Daemon.app`.
- `Info.plist`: `CFBundleIdentifier` = `at.studio.AsideBrowser.daemon`, `CFBundleExecutable` = `aside-daemon`, `CFBundleShortVersionString` = `1.26.1124`, `CFBundleVersion` = `1.26.1124.1745`, `LSUIElement` = true, `LSMinimumSystemVersion` = `13.0`. No usage descriptions.
- Sub-app: `Contents/Applications/Aside Password Importer.app` (bundle `at.studio.AsideBrowser.PasswordImporter`, App Sandbox on, network client on, autofill credential provider; section 3).
- `manifest.json` (`$V/Libraries/AsideDaemon/mac-arm64/manifest.json`): `"name": "Aside Daemon"`, `"version": "1.26.1124.1745"`, `"accept_arch": ["arm64"]`, `"platform": "mac"`. This is the component manifest that the component updater reads.
- Signature: identifier `at.studio.AsideBrowser.daemon`, team `8CPD4K4TBB`, flags 0x10000 (runtime). Entitlements: `allow-jit`, `allow-unsigned-executable-memory`, `disable-library-validation`, keychain group `…AsideBrowser.cryptography`.
- Packaging: the daemon is a Node.js single-executable (the daemon JS is out of scope for this report). REA's source-map samples are all under `Aside Daemon.app/Contents/Resources/native/node-pty/lib/` (see "Exposure and secrets scan").
- Launch and control (CONFIRMED from the browser's native code): `aside_daemon_launcher_mac.mm` calls `LaunchAsideDaemonApp` (LaunchServices), then the browser polls `http://127.0.0.1:21420/health` and sends `http://127.0.0.1:21420/shutdown` at exit (`$FS:94485`, `$FS:94490`). The browser presents a session token named `AsideDaemonSessionToken` (`$FS:95940`) via `aside_daemon_authorizer.cc` (`$FS:267895`). How the token is transmitted (header or body) is INFERRED as unknown. Child-process watcher and bounded shutdown (`aside_daemon_process_watcher.cc`, `aside_daemon_shutdown_request.cc`).
- Delivery: as a component, `aside_component_installer.cc` (`$FS:263689`) with component directories `mac-arm64`, and `disableBundledAsideComponent` (`$FS:244135`) as a switch to disable bundled copies.

### Aside Computer Use.app

- Path: `$V/Libraries/AsideDaemon/mac-arm64/Aside Computer Use.app`.
- `Info.plist`: `CFBundleIdentifier` = `at.studio.AsideBrowser.computer-use`, `CFBundleExecutable` = `aside-computer-use`, `CFBundleShortVersionString` = `1.26.1124`, `CFBundleVersion` = `1.26.1124.1745`, `LSUIElement` = true, `LSMultipleInstancesProhibited` = true.
- Usage descriptions (CONFIRMED):
  - `NSAccessibilityUsageDescription`: "Aside uses Accessibility to read and control the apps you approve for a task, and to record semantic controls and visible app content when Context Awareness is enabled."
  - `NSInputMonitoringUsageDescription`: "Aside uses Input Monitoring to record short typed runs and shortcuts when Context Awareness is enabled."
  - `NSContactsUsageDescription`: "Aside uses Contacts to find people by name when you ask it to send a message."
  - `NSAppleEventsUsageDescription`: "Aside uses Messages.app to send the texts you ask Aside to send."
- Signature: identifier `at.studio.AsideBrowser.computer-use`, team `8CPD4K4TBB`, flags 0x10000. Entitlements: `com.apple.security.automation.apple-events` and `com.apple.security.personal-information.addressbook` (no App Sandbox).
- Resources include `MenuBarIcon.png`, `automation.png`, `contacts.png`, `full-disk-access.png`, `imessage.png` (INFERRED: onboarding assets for permissions).

### Evidence

- `$V/Libraries/AsideDaemon/mac-arm64/Aside Daemon.app/Contents/Info.plist` — `CFBundleIdentifier: 'at.studio.AsideBrowser.daemon'`, `CFBundleShortVersionString: '1.26.1124'`.
- `$V/Libraries/AsideDaemon/mac-arm64/manifest.json` — `"version": "1.26.1124.1745"`.
- `$V/Libraries/AsideDaemon/mac-arm64/Aside Computer Use.app/Contents/Info.plist` — `NSContactsUsageDescription`, `NSAppleEventsUsageDescription`, `NSInputMonitoringUsageDescription`, `NSAccessibilityUsageDescription`.
- Daemon signature summary (`$N/sumsig.py` output) — `id=at.studio.AsideBrowser.daemon team=8CPD4K4TBB flags=0x10000 runtime=True`; entitlements `allow-jit`, `allow-unsigned-executable-memory`, `disable-library-validation`.
- `$FS:94485` — `http://127.0.0.1:21420/health`; `$FS:94490` — `http://127.0.0.1:21420/shutdown`; `$FS:95939` — `http://127.0.0.1:21420`; `$FS:95940` — `AsideDaemonSessionToken`; `$FS:263830` — `LaunchAsideDaemonApp`; `$FS:263689` — `aside_component_installer.cc`.

---

## Exposure and secrets scan

- `audit-release-exposure` (REA, [ev_ce86842697c84388d0e36d4b6c92bcdca31e591e8601d579f5f04e3952b655de]): `javascript.source_maps` = **exposed**, severity medium, 19 `.map` files, all under `Libraries/` (the daemon's `node-pty` folder in the sample), with `sourcesContent` absent (`embedded: 0`). The other checks are "unknown" or "not assessed" because the Electron and native checks did not apply to this bundle.
- Secret-pattern scan of the framework strings: the only credential-shaped value is one PostHog project key beginning `phc_…` at `$FS:94292`. It is a client-side analytics key (INFERRED, PostHog keys are designed to be embedded). The other hits were false positives (`task-manager`, `optimization-guide`). No private keys, AWS keys, Google API keys, or GitHub tokens were found in the framework, the updater binaries, or the stub.

## Telemetry and network endpoints from native code (CONFIRMED strings)

| Endpoint | Source | Purpose (INFERRED unless stated) |
|---|---|---|
| `https://us.i.posthog.com/batch/` | `$FS:94291` | PostHog event batch ingest, from `aside_posthog` |
| PostHog event names and props: `$identify`, `$process_person_profile`, `$is_identified`, `browser_active`, `browser_native`, `anonymous_activity`, `last_activity`, `app_version`, `distinct_id`, `$lib_version`, `user_id`, `account_key` | `$FS:261576`–`$FS:261590` | Browser activity tracking |
| `ASIDE_HOME/analytics/settings.json` (path via `ASIDE_HOME`), `anonymous_id` | `$FS:261565`, `$FS:261573`–`$FS:261575` | Local analytics settings and anonymous identifier |
| `https://browser-crashpad.aside.com` | `$FS:62503` | Crash reporting (crashpad upload) |
| `https://browser-sync.asidehq.com/` | `$FS:225383` | Aside sync service |
| `https://browser-omaha.aside.com` | `$FS:94486` | Updates |
| `https://aside.com/whats-new`, `https://docs.aside.com/`, `https://docs.aside.com/changelog/native` | `$FS:96281`, `$FS:96457` | Links from the UI |
| `http://127.0.0.1:21420` | `$FS:94485`, `$FS:95939` | Local daemon control API |

Stock Chromium hosts (Google sync, safe browsing, translate, component updater and others) are present throughout and are not analysed here.

## Open questions and limits

1. **Signatures not validated.** I parsed CodeDirectory flags, entitlements and CMS subjects, but did not validate chains, requirements, resource seals or the Windows Authenticode digests. The "signer" fields are as embedded.
2. **REA gaps on this host.** Native macOS readers (`inspect-signature`, `inspect-plist`, `inspect-macho`) cannot run on Linux. My Python parsers replace the parts I needed. Hardening of `Aside Framework` (260 MB) was not run because of REA's 64 MB limit.
3. **Windows stub signature.** REA reports its PKCS#7 as malformed. Not resolved.
4. **Aperitif purpose.** Confirmed as a Seatbelt shim and helper family. The reason the Aperitif helpers hard-link the framework, and what content they handle, is not established from static analysis.
5. **Omaha request shape and real endpoints.** Only the host strings are confirmed. The request path, payload and whether `tools.google.com` / `update.googleapis.com` are contacted at runtime are open.
6. **Privileged helper trust.** Identifier-only requirements (`SMAuthorizedClients`) are a review item. Whether the helper enforces extra checks in code was not examined.
7. **Chromium version semantics.** 158.0.8127.90 is the version string; the upstream commit `c1ff4094…` and the Aside patch delta were not verified.
8. **Feature names.** Many roles (adblock, omnibox model/tool modes, Context Awareness, provider icons) are INFERRED from names and strings only.
9. **Not in scope here**: daemon JavaScript, the two extensions, the marketing claims beyond native evidence, and the Windows TPM claim (no evidence found).
