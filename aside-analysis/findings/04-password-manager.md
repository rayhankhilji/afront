# 04 - Aside Vault (Password Manager component extension)

Scope: `$V/Libraries/AsidePasswordManager` (MV3 extension "Aside Vault", v1.26.1124.1745), plus the daemon code it talks to.

Path shorthands used below:
- `S=/tmp/claude-0/-home-user-afront/92e7ab97-57c5-5073-bd37-642e6c082d99/scratchpad`
- `EXT` = `$V/Libraries/AsidePasswordManager`
- `PW` = `$S/pretty/pp-pwmgr-background.js` (50,815 lines, pretty-printed `EXT/background.js`)
- `DM` = `$S/pretty/pp-daemon-main.mjs` (pretty-printed daemon bundle)
- `AM` = `$S/pretty/pp-agentmgr-background.js` (Agent Manager extension)
- `F2` = `$S/pretty/pp-pwmgr-fido2.txt` (my crude line-split of `EXT/fido2-page-script.js`, made for this report)

Labels: CONFIRMED = code seen doing it. INFERRED = suggested by names/strings only.

## Summary

- Aside Vault is a thin Chromium-extension front end. The real vault engine (SQLite store, Argon2id unlock, key hierarchy, sync, agent-access policy, audit log) lives in the Node daemon. The extension talks to the daemon over authenticated local HTTP, `http://127.0.0.1:21420/trpc`. CONFIRMED.
- The extension also has a "standalone" backend mode. It keeps the unlock key in extension storage and talks to `https://api.aside.com/pwm/v1/trpc` directly. CONFIRMED that it exists. Which mode is used at runtime was not determined.
- Crypto: Argon2id (libsodium `crypto_pwhash`, 3 iterations, 64 MiB, parallelism 4 recorded) derives a key from the master password. HKDF-SHA256 splits it. A random 32-byte root key is wrapped by that key. Vault keys and items are encrypted with XChaCha20-Poly1305. X25519 sealed boxes (libsodium `crypto_box_seal`) are used for sharing and group keysets. Biometric unlock goes through a native macOS helper. The Secure Enclave is used for the daemon's installation data key, not directly for the vault key. See section 1 for the exact limits of that claim.
- Agent sign-in is real and works as marketed, with one important refinement. The agent calls `passwordManager.autofillItem(...)` in its sandboxed REPL. The daemon sends `Aside.performPasswordManagerAutofill` to the Agent Manager extension. That extension sends `performAutofill` to the Vault extension. The Vault extension asks the daemon for a fill payload, so the raw password transits daemon, then Vault background, then the page's content script. The agent only gets `{success: true}` back (or an error string). CONFIRMED. The plaintext does cross the browser extension, and the agent shares the browser (Playwright/CDP) with the page it fills. Whether the agent can read the filled value back is not fully closed. See section 4 and the open questions.
- Audit log: written by the daemon as plaintext JSON-lines files, `~/.aside/password-manager/accounts/<pwmAccountId>/audit-logs/YYYY-MM-DD.log`, 30-day retention. Each agent fill produces an `autofill_used` event with `actor:"agent"` and `agentSessionId`. CONFIRMED.
- AI-access controls: a global `agentAccessPolicy` (`always` | `while-unlocked` | `never`) and a per-item override. There is no separate per-site list for agents. Site scoping comes from URL matching of the item against the page's current URL, plus the user's excluded-domains list. Agents are blocked entirely in incognito sessions. CONFIRMED. Note the extension's built-in default is `while-unlocked`, while the help page says the default is `Always allow`. The two disagree.
- Not derived from Bitwarden. "Bitwarden" appears only as an import source and as an "external password manager" provider name. The data model resembles 1Password (vaults, `vault_access`, keysets, an optional "secret key" hash column, "everyone" vaults, groups) and is custom. The code is built from zod, tRPC, libsodium and similar libraries, with the Chromium-style autofill rule table in the content script. No Bitwarden strings or license text were found. INFERRED for the "1Password-like" resemblance, CONFIRMED for the absence of Bitwarden identifiers.
- Extension IDs: Vault = `clcdgiameigmljcbkkcbjiljinmfkncl`, Agent Manager = `fjdhphbdlfjogobdofoaagnlnkoibdge`. I computed both from the manifest `key` (SHA-256 of the DER key, first 32 hex chars mapped to a-p). The Vault accepts external messages only from the Agent Manager. `nativeMessaging` is not requested by the Vault.

REA evidence: `ev_f0fb74832ef0a9c2997d5e745e11a19baa740831a327abf626a645f9152727b1` (summary view; parent `ev_5eeaf26f4ca51837c8377be4f608f1b363e40dab6a6bc84fd79db820741d07c6`, `$S/rea/pwmgr-js.json` and `.evidence.json`). It parsed 22 JS files with 67,411 unresolved semantic-graph unknowns and found 0 Electron-style IPC. It was not useful for the message-flow questions. Almost everything below comes from reading the pretty-printed sources directly.

---

## 1. Vault architecture

### 1.1 Components and storage (CONFIRMED)

| Layer | Where | What |
|---|---|---|
| Vault engine | daemon (`DM`) | `node:sqlite` `DatabaseSync` opened on `.../password-manager/accounts/<pwmAccountId>/vault.encrypted.db`. Drizzle tables: `master_key`, `vaults`, `vault_access`, `keysets`, `items`, `url_index`, `attachments`, `sync_change_log`, `sync_state`. |
| Settings | daemon | `.../accounts/<id>/settings.json` |
| Audit log | daemon | `.../accounts/<id>/audit-logs/YYYY-MM-DD.log` |
| Master key in RAM | daemon | session state `masterKey`, `expiresAt`, `agentExpiresAt`. Persisted, encrypted, in the macOS Keychain under account prefix `aside.pwm.session`. |
| UI + autofill | Vault extension | popup, content scripts, background service worker. It calls the daemon through a tRPC client. |
| Cloud sync | `https://api.aside.com/pwm/v1/...` | End-to-end-encrypted entities (`item`, `vault`, `vault_access`, `settings`, `keyset`) pushed from `sync_change_log`. |

`ASIDE_HOME_PATH` is the daemon's home root. The DB file is called `vault.encrypted.db`, but it is an ordinary SQLite file (`DatabaseSync`, no SQLCipher or `PRAGMA key`). Confidentiality comes from field-level encryption. `items.encrypted_data` and `vaults.encrypted_data` are ciphertext JSON. `keysets.enc_sym_key` and `enc_priv_key` are JSON envelopes. Plaintext metadata columns exist alongside them: `category`, `state`, `favorite`, `reprompt`, `agent_access_policy`, timestamps, and the `url_index` table with `domain` and `full_url`. The schema allows plaintext URLs and domains in `url_index`, which looks needed for URL matching. I did not confirm that the table is populated with plaintext rather than hashes.

### 1.2 Encryption scheme (CONFIRMED unless noted)

- KDF: `DEFAULT_KDF_CONFIG = {algorithm:"argon2id", iterations:3, memorySize:67108864 (64 MiB), parallelism:4}`. The implementation calls libsodium `crypto_pwhash(32, password, salt.slice(0,16), iterations, memorySize, ARGON2ID13)`. Two details to note. The salt is truncated to 16 bytes. The `parallelism` value is stored in the profile but not passed to libsodium (libsodium's pwhash is fixed at parallelism 1). PBKDF2-SHA256 is also supported as a legacy option. In the daemon, `ARGON2ID_KDF_CONFIG` is used for new wrappers.
- Key splitting: `deriveKeyFromPassword` yields a 32-byte AUK. `derivePmkAndCskFromAuk` uses HKDF-SHA256 (empty salt) with info strings `aside.dk.pwm.v1` (giving the PMK) and `aside.dk.sync.v1` (giving the CSK, a Chrome-sync key). Recovery-key wrapping uses info `aside.pwm.keyset.recovery.v1`. Settings encryption uses `aside.pwm.settings.v1`.
- Key hierarchy:
  1. The user's root key is a random 32-byte value held in a user `keyset`. `protectPwmRoot` draws a fresh 32-byte salt, derives a PMK from the password with Argon2id, and stores `encSymKey = XChaCha20-Poly1305(root, PMK)` in the `pwmSecurityBundle` (`profile` and `keyset`, with `recovery` as either `keyset.v1` or legacy `auk.v1`).
  2. The keyset also has an `encPrivKey` (an X25519 private key encrypted by the symmetric key) and a `pubKey`.
  3. Each vault has a vault key. It is stored per accessor in `vault_access.encrypted_key`, either as an XChaCha envelope (own user keyset) or an `x25519-sealed` envelope (`crypto_box_seal`, for other users and groups).
  4. Items and vault metadata are encrypted with the vault key (`metadata_encryption` is `pmk` for legacy rows and `vmk` for current ones).
- Cipher: `encryptData` = libsodium `crypto_aead_xchacha20poly1305_ietf_encrypt` with a random 24-byte nonce. The envelope is `{alg:"xchacha20-poly1305", nonce, ct}`. The envelope schema also allows `aes-256-gcm`. The extension's standalone path wraps its session PMK with WebCrypto AES-GCM (12-byte IV).
- Post-quantum: the bundled libsodium exposes ML-KEM-768 and X-Wing primitives. I found no call from application code to X-Wing or ML-KEM for vault data. The only post-quantum hint in the vault path is the `pq_v1` installation scheme enum (see 1.4). The "post-quantum encryption" marketing claim is therefore only INFERRED, and it concerns the installation key, not the Vault items.
- Unlock flow (`unlockWithPassword`):
  1. Fetch the security bundle (local, or refreshed from the server).
  2. Derive the PMK with Argon2id using the stored salt and parameters.
  3. Decrypt `encSymKey`, then validate by decrypting `encPrivKey`.
  4. Verify the key against the local DB (`hasValidSessionMasterKey`).
  5. `setPasswordSession(key, sessionExpiresAt(autoLockTimeout))`, then `afterUnlock`.
  6. Record `vault_unlocked` in the audit log, and run an exposure check on the password.
  The default `autoLockTimeout` is 10080 minutes (7 days).
- Key persistence: after unlock, the master key is persisted via `persistToKeychain`. The payload is encrypted (`encryptPersistedSessionPayload`) and saved with `saveSecureStorageItem` to the macOS Keychain, with the expiry timer cleared by `scheduleKeychainClear`. Lock clears it.
- "UI lock" vs agent session: `lockPasswordUiSession` sets `expiresAt = UI_LOCKED_EXPIRES_AT` while keeping the key in memory. `agentExpiresAt` separately governs whether agents can still use the vault. This is what makes the `always` policy possible while the UI is locked (`getAgentSessionMasterKey`).
- Cloud agents: `auth.seedCloud` calls `seedCloudPasswordManager`, which POSTs `{pmk: base64(masterKey), keysetId}` to `/cloud-agent/sessions/<sessionId>/vault-key` on the Aside API. It refuses if policy is `never` or the vault is locked. So when a cloud task uses the vault, the unlock key is sent to Aside's servers for the task's duration (an `expiresAt` is returned). A cloud tool `request_password_manager_unlock` asks the user to unlock on their own device. CONFIRMED that this exists. The "stays on your device" claim therefore has a documented exception for cloud tasks.

### 1.3 Unlock methods (CONFIRMED)

- Master password (above). A recovery key can also restore the root (`recoverPwmRoot`).
- Biometric (Touch ID / Windows Hello): handled by the daemon's native helper in `aside-native.node`, with commands `status`, `enroll`, `unlock`, `unlock-batch` and `verify`. `enrollBiometric` receives the PMK and sends it to the helper, encrypted with the daemon's data key (`encrypt("pmk.biometric", …)`) when the daemon is unlocked. `strings` on `aside-native.node` shows Keychain items named `Aside_Password_Manager_biometric*`, `SecAccessControl`, `LAContext`, `deviceOwnerAvailable`. Whether the PMK is stored in the Keychain behind a biometric-gated access-control flag is INFERRED. In the extension's standalone backend, `biometricStatus` is hard-coded to unavailable (`PW:22362`), so biometrics work only in daemon mode.
- External-password-manager unlock items: a login item tagged `itemPurpose.type="external-password-manager-unlock"` (or titled "Aside external password manager unlock credential") holds credentials for 1Password, Bitwarden, Dashlane, LastPass, NordPass, Proton Pass or Apple Passwords. Those items are hidden from `listItems` for agents (`isExternalUnlockPasswordItem` filter).

### 1.4 Secure Enclave and the daemon

- The Vault extension does not touch the Secure Enclave. The daemon's installation data key (DK) is created by the native helper (`init-keys`, which returns `sig` and `kem` public keys). The DK is then wrapped with `wrapDkP256(dk, kem)`. Schemes are `p256_v1` (current, `NATIVE_INSTALL_METADATA={scheme:"p256_v1"}`) and `pq_v1` (enum and schema present). The wrapped DK is saved in the Keychain (`KEYCHAIN_IDS.DK`) with a mirror file `installation-records.json`.
- `aside-native.node` imports `CryptoKit.SecureEnclave.P256.KeyAgreement/Signing` and also the symbol `SecureEnclave.MLDSA65`. So Secure Enclave P-256 keys and an ML-DSA-65 path exist. This is CONFIRMED as present in the binary, and INFERRED as the basis of the Secure Enclave and post-quantum marketing claims.
- Practical consequence: the Vault is tied to the daemon, not just the Enclave. The PMK is derived from the master password (Argon2id). The Enclave protects the DK, which encrypts the biometric payload and the persisted session. Item ciphertext is not itself Enclave-bound. That reading is INFERRED from code structure (the DK is never used for `items.encrypted_data` in the code I read).

### 1.5 Import sources (CONFIRMED from help text and code)

- Help text: 1Password, Apple Passwords, Bitwarden, Chrome, Dashlane, Edge, Firefox, LastPass CSV, generic CSV (`name,url,username,password`).
- Popup source labels (`EXT/assets/edit-mode-CnMO9fHm.js`): `1password`, `1pux`, `bitwarden`, `csv_bitwarden`, `json`, `nordpass`, `apple`/`apple-passwords`/`csv_apple_passwords`, `proton-pass`, `csv_lastpass`, `csv_dashlane`, `csv_chrome`, `csv_firefox`.
- Daemon: local 1Password import reads `~/Library/Group Containers/2BUA8C4S2C.com.1password/.../1Password/Data/1password.sqlite` and its `files/` dir (`getPasswordsDir` neighbours, `DM:1960-1990`). On Windows it reads Chromium-family browser data from `WINDOWS_BROWSER_IMPORT_SOURCES` (Chrome, Edge, Brave, Helium, Comet). Apple Passwords uses a Credential Exchange helper app (`Aside Password Importer.app` / `AsideCredentialExchange.app`) and a daemon route `/password-manager/import/apple-credential-exchange`, with session files `apple-credential-exchange-sessions.json`. The daemon also detects installed external managers (macOS app paths and Chromium extension IDs, for example Proton Pass `ghmbeldphafepmbegfdlkpapadhbakde`, Dashlane `fdjamakpfbbddfjaooikfcpapjohcfmg`, LastPass `hdokiejnpimakedhajhdlcegeplioahd`, NordPass `eiaeiblijfjekdanodkjadfinkhbfgcd`).
- Imported items get `importSource` stored, and imported items can override the global agent policy per item.
- `createItems` logs `items_imported` in the audit log.

### Evidence (section 1)

- `DM:92858-92890` - `deriveKeyFromPassword`: `crypto_pwhash(32, dn, ni /*salt<=16B*/, ei.iterations, ei.memorySize ?? 67108864, crypto_pwhash_ALG_ARGON2ID13)`; `hkdfSha256(...)` with `info`.
- `PW:10880-10890`, `EXT/assets/kdf-Cqyn_M_H.js` - `Ct = {algorithm:"argon2id", iterations:3, memorySize:67108864, parallelism:4}`.
- `DM:508500-508520` - `hkdfSha256(Xn,"aside.dk.pwm.v1")`, `"aside.dk.sync.v1"`.
- `DM:508560-508620` - `protectPwmRoot`, `protectPwmRecovery` (`aside.pwm.keyset.recovery.v1`), `derivePwmSettingsKey` (`aside.pwm.settings.v1`).
- `DM:504050-504095` - `encryptData` = `crypto_aead_xchacha20poly1305_ietf_encrypt`; `cipherAlgorithmSchema = _enum(["xchacha20-poly1305","aes-256-gcm"])`.
- `DM:504010-504035` - `sealToPublicKey`: `{alg:"x25519-sealed", ct: crypto_box_seal(...)}`.
- `DM:508660-508860` - drizzle tables: `master_key(key_hash, salt, kdf_config, secret_key_hash)`, `vaults`, `vault_access(encrypted_key…)`, `keysets(enc_sym_key, pub_key, enc_priv_key)`, `items(encrypted_data, agent_access_policy)`, `url_index(domain, full_url)`, `attachments`, `sync_change_log`.
- `DM:1940-1946` - `vault.encrypted.db`, `settings.json`, `audit-logs`.
- `DM:508438` - `new DatabaseSync(getPasswordVaultDbPath(dn))`.
- `DM:515022-515100` - `unlockWithPassword` flow, `appendAuditEvent({type:"vault_unlocked"…})`.
- `DM:510963-510990` - `persistToKeychain` -> `encryptPersistedSessionPayload` -> `saveSessionToKeychain`.
- `DM:507952` - `SESSION_ACCOUNT_PREFIX = "aside.pwm.session"`.
- `DM:566896-566930` - `seedCloudPasswordManager`: `body:{pmk: toBase64(ii), keysetId}` to `/cloud-agent/sessions/${id}/vault-key`.
- `DM:126713-126760` - default settings incl. `autoLockTimeout: 10080`, `agentAccessPolicy: "while-unlocked"`.
- `DM:125508-125530, 125660, 125915` - `installationSchemeSchema = _enum(["p256_v1","pq_v1"])`; `initNativeInstallation` -> `runNativeKeyCommand("init-keys")`, `wrapDkP256`.
- `aside-native.node` strings: `Aside_Password_Manager_biometric`, `SecAccessControl`, `LAContext`, `$s9CryptoKit13SecureEnclaveO4P256O12KeyAgreementO…`, `…SecureEnclaveO7MLDSA65O10PrivateKey…`.
- `DM:507797-507900` - biometric helper commands `status/enroll/unlock/unlock-batch/verify`; `encrypt("pmk.biometric", Xn)`.
- `PW:20960-21500` - standalone backend: `ke = {auth:"standalone_auth", wrappedPmk:"standalone_pmk_wrapped", pmkWrapKey:"standalone_pmk_key"}`, AES-GCM wrap (`PW:21360-21390`); `Ne = "https://api.aside.com"` (`PW:21008`); `PW:22362` `biometricAvailable: !1`.
- `DM:510366-510420` - external unlock item metadata (provider labels and URLs).
- `DM:503960-504010` - provider detection list with Chromium extension IDs.
- Help: `$S/site/text/help_passwords.md` (import sources, "Clear vault data" semantics), `help_password-manager.md` (Touch ID / Windows Hello).

---

## 2. Autofill

### 2.1 Pieces (CONFIRMED)

- Manifest content script: `content/content.js`, `matches: http://*/*, https://*/*, file:///*`, `run_at: document_start`, `all_frames: true`. It is a 14-line bundle containing the shared message-name constants (`ASIDE_FIDO2_*`), key-combo helpers, and an `attachShadow({mode:"open"})` host plus `<iframe>` creation for UI. The iframe loads `iframe.html` (web-accessible) so the vault UI runs in an extension origin, not the page.
- `content-runtime.js` (21,991 lines, 657 KB): the real autofill engine. It is not in the manifest. The background injects it on demand: `resolveContentRuntime` calls `chrome.scripting.executeScript({files:["content-runtime.js"], injectImmediately:true, world:"ISOLATED"})` only if the password manager is enabled, the tab is not incognito-with-`disableInIncognito`, and `useBuiltinPasswordManager` is true. The runtime sets `window.__ASIDE_PM_CONTENT_RUNTIME_BOOTSTRAPPED__` and handles commands such as `fillCredentials`, `checkActiveField`, `showAutosaveNotification`, `evaluateAutosaveState`, `vaultLocked`, `vaultUnlocked`, `frameCoordinatorMessage`, `copyToClipboardViaPage`.
- `autofill-page-script.js` (1.4 KB, MAIN world): a tiny bridge. `content-runtime.js` injects it as a `<script src=chrome-extension://…>` (`LO("autofill-page-script.js")`). It listens for `window.postMessage({type:"BRO_AUTOFILL_ACTIVATE_SUBMIT_CANDIDATE", bridgeId:"submit_<n>_<n>"})`. It finds the element `[data-bro-submit-bridge-id=...]` and clicks it. For `<a href="javascript:...">` it dispatches a click and, if not prevented, runs the href code with `globalThis.eval`. This exists so "submit after fill" runs with page-world semantics. `submitAfterAutofill` defaults to true, and agent fills pass `skipSubmit` only if asked.
- `fido2-page-script.js`: see section 3.
- Offscreen document (`offscreen.html` / `assets/offscreen-2pbTn94C.js`): used only to clear the clipboard. `chrome.offscreen.createDocument({url:"offscreen.html", reasons:[CLIPBOARD], justification:"Clear copied secrets from the clipboard after a timeout"})`. The script runs `navigator.clipboard.writeText("")` (with an `execCommand("copy")` fallback), then `window.close()`. It has no role in autofill itself.

### 2.2 Form detection (CONFIRMED)

- A `MutationObserver` (`Mu` class, `content-runtime.js:4971`) watches `document.documentElement` (and shadow roots, adopted through `adopt`) for `childList`, `subtree`, and attribute changes to `type`, `autocomplete`, `name`, `id`, with 100 ms batching and 500 ms purge. `$h` tracks fields and forms and assigns incrementing "opids" (`nextFieldOpid`, `nextFormOpid`), plus a `frameUuid` and a `snapshotRevision` that increments whenever the field/form set changes.
- Classification uses a large declarative rule table (`$S`, from `content-runtime.js:~6040`). Each entry has `name`, `autofill_type`, `allowed_element_types`, `autocomplete` tokens with `autocomplete_score`, `neutral_autocomplete`, `adjacent_autocomplete`, and per-sanitization pattern lists (`contains`/`exact`/`word`, with translations). Matches are scored (`US` function). Types include username, current-password (autocomplete_score 8), new-password (10), one-time-code, cc-number/exp/csc/name, address parts, birthday parts and others. The shape of this table is similar to Chromium's autofill field-type heuristics. I found no Fathom or Proton rule engine.
- Page analysis produces `contexts` of kinds `login`, `login-step-identifier`, `login-step-password`, `change-password`, `otp`, `oauth-provider`, etc. The OAuth-provider sign-in detection table (`content-runtime.js:~10047+`) has targets and URL patterns, including some for 1Password's own sites.
- Settings (defaults, `PW:~190-225`): `autofillEnabled`, `submitAfterAutofill`, `showInlineMenu:"on-focus"`, `showSuggestionCard`, `enableSavePrompt`, `enableChangePasswordPrompt`, `autoCopyTotp`, `neverSaveDomains`, `allowAutofillOnHttp:false`, `disableInIncognito:false`, `equivalentDomains` (apple/icloud, google/youtube/gmail, microsoft/live/outlook, amazon/aws), `biometricUnlockEnabled`, `accountPasswordVerificationInterval:30`, `agentAccessPolicy`, `externalPasswordManagerProviders`.
- Background message handlers for the UI (`FN` map, `PW:~50160-50370`): `getPageLoginMatches`, `getFieldFillItems`, `getInlineSuggestions`, `getPopupVaultState`, `revealPopupVaultItem`, `getSuggestionsForSurface`, `evaluateSignInIntent`, `recordSignInIntentOutcome`, `mutatePopupVault`, `autofillUsed`, `requestLockedAutofill`, `cacheMultiStepUsername`, `cachePendingSelectedAutofill`, `cachePendingTotp`, `scanTotpQr*`, `pendingOAuthCapture`, `saveOAuthLogin`, `fido2CreateRequest`, `fido2GetRequest`, `fido2ConditionalResolve`, `openAndFill`, `verifyAccountPassword`, `verifyBiometric`.

### 2.3 Human-initiated fill (what the user path looks like)

A user selection in the inline menu goes through `authorizedSelection` in the background (`bF`, `PW:35490+`). It checks the sender tab and origin, field analysis (`frameUuid`, `snapshotRevision`), the surface (`popup`, `inline-menu`, `field-icon`, `notification`, `context-menu`, `oauth-capture`, `passkey-dialog`), that the vault is unlocked and the item matches the URL, and that the item type matches. It then mints a one-time capability (`Gt.mint/consume`) and sends `fillCredentials` with an `authorization` object to the content script. The content script rejects any `fillCredentials` that has an `itemId` but no `authorization`, unless `privilegedSource === "agent"` (`content-runtime.js:20169-20178`). That `"agent"` source is the only bypass of the user capability. It can only originate from the background's own agent handler.

### Evidence (section 2)

- `EXT/manifest.json:95-105` - content script entry; `:39-41` `host_permissions:["<all_urls>"]`; `:52-62` web_accessible_resources include `iframe.html`, `fido2-page-script.js`, `autofill-page-script.js`.
- `EXT/autofill-page-script.js` - `var d="BRO_AUTOFILL_ACTIVATE_SUBMIT_CANDIDATE"`; `const a=globalThis.eval; a(t)`.
- `content-runtime.js:21987` - `window.__ASIDE_PM_CONTENT_RUNTIME_BOOTSTRAPPED__ || (… LO("autofill-page-script.js"), FO())`.
- `PW:49325-49360` - `Zx="content-runtime.js"`, `executeScript({files:[Zx], injectImmediately:true, world:"ISOLATED"})`.
- `content-runtime.js:4955-5060, 5060-5160` - `MutationObserver` watcher, opids, `snapshotRevision`.
- `content-runtime.js:6040-8600` - field rule table (`autocomplete_score`, `neutral_autocomplete`, …).
- `PW:29695-29710` - `chrome.offscreen.createDocument({url:"offscreen.html", reasons:[CLIPBOARD]…})`; `EXT/assets/offscreen-2pbTn94C.js` - `navigator.clipboard.writeText("")`.
- `content-runtime.js:20169-20181` - `if (a.itemId && !a.authorization && a.privilegedSource !== "agent") return {… reason:"authorization_required"}`.
- `PW:35490-35620` - `bF` (authorized selection), capability `Gt.mint/consume`.
- `PW:50160-50370` - handler map.

---

## 3. Passkeys / FIDO2

CONFIRMED mechanics:

- Registration: `chrome.scripting.registerContentScripts([{id:"aside-fido2-main-world", js:["fido2-page-script.js"], matches:[http, https, file], runAt:"document_start", allFrames:true, persistAcrossSessions:true, world:"MAIN"}])`. It is registered only when the password manager is enabled (`qg(true)`), and unregistered when disabled. A `fido2_page_script_revision` flag and a "reload required" tab list handle upgrades.
- The page script (MAIN world) monkey-patches `navigator.credentials.create` and `.get` (it binds the originals, then wraps via `me`/`Oe`; `defineProperty` helpers at `F2:488-515`) and also wraps `PublicKeyCredential.getClientCapabilities` to report extra capabilities (`F2:430-448`). It serializes WebAuthn options (ArrayBuffers to base64url) and talks to the isolated-world content script with `window.postMessage`. The message types, from `ASIDE_FIDO2_*`, are `CREATE_REQUEST`/`CREATE_RESPONSE`, `GET_REQUEST`/`GET_RESPONSE`, `DIALOG_CONFIRM`/`CANCEL`/`FALLBACK`, `BRIDGE_READY`, `CONDITIONAL_AVAILABLE`/`RESOLVE`/`CLEAR`, `BROWSER_NATIVE_NEXT_GET`/`BROWSER_NATIVE_GET`, `PASSWORD_MANAGER_ENABLED`/`DISABLED`. Requests time out at 120 s in the page script.
- The content script forwards to the background (`fido2CreateRequest`, `fido2GetRequest`, `fido2ConditionalResolve`). The background (`TS` create, `qS` get):
  1. Validates the rpId against the sender origin (`HI`), including related-origins and delegated cross-origin flags, and skips extensions it does not support (`RI`).
  2. Allows only algorithm `-7` (ES256).
  3. Reads the vault snapshot, matches existing passkeys (`vS`), and applies `excludeCredentials`.
  4. Shows a dialog in the page through `chrome.tabs.sendMessage(tabId,{command:"showFido2Dialog", mode:"register", rpId, userName, matchingItems})`. User confirm is required. Cancel or any failure returns `{success:false, fallback:true}`, so the browser's native WebAuthn handles it.
  5. Optionally verifies the user (`W2` with userVerification).
  6. Creates the credential in `yS`: `crypto.subtle.generateKey({name:"ECDSA", namedCurve:"P-256"})`, a random credential ID, and a "none"-style attestation. The authenticator data and signature are built in JS. `OS` stores the passkey in the vault item as `{credentialId, rpId, rpName, userHandle, userName, counter:0, counterMode:"none", keyType:"public-key", keyAlgorithm:"ECDSA", keyCurve:"P-256", keyValue: JSON.stringify(privateKeyJwk), …}`. The private key is therefore inside the encrypted item (it is not hardware-bound).
  7. For `get`, `qS` finds matching passkeys, shows a chooser dialog, builds authenticator data, and signs with `crypto.subtle.sign({name:"ECDSA"})` (counter handling per `counterMode`, `mS`). Conditional UI (`autocomplete="webauthn"`) is supported by the `CONDITIONAL_*` messages. `BROWSER_NATIVE_*` lets a request fall through to the browser's own authenticator.
- Passkeys import and migration: the item `passkeys` array is normalized by `normalizeVaultItemPasskeys` in the daemon. Apple Credential Exchange can carry passkeys.
- Agents and passkeys: the help text says MFA, passkey approval and CAPTCHA may still need a human step. `login` payloads include `loginType: "passkey"`, but the agent REPL API I read exposes no direct passkey-assertion call. A cloud-agent tool description says to "retry autofill or passkey use" after an unlock. So whether agents drive passkey sign-in end to end is INFERRED only. The dialog path requires `confirmed` from the page UI (`showFido2Dialog`).

### Evidence (section 3)

- `PW:33382-33425` - `Tg = {id:"aside-fido2-main-world", js:["fido2-page-script.js"], world:"MAIN", runAt:"document_start", allFrames:true, persistAcrossSessions:true}`.
- `F2:19-35` - the `ASIDE_FIDO2_*` constant table. `F2:1155-1170` - `const e = navigator.credentials; … e.create.bind(e) … e.get.bind(e)`. `F2:430-445` - `getClientCapabilities` wrapper.
- `PW:34088-34265` - `TS` create handler (`showFido2Dialog`, `fallback:true`, `yS`, `OS`). `PW:34266+` - `qS` get handler. `PW:33587-33600` - `generateKey({name:"ECDSA", namedCurve:"P-256"})`. `PW:33671` - `QS = A.filter(e => e === -7)`. `PW:33960-33990` - stored passkey record. `PW:33651` - `crypto.subtle.sign({name:"ECDSA"…})`.
- `PW:50362-50370` - handlers `fido2CreateRequest/GetRequest/ConditionalResolve`.

---

## 4. "Agents sign in through autofill; credentials go into websites, not the agent; every use is logged"

### 4.1 The call chain (CONFIRMED, every hop seen in code)

1. **Agent -> daemon REPL (in-process).** The model writes JS in the daemon's sandboxed `repl` tool. A `passwordManager` global exists unless the session is incognito (`li = dn.incognito ? null : new PasswordManagerRepl(...)`, `DM:522300`). Methods: `listAccounts()`, `listVaults(pwmAccountId?)`, `listItems(pwmAccountId?, {text, category, url, vaultId})`, `autofillItem(page, pwmAccountId?, itemId)`, `createItem`, `updateItem`, `enrollTotpFromPage`, `fillOneTimeCode`, `generatePassword`, `fillPassword`.
2. **Daemon pre-checks** (`AgentPasswordManagerAccess`): the account is initialized and `useBuiltinPasswordManager` is not false. The page URL must be http(s) (`#s`: "Autofill is not available on 'x:' pages"). `requireAgentSession` demands a known, non-incognito agent session.
3. **Daemon -> Agent Manager extension** over the extension bridge WebSocket (`/extension-bridge/extension` on the daemon): `sendCommandToExtension({method:"Aside.performPasswordManagerAutofill", params:{pwmAccountId, targetId, itemId, agentSessionId}}, browser.extensionBridgeRoute)` (`DM:518142`). Schema in both `DM:127562` and `AM:12067`.
4. **Agent Manager -> Vault extension** with `chrome.runtime.sendMessage("clcdgiameigmljcbkkcbjiljinmfkncl", {command:"performAutofill", tabId, itemId, pwmAccountId, agentSessionId})` (`AM:14102`, `AM:14507-14518`).
5. **Vault background accepts it only if** `sender.id === "fjdhphbdlfjogobdofoaagnlnkoibdge"` (the `onMessageExternal` listener `lN`, `PW:49673`). Otherwise it answers `"Unauthorized sender"`. Then `cN` dispatches `performAutofill` to `wF`.
6. **Vault background (`wF`)**: requires an `agentSessionId` ("Agent session is required for autofill"), gets the tab URL, and calls the daemon tRPC `passwordManager.vault.getAgentAutofillPayload.query({accountId, pwmAccountId, itemId, targetUrl: tab.url, agentSessionId})`.
7. **Daemon `getAutofillPayload`** (`DM:517658`): loads the agent snapshot, which is empty unless the agent policy allows it (`loadSnapshotContext`, 8.1 below). For a login item it requires `findMatchingLoginItemsByUrl(targetUrl, settings, items)` to include the item, then `buildLoginFillPayload(item)`. Credit-card and identity items use `buildStructuredFillPayload` with no URL check in this function. Anything not matching returns null, which becomes "Selected item is not available for this page."
8. **Vault background**: stores a pending-audit marker (`EF`: `{actor:"agent", agentSessionId, expiresAt: now+60s}` into `chrome.storage.session` key `autofill:audit:<tabId>`). It then calls `chrome.tabs.sendMessage(tabId, {command:"fillCredentials", …payload, privilegedSource:"agent"}, {frameId:0})`. For card items it also sends `fillCardFrame` to payment-processor iframes (allowlist `gF`, for example Adyen, Square, Toast).
9. **Content script** fills the fields and, for logins, submits (`submitAfterFill` unless `skipSubmit`). It then sends `chrome.runtime.sendMessage({command:"autofillUsed", itemId, type})` (`content-runtime.js:15436`).
10. **Vault background `autofillUsed` (`eQ`)** reads and clears the pending marker (`I7`), then calls `passwordManager.auditLog.record.mutate({accountId, type:"autofill_used", itemId, domain: tab hostname, actor, agentSessionId})` on the daemon.
11. **Back to the agent**: the Vault returns `{success:true}`, or `{success:false, error}` with human-readable text from `fF` (`fields_not_found`, `missing_credentials`, `policy_denied`, `authorization_required/rejected`). The Agent Manager rethrows failures. The daemon prints `✔︎ Password-manager autofill triggered.` plus "If the site does not advance, inspect the page state with snapshot(...)". The agent never receives the payload.

### 4.2 What the agent can and cannot see (CONFIRMED / flagged)

- `listItems` returns `toAgentVaultItemSummary`: `vaultId`, `itemId`, `title`, `urls`, `category`, optional `username`, `loginType`, `oauth {provider...}`. No password. External-unlock items are filtered out. CONFIRMED.
- `generatePassword` returns only `{type:"generated-password-ref", refId}` (value stored in the Vault background's in-memory map with TTL `wC`). `fillPassword` fills by ref. `createItem` resolves refs inside the extension bridge. CONFIRMED.
- `fillOneTimeCode`: the daemon computes the TOTP code and sends it to the extension (`Aside.fillPasswordManagerTotpCode`). The code never goes into the agent's return value. `AgentPasswordManagerAccess.getOneTimeCode` itself returns the code to the daemon-side caller but is not exposed as a REPL method. CONFIRMED.
- Page snapshots mask password inputs: `readTextboxValue` returns `"[redacted]"` for `input[type=password]` with a value (`DM:130732`). CONFIRMED.
- Residual leakage path (flagged, not proven): the REPL also exposes Playwright-style `page`/`locator`. `locator.inputValue()` runs `return this.value || ''` with no masking (`DM:134738-134745`, `DM:138134`). So after an autofill, an agent running `page.locator('input[type=password]').inputValue()` or `page.evaluate` could in principle read the filled password. I did not find a sandbox filter that blocks this. "Never sees your passwords" is therefore a design intent backed by redacted snapshots and API shape, not a hard isolation boundary. Credit-card fills have the same property.
- Cloud agents: for cloud tasks the PMK is uploaded to the Aside API (section 1.2), so the "credentials never leave the device" story is narrower for cloud sessions.

### 4.3 Where the audit log is written

- Writer: daemon `appendAuditEvent` (`DM:511987`). Appends `JSON.stringify({ts: Date.now(), ...event}) + "\n"` to `~/.aside/password-manager/accounts/<pwmAccountId>/audit-logs/<YYYY-MM-DD>.log` (plain text, not encrypted). `pruneOldAuditLogs` deletes files older than 30 days (`RETENTION_DAYS = 30`). Reader: `auditLog.list` tRPC (limit 1-500, `since`/`until`).
- Schema (`auditEventSchema`): `ts`, `type` (`autofill_used`, `item_created`, `item_updated`, `item_deleted`, `items_imported`, `vault_unlocked`, `vault_locked`, `biometric_enrolled`, `account_password_changed`), `itemId`, `itemTitle`, `vaultId`, `domain`, `actor` (`user`|`agent`), `agentSessionId`, `meta`. `record` enriches `autofill_used` with `itemTitle` from the vault. If the actor is not `agent`, the writer forces `actor:"user"` and drops `agentSessionId`, so the agent identity cannot be forged through the user path.
- Agent item creation and updates are also logged: `createAgentItem` and `updateAgentItem` take `{actor:"agent", agentSessionId}` and call `appendAuditEvent`.
- Gaps: (a) an `autofill_used` entry is written only when the content script reports `autofillUsed` after a successful fill. If the daemon released the payload but the fill failed, there is no `autofill_used` entry. The payload had already been sent to the browser. (b) The `why` ("see what it used, when, and why" in the marketing) is not stored. There is no task or prompt field, only `agentSessionId`, `itemId`, `domain`, `ts`. (c) The Vault background's own `auditLog.record` call is the only place the log entry originates for fills. If that RPC fails it is swallowed (`W.warn("Failed to record autofill audit log")`). (d) The `passwordManager.auditLog.record` handler in the extension's standalone-mode handler list returns `null` (`PW:22416`), so no log is written in standalone mode.

### 4.4 Per-site / per-item AI-access controls (CONFIRMED)

- Global setting `agentAccessPolicy`: `always` | `while-unlocked` | `never` (settings UI: "Access policy for AI agents"). Logic (`isItemAgentAccessible`): `never` blocks; `while-unlocked` blocks when the UI is locked; `always` allows (needs a live agent session key, `hasAgentAccess`).
- Per-item override: `items.agent_access_policy` (nullable). `item policy ?? global policy`. The help page says imported items can override.
- Site scoping: there is no per-agent site allowlist. Scope = the item's saved URLs matched against the current tab URL (`findMatchingLoginItemsByUrl`, using `equivalentDomains` and a `url_index`), plus `neverSaveDomains` (shown as "Excluded domains") and `allowAutofillOnHttp:false`. Marketing's "Site-level access control" therefore means URL-matched items, plus the excluded-domains list that applies to autofill generally. I did not find where the excluded list is enforced for the agent path specifically. INFERRED that it applies through shared matching.
- Incognito: agent sessions with `incognito` throw "Password manager is unavailable in incognito sessions." and the REPL global is not created. The extension also supports `disableInIncognito` for humans.
- Missing from the code I read: the sensitive-action confirmation (payments, posts, messages) is a separate gating mechanism, not part of the vault. Credit-card fill by the agent uses the same path as logins with `privilegedSource:"agent"` and no extra user prompt in this extension.

### Evidence (section 4)

- `DM:522300-522340` - `li = dn.incognito ? null : new PasswordManagerRepl(Xn, ii, dn.agentSessionId)`; `…(li ? {passwordManager: li} : {})`.
- `DM:517977-518090` - REPL methods (`listAccounts`, `listVaults`, `listItems`, `autofillItem`, `createItem`, `updateItem`, `enrollTotpFromPage`, `fillOneTimeCode`, `generatePassword`, `fillPassword`).
- `DM:518120-518160` - `#s` http(s) check; `sendCommandToExtension({method:"Aside.performPasswordManagerAutofill", params:{pwmAccountId, targetId, itemId, agentSessionId}})`.
- `DM:127562-127575` and `AM:12067-12080` - `performPasswordManagerAutofillRequestSchema`.
- `AM:14102-14118` - `chrome.runtime.sendMessage(uy /*clcdgiame…*/, {...t, command:e})`; `AM:14507-14518` - `case "Aside.performPasswordManagerAutofill": await Ne("performAutofill", {tabId, itemId, pwmAccountId, agentSessionId}, {requireSuccess:true})`; `AM:12235` - `uy = "clcdgiameigmljcbkkcbjiljinmfkncl"`, `cy = "fjdhphbdlfjogobdofoaagnlnkoibdge"`.
- `PW:49673-49680` - `if (e.id !== "fjdhphbdlfjogobdofoaagnlnkoibdge") … "Unauthorized sender"`. `PW:49510-49530` - `performAutofill` dispatch to `wF`. `PW:50164-50165` - `onMessage` and `onMessageExternal.addListener(lN)`.
- `PW:35352-35435` - `wF` (agent autofill), `getAgentAutofillPayload.query`, `privilegedSource:"agent"`, error map `fF`.
- `PW:35318-35345` - `EF` pending-audit marker (`actor:"agent"`, 60 s).
- `PW:31669-31760` - storage keys `autofill:audit:<tabId>` and `pending-audit` workflow.
- `PW:35255-35285` - `eQ`: `auditLog.record.mutate({accountId, type:"autofill_used", itemId, domain, actor, agentSessionId})`.
- `DM:566390-566407` - tRPC `getAgentAutofillPayload` (`agentSessionId` required).
- `DM:517658-517680` - `getAutofillPayload` with `findMatchingLoginItemsByUrl`.
- `DM:517125-517130, 517548-517552, 517718-517722` - policy logic.
- `DM:517560-517720` - `loadSnapshotContext`, `requireAgentSession` ("Password manager is unavailable in incognito sessions.").
- `DM:511987-512010, 512020-512100, 566658-566690` - audit writer, 30-day retention, `readAuditLog`, `auditLog.record`.
- `DM:504610-504650` - `auditEventTypeSchema`, `auditActorSchema`, `auditEventSchema`.
- `DM:1943-1944` - `getPasswordAuditLogsDir = path.join(getPasswordsDir(dn), "audit-logs")`.
- `DM:517640-517650`, `DM:517700+` - `getOneTimeCode`; `toAgentVaultItemSummary` at `DM:517175-517200`.
- `DM:130732` - `if (… element.type === "password") return element.value ? USER_PASSWORD_REDACTED : ""`; `DM:134738` - `inputValueElement` returns `this.value || ''`.
- `PW:35255` + `content-runtime.js:15436` - `command:"autofillUsed"`.
- `PW:22416` - `"passwordManager.auditLog.record": () => null` (standalone handlers).
- Help text: `$S/site/text/help_password-manager.md`, `help_passwords.md` ("Access policy for AI agents", "Agents cannot use password manager access in incognito sessions", "default is Always allow").

---

## 5. Is it derived from an open-source password manager?

Answer: no evidence it is derived from Bitwarden (or another open-source manager's code). CONFIRMED for the negative on identifiers. The conclusion about origin is INFERRED.

- "Bitwarden" occurs only in (a) the import-source and external-provider tables (`Rc.bitwarden = {label:"Bitwarden", url:"https://vault.bitwarden.com"}`, `PW:20379`; `Hi` provider list, `PW:18610`), (b) popup import labels (`edit-mode-CnMO9fHm.js`: `bitwarden`, `csv_bitwarden`, `json`), and (c) the daemon's external-manager detection.
- No `bw`/`bitwarden` function, class, message or storage-key names. No Bitwarden license header, no `@bitwarden/*` package paths, no `CipherView`/`CollectPageDetails`/`AutofillOverlay*` identifiers. Bitwarden's `htmlID` appears in `content-runtime.js` but only as a plain field name in Aside's own structures. The "opid" concept appears (`nextFieldOpid`) but is widely used and not distinctive.
- No license or copyright banners in the Vault code except the bundled third-party ones (libsodium wrapper header and a couple in `globals`). `@license` hits are in `libsodium-wrappers`, `globals-BZDIWel4.js` and `background.js` (bundled libs).
- Data model: vaults, `vault_access` roles (`read/write/manage`), keysets with sealed boxes, "everyone"/"personal"/"shared" vault types, org and group tables, and a `secret_key_hash` column in `master_key`. This is closer to 1Password's design (INFERRED), and the item categories match 1Password's catalog (login, credit card, identity, software license `j.SOFTWARE_LICENSE = "100"`, driver license "103", outdoor license "104", `sshKey`, `reference`, `linked` field types, `monthYear`, `concealed`). Field-type names (`concealed`, `monthYear`, `menu`, `reference`) are the 1Password item field types. INFERRED: schema copied in spirit from 1Password, not code.
- Libraries identified (CONFIRMED by imports, strings and bundle names):
  - libsodium (`libsodium-wrappers`, WASM, with X-Wing and ML-KEM-768 present in the build), and WebCrypto (HKDF, AES-GCM, PBKDF2, ECDSA).
  - zod (validation, 340+ references per bundle), tRPC client (`@trpc/client` with `httpBatchLink`, issue URL `github.com/trpc/trpc/issues/new`), a React/react-dom UI bundle (`globals-BZDIWel4.js`, version not checked), `otpauth` (TOTP), `jsQR` (TOTP QR scanning from page screenshots), PostHog (analytics, `_posthogReleaseId` in every file), Vite/Rolldown build (chunk names `rolldown-runtime`, `modulepreload-polyfill`), Geist fonts, card-brand images (amex/visa/mastercard/discover/diners/unionpay).
  - Daemon side for the vault: `node:sqlite`, Drizzle ORM (`sqliteTable`), dayjs (audit retention), Hono (daemon HTTP).
  - The password generator chunks (`password-generator-*.js`) use options such as `minNumbers`, `minSpecial`, `customSymbols`, a naming style also seen in Bitwarden's generator. This is INFERRED, a possible concept borrow only. Treat as unproven.

### Evidence (section 5)

- `PW:18600-18625` (`Hi = ["1password","apple-passwords","bitwarden","dashlane","lastpass","nordpass","proton-pass"]`), `PW:20370-20400`.
- `EXT/assets/edit-mode-CnMO9fHm.js` - `Ee={"1password":"1Password","1pux":"1Password",bitwarden:"Bitwarden",…,csv_bitwarden:"Bitwarden",json:"Bitwarden",…}`.
- `PW:27659-27676, 28512-28525` - item categories and 1Password-style field types (`PW:150-170` field-type list: `concealed`, `monthYear`, `menu`, `sshKey`, `reference`, `linked`).
- `PW:3519` - `https://github.com/trpc/trpc/issues/new`.
- `EXT/assets/libsodium-wrappers-DauSm8jR.js` (license banner), `PW:17154-17320` (libsodium API list incl. `crypto_kem_xwing_*`).
- `$S/pretty/pp-pwmgr-background.js` `grep -i "bitwarden"` yields only the two provider tables above.

---

## 6. Talking to the daemon and other extensions

### 6.1 Manifest facts (CONFIRMED)

- `externally_connectable.ids = ["fjdhphbdlfjogobdofoaagnlnkoibdge"]` (the Agent Manager). No `matches`, so no web page can message it.
- No `nativeMessaging` permission. Permissions: `activeTab`, `alarms`, `clipboardWrite`, `contextMenus`, `notifications`, `offscreen`, `scripting`, `storage`, `tabs`, `unlimitedStorage`, `webNavigation`, `webRequest`, `privacy`, and two private Aside APIs: `at.studio.Aside.ext.private.account` and `at.studio.Aside.ext.private.adblock`. Host permissions `<all_urls>`. CSP `script-src 'self' 'wasm-unsafe-eval'`.
- Commands (keyboard): `_execute_action` Cmd/Ctrl+Shift+Y (open), `autofill_login` Cmd/Ctrl+Shift+L, `generate_password` Cmd/Ctrl+Shift+G, `lock_vault`.
- The manifest has a pinned `key`, which makes the ID stable. Computed IDs: Vault `clcdgiameigmljcbkkcbjiljinmfkncl`, Agent Manager (`$V/Libraries/AsideAgentManager`) `fjdhphbdlfjogobdofoaagnlnkoibdge`.
- `privacy` is used to take over the browser's built-in password and autofill settings. `H2()`/`L2()` ("Could not apply Vault browser privacy settings") are called when the built-in manager is enabled or disabled.

### 6.2 External commands the Vault accepts (only from the Agent Manager; `lN` handler)

- Plain commands: `resetLocalVaultState`, `authStatusChanged` (needs `accountId`), `passwordManagerWillDisable`, `settingsChanged`. These are the Agent Manager telling the vault about account and settings changes.
- Everything else goes to `cN`: `performAutofill`, `scanTotpQr`, `fillTotpCode`, `createGeneratedPasswordRef`, `fillGeneratedPasswordRef`, `resolveGeneratedPasswordRefs`, `clearGeneratedPasswordRefs`. These are the same commands the agent's REPL methods use (`generatePassword`, `fillPassword`, `fillOneTimeCode`, `enrollTotpFromPage`).
- Internal `chrome.runtime.onMessage` (`MN`) accepts the UI messages in section 2.2 after zod parsing (`$S.safeParse`) and a profile-account-change guard.
- Sender checks are by extension ID (`e.id`), not by origin or tab. Per REA's own caveat these are observations, not a complete authorization policy.

### 6.3 Daemon connection

- Base URL `http://127.0.0.1:21420` (`fE`), overridden only in dev builds. tRPC path `/trpc`.
- Auth: challenge-response. `GET /auth/daemon/challenge?clientKind=…` returns `{challenge, challengeId}`. The extension signs `"Aside Daemon Auth v1\0" + challenge` with the private browser API `chrome.asideAccount.signDaemonAuthChallenge`, then `POST /auth/daemon/session` returns `{access_token, expiresInSeconds}`, cached with a 10 s skew. Requests carry the bearer token. The daemon also checks the `Host` header, requires a trusted CORS origin (`chrome-extension://fjdhph…` is classed as `local-ui`), and rejects cross-site fetches.
- WebSocket event channel (`aside-events`) subscribes to topics including `pwm`; events such as `pwm.changed` invalidate caches.
- Other hosts the extension talks to: `https://api.aside.com` (standalone backend: `/pwm/v1/trpc`; `/credentials/metadata` for site metadata/icons). Daemon-side: `https://api.aside.com/pwm/v1/*` (keysets, vault access, orgs, images, item history, security bundle).
- Apple Passwords bridge: lives in the Agent Manager (`AM:14180-14360`), not the Vault. It speaks to the macOS `com.apple.passwordmanager` native messaging host (`ly = "com.apple.passwordmanager"`) with a SRP-style PAKE handshake and a 6-digit PIN, exposed to the daemon as `Aside.applePasswords.*` (`capabilities`, `requestAuth`, `verifyAuth`, `listLogins`, `getPasswords`, `saveLogin`, `getOtps`). The daemon also ships a native-messaging manifest path `~/Library/Application Support/Aside/NativeMessagingHosts/com.apple.passwordmanager.json`. This is a separate, human-approved import/lookup path for Apple Passwords, and I did not trace how agents use it.

### Evidence (section 6)

- `EXT/manifest.json:22-38` permissions; `:86-90` `externally_connectable`; `:84` CSP; `:60+` commands.
- `PW:49673-49760` - `lN` external handler.
- `PW:10462-10470` - `fE = "http://127.0.0.1:21420"`. `PW:10581-10700` - challenge/session flow. `PW:10836-10850` - `chrome.asideAccount.signDaemonAuthChallenge` requirement.
- `PW:22667-22725` - `mb = ${Bi}/trpc`, `fb` link (standalone vs daemon).
- `PW:50380-50420` - `GN = "aside-events"`, topic list (`pwm`, `account`, `billing`, `devices`, `user-settings`, `drive`, `routines`).
- `PW:26850-26860` - `GD`: chrome-extension URL for the Agent Manager ID.
- `DM:126470-126560` - daemon auth middleware (Host check, `Authorization`, origin check, `computerExecutionOrigin="local-ui"` for `chrome-extension://fjdhph…`).
- `AM:12235` (`cy`, `uy`, `ly`), `AM:14180-14360` - Apple Passwords bridge. `DM:1912-1925` - NativeMessagingHosts path.

---

## Open questions / limits

1. Runtime mode: standalone vs daemon. I could not tell which backend a normal macOS install uses (`pwm_backend_mode` in `chrome.storage.local`). The daemon path is far richer (biometrics, audit log, policy). Standalone looks like a web/fallback mode.
2. Can an agent read the filled password through Playwright (`inputValue`, `evaluate`)? Snapshots redact it. The raw accessors are not masked in the code I read. I did not find the REPL-layer policy that might block it (not read in full).
3. The "post-quantum" claim: the libsodium build and `pq_v1` scheme exist, but I saw no ML-KEM/X-Wing use on vault data. Not traced: the `pq_v1` wrap path, macOS 26 gating.
4. `parallelism:4` is recorded but libsodium's `crypto_pwhash` takes none, so effective Argon2id parallelism is probably 1 (libsodium default). Not verified by running code.
5. Excluded domains (`neverSaveDomains`) enforcement on the agent path was not traced. Passkey assertions by agents not traced.
6. Whether `url_index` stores plaintext or hashed domains was not checked in the writer code.
7. Cloud agents upload the PMK to `api.aside.com` (`/cloud-agent/sessions/:id/vault-key`). The server-side handling and retention are unknown.
8. The default `agentAccessPolicy` differs between sources (`while-unlocked` in code defaults; "Always allow" in help text), so docs or per-version behavior may differ.
9. REA coverage: `pwmgr-js` evidence has 67,411 unresolved semantic unknowns and no IPC projection, so message flows were verified by direct source reading, not REA graph queries. I did not use `inspect-analysis-view` beyond the summary (`ev_f0fb7483…`, parent `ev_5eeaf26f…`).
10. Nothing was executed, no network calls were made, and no secrets were found in the extension files (the manifest `key` is a public key).
