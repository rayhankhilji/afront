# 12 - Aside Vault end to end (extension, daemon vault engine, Chromium hooks, native layer)

Static analysis only. No Aside binary, script or addon was executed, loaded or required, no API was called, nothing was downloaded. No secret values were found or written. A single hard-coded constant (1Password "obfuscation" XOR key, section 5.3) is referred to by kind and location only.

Labels: **Observed** (literally in code or strings), **Derived** (follows mechanically from observed code), **Inferred** (interpretation), **Unknown**.

Path shorthands (all under `S=/tmp/claude-0/-home-user-afront/92e7ab97-57c5-5073-bd37-642e6c082d99/scratchpad`):
- `DM` = `$S/pretty/pp-daemon-main.mjs` (round-1 line space; every `DM:n` below is this file).
- `PP` = `$S/pretty/pp-pwmgr-background.js` (pretty Vault `background.js`).
- `EXT` = `$V/Libraries/AsidePasswordManager` (`V` as in the brief). `CR` = `EXT/content-runtime.js`.
- `NAT` = `aside-native.node` (strings dump saved at `$S/work/vault/native.strings`, line `n` = that file).
- `FS` = `$S/n5/framework.strings.txt`.
- Module names are the Rolldown module names; the one-line split copies are `$S/split/daemon/<NNNN>-<kind>-<name>.mjs`, readable per-module copies for this feature are in `$S/featdirs/vault-passwords/`.

---

## 1. Scope and inputs

| Piece | What was read |
|---|---|
| Vault extension (ID `clcdgiameigmljcbkkcbjiljinmfkncl`) | `background.js` (PP, 50,815 lines), `content-runtime.js` (21,991 lines), `fido2-page-script.js` (611 lines pretty), `autofill-page-script.js`, `offscreen.html` + `assets/offscreen-2pbTn94C.js`, popup chunks `popup-BnqD374o.js`, `iframe-D0ItNf40.js`, `backend-fW2FwmlO.js`, `auth-1JQypaKe.js`, `kdf-Cqyn_M_H.js` |
| Daemon vault modules | `$S/featdirs/vault-passwords/` (38 modules) plus the modules around it that the feature split omitted (`security_profile`, `keyset`, `session`, `biometric`, `agent_access`, `sync_api`, `cloud_seed`, `apple_credential_exchange*`, `onepassword_*`, `vault_otp`, `redact_vault_snapshot`, `security_upgrade`, `account_security$1`, ...; located by name in `$S/split/daemon/`) |
| Chromium side | strings only (`FS`); the C++ is not decompiled, so Chromium findings are limited to string and pref evidence |
| `aside-native.node` | strings plus Swift symbol names (`NAT`); no disassembly |
| Agent Manager (only where it touches the vault) | `assets/conversation-BqA0Xc0h.js` (cloud vault seeding UI) and `pp-agentmgr-background.js` |

### REA runs (all via `node /home/user/afront/scripts/rea.mjs`)
1. **`$S/rea/pwmgr-js.json` check.** It is not a single JSON document (NDJSON progress lines plus a summary; `json.load` fails with "Extra data"). Its content is the round-1 summary only (22 files, 67,411 unresolved unknowns, no IPC). Judged not usable for flow questions; re-ran per entry point instead.
2. **`analyze-javascript-application <dir> --artifact-format directory --detail summary --evidence_output <ev.json> --json`**, run on five directories under `$S/work/vault/` (copies of the extension files, nothing executed):

| Dir | Contents | Result |
|---|---|---|
| `background/` | `background.js` | exit 0; 245,118 AST nodes; 49 application-graph endpoint rows; 0 parse failures |
| `content-runtime/` | `content-runtime.js` | exit 0; 127,410 nodes; 5 low-confidence "endpoint" candidates (OAuth query names); no requests |
| `pagescripts/` | `fido2-page-script.js`, `autofill-page-script.js` | exit 0; 3,999 nodes; timers 120000 ms / 1e4 ms; no network |
| `popup/` | popup + iframe + backend + auth chunks | exit 0; 39,493 nodes; fetch/response rows in `auth-*` and `backend-*`, 16 endpoint rows |
| `offscreen/` | offscreen chunk | exit 0; 206 nodes; nothing but a clipboard clear |

   Digests (made with `aside-analysis/tools/rea-digest.py`): `$S/work/vault/{background,content-runtime,pagescripts,popup,offscreen}.md`; evidence JSONs next to them. REA contributed: the complete list of daemon tRPC procedure names the extension calls, the `api.aside.com` auth paths in the extension (`/auth/email/start`, `/auth/email/verify-code`, `/auth/token/refresh`, `/credentials/metadata`), the `pwm_web_accounts` / `aside.pwm.accounts` storage keys, the iframe routes. It contributed nothing on message-passing semantics (extension messaging is not projected as IPC); those come from direct reading.
3. The daemon vault feature digest `$S/digests/vault-passwords.md` (38 files, 0 parse failures): useful for the daemon-auth client endpoints (`/auth/daemon/challenge|verify|session`, WebSocket) and the helper-process lifecycle; the interesting facts are in the module text, not the digest.

---

## 2. Architecture

```
 Web page (MAIN world)         Vault extension (clcdgia...)                    Daemon (Node SEA, 127.0.0.1:21420)
 ┌───────────────────┐   ┌──────────────────────────────────────┐   tRPC /trpc   ┌───────────────────────────────────────────┐
 │ fido2-page-script │◄─►│ content/content.js  (shadow host+iframe)│ + bearer      │ passwordManager router (plaintext_routes) │
 │ autofill-page-    │   │ content-runtime.js (ISOLATED, injected)│ (Ed/ECDSA     │  vault / auth / settings / search /       │
 │   script (submit) │   │ background.js (service worker)         │ signed by      │  auditLog / sync / import / accounts       │
 └───────────────────┘   │ popup.html + iframe.html (React UI)    │ browser API)   │ vault.encrypted.db (node:sqlite, WAL)     │
                         │ offscreen.html (clipboard clear)       │◄──────────────►│ key rings, PMK in RAM, session in Keychain│
                         └───────▲──────────────────────────────┘                │ AgentPasswordManagerAccess (REPL global)  │
                                 │ chrome.runtime.sendMessage (external,            └──────┬───────────────┬────────────────────┘
                                 │ only sender fjdhph... Agent Manager)                     │ native addon  │ https://api.aside.com
                         ┌───────┴─────────┐                                         ┌───────▼───────┐  ┌────▼─────────────────────┐
                         │ Agent Manager   │◄──── extension-bridge WebSocket ────────│ aside-native  │  │ /pwm/v1/*  /vault/sync/* │
                         │ (fjdhph...)     │                                          │ .node: Keychain│  │ /cloud-agent/sessions/.. │
                         └─────────────────┘                                          │ SecureEnclave  │  │ /auth/*  /credentials/.. │
 Chromium fork: aside_vault_settings_request.cc ── GET /trpc/passwordManager.settings.get ─►              └──────────────────────────┘
```

Observed ownership of secrets:
- The vault engine (KDF, key rings, DB, audit log, agent policy) lives in the **daemon**. The extension is a tRPC client plus the autofill/passkey UI (PP:10462 `fE = "http://127.0.0.1:21420"`).
- The extension has a second "standalone" backend (direct to `https://api.aside.com/pwm/v1/trpc`, WebCrypto AES-GCM wrapped PMK in extension storage). **Resolved this round:** it is only selected when `chrome.storage.local["pwm_backend_mode"] === "standalone"` (PP:2260-2268, `eo()`); nothing in the bundle ever writes that key (the only occurrence of the constant `ol` is the read). Derived: a normal browser install uses the daemon backend; standalone is dead code in this build unless another component (not found) sets the flag. This closes round-1 open question 1.

---

## 3. Deep dives

### 3.1 Key hierarchy and crypto

#### 3.1.1 Parameters (every one with its location)

| Item | Value | Evidence |
|---|---|---|
| KDF algorithm for new/current wrappers | Argon2id (libsodium `crypto_pwhash`, `crypto_pwhash_ALG_ARGON2ID13`), output 32 bytes | DM:92858-92868 `deriveKeyFromPassword`; `featdirs/vault-passwords/1133-esm-kdf.mjs:22-27`; same code duplicated in `EXT/assets/kdf-Cqyn_M_H.js` (ext copy) |
| `kdf_config` | `ARGON2ID_KDF_CONFIG = DEFAULT_KDF_CONFIG = {algorithm:"argon2id", iterations:3, memorySize:67108864, parallelism:4}` | DM:85837-85842; `1130-esm-kdf_config.mjs:15-16` |
| Other KDF accepted | `pbkdf2-sha256` (WebCrypto PBKDF2, 256 bits, iteration count from config), legacy | `kdf_config:8`, `kdf:28-38`; schema `kdfAlgorithmSchema = _enum(["pbkdf2-sha256","argon2id"])` |
| libsodium parameter mapping | `crypto_pwhash(32, password, salt16, opslimit=iterations=3, memlimit=memorySize=64 MiB, ARGON2ID13)` | Observed. Derived: m = 65,536 KiB, t = 3. |
| Salt handling | New salt is **32 random bytes** (`protectPwmRoot`), but `deriveKeyFromPassword` does `salt.byteLength > 16 ? salt.slice(0,16) : salt`. Effective salt = first 16 bytes (libsodium's `crypto_pwhash_SALTBYTES`; the wrapper rejects other lengths, `1132-libsodium_wrappers:2955`). | DM:508550-508556; `kdf.mjs:25` |
| `parallelism` | stored (4) and written into the profile, **never passed** to `crypto_pwhash` (the libsodium API has no lanes argument). Derived (from libsodium's API design, not executed): effective Argon2id parallelism = 1. | `kdf.mjs:26` vs `kdf_config:15` |
| Master-password input encoding | `crypto_pwhash` receives the JS string directly (libsodium-wrappers UTF-8 encodes it); no normalisation (NFKC) seen | `kdf.mjs:26` |
| AUK -> PMK | `PMK = HKDF-SHA256(AUK, salt="", info="aside.dk.pwm.v1", 32 B)` | DM:508500-508506 `derivePmkAndCskFromAuk` (WebCrypto HKDF, `kdf.mjs:39-49`) |
| AUK -> CSK | `CSK = HKDF-SHA256(AUK, "", "aside.dk.sync.v1", 32 B)` ("Chrome sync key", see 3.1.4) | same; consumer DM:558501-558515 `recoverAccountSyncKey` -> `storeLocalChromeSyncKey` |
| Root key | 32 random bytes (`crypto.getRandomValues`), the user keyset `symKey` | DM:510200-510212 `createPwmSecurity`; DM:504144-504160 `buildKeyset` |
| Root wrap | `keyset.encSymKey = XChaCha20-Poly1305(root, key=PMK)` envelope `{alg:"xchacha20-poly1305", nonce(24 B), ct}`; no AAD | DM:508550-508574 `protectPwmRoot`; `encryption.mjs:2-7` (`crypto_aead_xchacha20poly1305_ietf_encrypt(msg, null, null, nonce, key)`) |
| Keyset private key | `keyset.encPrivKey = XChaCha(x25519 private key, key=root)`; `pubKey` = X25519 public (libsodium `crypto_box_keypair`) | `keyset.mjs:28-44`; `sealed_box.mjs:2-5` |
| Vault key (VMK) | `createVaultKey()` = 32 random bytes; per accessor stored in `vault_access.encrypted_key`: `XChaCha(vaultKey, keyset.symKey)` for the user's own keyset, or `{alg:"x25519-sealed", ct: crypto_box_seal(vaultKey, recipientPubKey), kid}` for other users/groups | `key_hierarchy.mjs` (module 3739) `createVaultKey/encryptVaultKey/sealVaultKeyTo`; `sealed_box.mjs:6-8` |
| Item/vault payloads | `items.encrypted_data` and `vaults.encrypted_data` = JSON string of the XChaCha envelope, key = vault key (`metadata_encryption` `vmk`, legacy `pmk`) | DM:512812 `JSON.stringify(await encryptString(JSON.stringify(dn), Xn))`; table DM:508680-508780 |
| Group keysets | `createGroupKeyset`: group `symKey` sealed to the sealing keyset's pubKey (`encryptedBy` = parent keyset id) | `keyset.mjs:48-55` |
| Fingerprint of a pubkey | `generichash(10 bytes)` hex in 4-char groups | `sealed_box.mjs:12-17` |
| Roles / ACL | vault roles `read < write < manage`; org roles `owner/admin/member`; member statuses `invited/accepted/confirmed/suspended`; group types `everyone/administrators/custom`; group member roles `member/manager` | `acl.mjs:19-23` |
| Recovery key | 16, 20, 24, 28 or 32 bytes of entropy (BIP39 English wordlist is bundled: module `bip39_english`, 2,048 words, length assert in `recovery_key`; so 12-24 words) | DM:508575-508585 `protectPwmRecovery`; `recovery_key` module (split 3725); `bip39_english` DM:505582 |
| Recovery wrap (current, `keyset.v1`) | `RK_key = HKDF-SHA256(recoveryEntropy, "", "aside.pwm.keyset.recovery.v1")`; `recovery.envelope = XChaCha(root, RK_key)` | DM:508575-508585; `recoverPwmRoot` DM:508586-508607 |
| Recovery wrap (legacy `auk.v1`) | `RK_key = HKDF(recoveryEntropy, "aside.recovery.v1")`; **ChaCha20-Poly1305-IETF (12-byte nonce)**, AAD = `"aside.recovery.auk.v1"`, decrypts the old AUK; then `AUK -> PMK` and `PMK` opens `rootEnvelope` | `recovery_1.mjs:2-16`; DM:508598-508613 `recoverLegacyPwmKey` |
| Password-verifier | `verifier = base64(HKDF-SHA256(AUK, "", "aside.account-password.verifier.v1"))` | `verifier.mjs:3-6` (module 3738) |
| Legacy local check | `master_key.key_hash` compared to `base64(SHA-256(AUK))` **or** to the HKDF verifier | `key_hierarchy.mjs` `unlockMasterKey` (DM:509527-509545) |
| Settings encryption key | `HKDF-SHA256(PMK, "", "aside.pwm.settings.v1")` (used to encrypt the synced `settings` entity) | DM:508614-508616 |
| Biometric / device-root envelope | `pwm_security.device_key_envelope = XChaCha(JSON{version:1, pwmAccountId, incarnation, rootB64}, key=PMK)` | `device_key.mjs:1-3`; written by `migrate` DM (module 3749) via `wrapPwmDeviceRoot(root, PMK, ...)` |
| Installation data key (DK) | 32 random bytes; sub-keys `HKDF-SHA256(DK, "", "aside.dk." + purpose + ".v1")`; DK-AEAD = **ChaCha20-Poly1305-IETF**, 12-byte random nonce, AAD = `"aside.dk.<purpose>.v1"` (the same bytes as HKDF info) | `crypto.mjs:1-35` (DM:126017-126060); prefix DM:125544 |
| DK wrap (Windows/TS path) | `ECDH(P-256 ephemeral, install KEM pubkey)` -> `HKDF(shared, info="aside.wrap.dk.v1")` -> ChaCha20-Poly1305 with AAD = same info; blob `{scheme:"p256_v1", purpose:"dk", ephemeral_public_key, nonce, ciphertext}` | DM:125662-125687 `wrapDkP256`, DM:125688-125745 `unwrapDkP256`; `DK_WRAP_INFO` DM:125545 |
| DK wrap schemes | `p256_v1` or `pq_v1` (`{scheme:"pq_v1", purpose:"dk", encapsulated_key, nonce, ciphertext}`); `pq_v1` has no TS-side wrap/unwrap code | `types_11` (split 1359:12); `wrappedDkPqSchema`; only `wrappedDkP256Schema` is parsed in `native_key_helper.mjs:23-29` |
| DK not used (cloud) | `PLAINTEXT_DK = isCloudRuntime()`: in a cloud runtime `encrypt()` returns `{nonce:"", ciphertext: base64(plaintext)}` and `deriveSubkey` returns 32 zero bytes | `dk_manager.mjs:11-29,39` (DM:126104) |
| Non-desktop DK | on platforms other than darwin/win32 `unlock()` sets DK to 32 random bytes (ephemeral, not persisted) | `dk_manager.mjs:2-7` |

Cipher envelope schemas: `encryptedEnvelopeSchema {alg: xchacha20-poly1305 | aes-256-gcm, nonce, ct, kv?}`; `wrappedKeyEnvelopeSchema = envelope | sealedEnvelope{alg:"x25519-sealed", ct, kid, kv?}` (`encryption.mjs:21-35`). `aes-256-gcm` is in the schema but no encrypt path for it exists in the daemon (the extension's standalone mode uses AES-GCM for its own PMK wrap, PP:21360-21390).

Libraries: libsodium-wrappers (WASM, "sumo" build including `crypto_kem_mlkem768_*` and X-Wing exports, `1132-libsodium_wrappers:2586-2606`; version string not recovered), WebCrypto (HKDF, PBKDF2, ECDSA), `otpauth` 9.6.0 (banner in module `otpauth_node`, split 3766 line 3), zod, drizzle-orm + `node:sqlite`.

#### 3.1.2 Diagram

```
 master (account/unlock) password  ──UTF-8──►  Argon2id  t=3, m=64 MiB, salt=first16(random32), p=1 effective
                                                  │  32 B  = AUK
                         ┌────────────────────────┼────────────────────────────┐
                         ▼                        ▼                            ▼
              HKDF "aside.dk.pwm.v1"    HKDF "aside.dk.sync.v1"      HKDF "aside.account-password.verifier.v1"
                  = PMK (32 B)             = CSK (Chrome-sync key)         = server-held verifier (aukVerifierB64)
                         │                        └─► storeLocalChromeSyncKey (Keychain 'aside.csk_<id>')
        XChaCha20-Poly1305 │ (nonce 24 B)
                         ▼
  user keyset.encSymKey = Enc(root[32 B random], PMK) ◄──────── Enc(root, HKDF(recoveryKey,"aside.pwm.keyset.recovery.v1"))
                         │                                       (BIP39 words, 16-32 B entropy)  [profile.recovery.envelope]
                         │ root = keyset.symKey
        ┌────────────────┼──────────────────────────────────┐
        ▼                ▼                                  ▼
 keyset.encPrivKey   vault_access.encrypted_key (own)   pwm_security.device_key_envelope
 = Enc(x25519 priv,   = Enc(vaultKey[32 B], root)        = Enc({root}, PMK)  ← opened by biometric path (PMK only)
       root)          vault_access.encrypted_key (others / groups)
 pubKey (X25519)      = crypto_box_seal(vaultKey, pubKey)  kid = recipient keyset id
        │                         │
        │                         ▼
        │              items.encrypted_data / vaults.encrypted_data = Enc(JSON, vaultKey)   (XChaCha20-Poly1305, no AAD)
        ▼
  group keysets: Enc/Sealed(group symKey) to parent keyset pubKey

 Installation key (device, separate tree):
   Secure Enclave / CNG keys ──► DK (32 B) wrapped  p256_v1 (ECDH-P256 + HKDF "aside.wrap.dk.v1" + ChaCha20-Poly1305)
                                                    or pq_v1 (ML-KEM-768 encapsulated_key; macOS 26+ and Secure Enclave required)
   DK ──HKDF "aside.dk.<purpose>.v1"──► per-purpose ChaCha20-Poly1305 key, used for:
        "pmk.biometric" (PMK handed to the biometric helper),  "pwm.session.<id>.<incarnation>" (persisted unlock session),
        "external-pwm.v1:<owner>:<provider>:<connectionId>" (external manager unlock passwords)
```

Derived consequence: the **PMK is the only key that must exist to open everything**: root, device envelope and every vault key hang beneath it. Whoever gets the PMK (daemon memory, persisted session blob, biometric Keychain item, cloud upload) gets the vault. The Secure Enclave never wraps the root or vault keys; it protects only the DK, which wraps the persisted copies of the PMK (Derived from `session.mjs` `encryptPersistedSessionPayload` and `biometric.mjs` `enrollBiometric`).

#### 3.1.3 Where the password verifier and key envelope live (server and local)
- Local: `pwm_security(id=1, profile TEXT, device_key_envelope TEXT)` (DM:508298-508302) holds the JSON `profile` (`version:1, revision, keysetId, password{saltB64, memorySize, iterations, parallelism}, recovery{...}, legacyRootEnvelope?`; schema `security_profile.mjs:16-43`) plus the optional device envelope. The root-wrapped keyset row sits in `keysets`.
- Server (Observed, `security_upgrade.mjs` + `account_security$1`): `GET/PUT https://api.aside.com/pwm/v1/security` stores the same `{profile, keyset}` **bundle** (including the password-wrapped root and the recovery-wrapped root), PUT with optimistic `expectedRevision` / `expectedAccountVersion`. `changePwmPassword` re-wraps the root with a new Argon2id salt/PMK (`revision+1`) and PUTs it (DM:511604-511650). Derived: the server holds everything needed for an **offline guess attack on the master password** (salt + KDF params + `Enc(root, PMK)`), limited only by Argon2id t=3 / 64 MiB. Verifier material for the account password (`aukSaltB64`, `aukVerifierB64`, `aukKdfParams`, `recoveryBackup`) comes from `/auth/onboarding/recovery-material` (`legacy_sync_key_recovery`, DM:558520-558540).
- `GET /pwm/v1/security/migration` returns legacy `masterKey` + rows used for the old-to-keyset-root migration (`upgradeCloudPwmRoot`).

#### 3.1.4 Account password = vault password = browser-sync key (Observed + Derived)
- The same `AUK -> {PMK, CSK}` function (`derivePmkAndCsk`) is used for the vault (PMK) and for Chrome sync encryption (CSK -> `storeLocalChromeSyncKey`, `recoverAccountSyncKey`, DM:558477-558520, `SECURE_STORAGE_KEYS.CHROME_SYNC_KEY = "aside.csk"` DM:125491). The extension UI calls the entry "Unlock password" (`iframe-D0ItNf40.js`, route `/account-password-dialog/`) and the browser re-verifies it every `accountPasswordVerificationInterval` (default 30) via `verifyAccountPassword` (PP:50374, `Vx` PP:49286-49305 -> daemon `auth.verifyPassword`). **Derived:** one Argon2id password protects vault root, sync key and account recovery; compromise of it is total for all three.
- `accountSyncKeyStatusSchema.custody` = `kms | client_wrapped` (DM:558458): the server may hold the sync key under KMS custody. Out of scope here; flagged for the sync slice.

#### 3.1.5 Secure Enclave, native key helper, "pq_v1 installation requires macOS 26"

Daemon side (`helper.mjs`, DM:125918-126010, and `native_key_helper.mjs`, DM:125748-125915):
- **macOS (`process.platform === "darwin"`) never touches `wrapDkP256`/`unwrapDkP256` in JS.** It calls the native binding command strings `install-init`, `install-status`, `dk-unwrap`, `get-public-keys`, `cdp-sign`, `install-repair-signing`, `install-check-reset-access`, `install-destroy` (`helper.mjs:12-68`). `initInstallation()` returns `{scheme: dn.scheme, sig: sig_pub, kem: kem_pub}` straight from the helper, i.e. the scheme is chosen **inside the Swift addon**.
- The TS `native_key_helper` path (commands `keys-status`, `public-keys`, `init-keys`, `ecdh-secret`, `repair-signing-key`, `cdp-sign`, `check-reset-access`, `destroy-keys`) is the **Windows (CNG) path**: it generates a random 32-byte DK in Node, wraps it with `wrapDkP256` against the helper's `kem` public key, and stores `aside.install.meta` / `aside.dk` via secure storage, mirroring both to `INSTALLATION_RECORDS_MIRROR_PATH` (win32 only, `records.mjs:1-40`). Metadata is hard-coded `NATIVE_INSTALL_METADATA = {scheme:"p256_v1"}` (DM:125915), and `parseWrappedDk` only accepts `p256_v1` (`native_key_helper.mjs:23-29`). **Correction of round 1** (which described `wrapDkP256` as the macOS wrap).
- Keychain item ids: `aside.install.meta`, `aside.install.sig`, `aside.install.kem`, `aside.dk`, `aside.install.probe` (`types_11`, split 1359:12). `ASIDE_KEYCHAIN_ID_PREFIX = "aside"` (DM:67919).
- Installation signing key also signs CDP challenges (`cdp-sign`) and the daemon-auth challenge from the browser (see 3.3.4).

Native side (`NAT`, strings and Swift symbols; **Observed**, logic **Unknown** without disassembly):
- Swift module `AsideNativeSwift` with `InstallationScheme` (`p256_v1`, `pq_v1`), `InstallMeta` (keys `scheme`, `key_storage`; values `secure_enclave` / `software`), `WrappedDkP256` (`ephemeral_public_key, nonce, ciphertext`), `WrappedDkPq` (`encapsulated_key, nonce, ciphertext`), commands `cmdInstallInit`, `cmdInstallStatus`, `cmdInstallDestroy`, `cmdCdpSign`, `unwrapInstallDk` (NAT symbols; strings at NAT:20944-20990).
- CryptoKit symbols imported: `SecureEnclave.P256.KeyAgreement.PrivateKey` and `.Signing.PrivateKey` (with `accessControl`, `authenticationContext: LAContext`), **`SecureEnclave.MLKEM768.PrivateKey` (`decapsulate`)** and **`SecureEnclave.MLDSA65.PrivateKey` (`signature(for:)`)**, `MLKEM768.PublicKey.encapsulate`, `MLDSA65.PublicKey`, `ChaChaPoly.seal/open`, `SharedSecret.hkdfDerivedSymmetricKey` (NAT:47198-47265). **Correction:** round 1 saw only `MLDSA65`; the Secure Enclave **ML-KEM-768** key (the KEM half of the `pq_v1` wrap) is also there.
- Error strings: `pq_v1 installation requires macOS 26 or newer` (NAT:20964, also `FS:152892` "pq_v1 installation signatures require macOS 26 or newer"), `pq_v1 installation requires Secure Enclave` (NAT:20968), `Unsupported installation scheme`, `Wrapped DK not found`, `Install key agreement key not found`, `Install signing key not found`, `Wrapped DK authentication failed`, `Installation metadata missing but secure installation artifacts already exist` (NAT:20958-20990).
- Keychain access group `8CPD4K4TBB.at.studio.AsideBrowser.cryptography` (NAT:20905), service-style names `AsideInstallationAccess`, `AsideInstallationMaterial`, `Aside_Password_Manager_biometric[_<slot>]`, `aside_password_manager_master_key[_<slot>]`, `Aside_Password_Manager_session[_<slot>]`, `aside_password_manager_session_key[_<slot>]`; attributes `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, `...WhenUnlockedThisDeviceOnly`, `kSecUseDataProtectionKeychain` (NAT:20906-20914, 46891-46906).
- **Derived reading of the schemes (Inferred where marked):** `p256_v1` = P-256 ECDH key agreement (Secure Enclave or, per `key_storage:"software"`, a Keychain software key) + HKDF + ChaCha20-Poly1305; `pq_v1` = ML-KEM-768 encapsulation to a Secure-Enclave ML-KEM key + HKDF + ChaCha20-Poly1305, with ML-DSA-65 as the signing scheme, gated on macOS 26+ and a Secure Enclave. **Unknown:** which scheme a fresh macOS 26 install picks (selection logic is in Swift code; the TS side just forwards `scheme`); whether `key_storage:"software"` is a runtime fallback for p256_v1 on Macs without an Enclave. The marketing "post-quantum install key" is therefore Observed as capability, not Observed as default.
- The post-quantum primitives protect **only the installation DK**. Vault data uses XChaCha20-Poly1305 / X25519 / Argon2id (classical). Libsodium's ML-KEM/X-Wing exports are present in the WASM but have no caller in the vault code (grep across `kdf`, `encryption`, `sealed_box`, `keyset`: only `crypto_box_*`).

### 3.2 Storage

| Path (daemon) | Content | Evidence |
|---|---|---|
| `$ASIDE_HOME_PATH/password-manager/accounts/<pwmAccountId>/vault.encrypted.db` | SQLite (`node:sqlite DatabaseSync`), WAL, `synchronous=NORMAL`, `foreign_keys=ON`; no SQLCipher. | DM:1931-1936; `initializeDb` DM:508430-508445 |
| `.../settings.json` | vault settings (plaintext JSON) | DM:1937 |
| `.../apple-credential-exchange-sessions.json` | Apple import session state | DM:1938-1942 |
| `.../audit-logs/YYYY-MM-DD.log` | plaintext JSON-lines audit log, 30-day retention | DM:1943-1944, 511987 (round 1 sec. 4.3) |
| `$ASIDE_HOME_PATH/external-password-managers/<analyticsId>.<sha256(owner)[0:16]>.json` | local state of external-manager unlock-password store (entry ids, keychain key names, state only; secrets are in Keychain) | `secrets.mjs:55-63` (DM:501854+) |
| Keychain (via native `secure-save/read/clear`) | `aside.install.*`, `aside.dk`, `aside.csk_<id>`, `aside.pwm.session_<slot>` (persisted unlock session, DK-encrypted), `aside.external-pwm.v1.<connectionId>.<uuid>`, `aside.channel.v1...` | `secure_storage.mjs`, `biometric.mjs:1-5`, `session.mjs`, `secrets.mjs:80-90` |

Schema (Drizzle, DM:508680-508860; `PWM_SECURITY_DDL` DM:508298):

| Table | Columns (type; **P** = plaintext, **E** = ciphertext) |
|---|---|
| `master_key` (legacy, single row `id=1`) | `key_hash` P (SHA-256(AUK) or HKDF verifier), `salt` P, `kdf_config` P JSON, `secret_key_hash` P nullable (1Password-style secret key slot, no writer seen), `created_at`, `updated_at` |
| `pwm_security` (raw DDL) | `id=1`, `profile` P JSON (salt, KDF params, keysetId, recovery envelope is itself ciphertext), `device_key_envelope` E |
| `vaults` | `id` P, `type` P (`personal|shared|everyone`), `org_id` P, `owner_user_id` P (default `me`), `metadata_encryption` P (`pmk|vmk`), `encrypted_data` E (name etc.), `appearance` P JSON, timestamps, `sync_version`, `revision` |
| `vault_access` | PK (`vault_id`, `accessor_type` user/group, `accessor_id`), `role` P, `encrypted_key` E JSON, `vault_key_sn`, `encrypted_by` P, sync columns |
| `keysets` | `id`, `owner_type` (user/group), `owner_id`, `sn`, `encrypted_by`, `enc_sym_key` E, `pub_key` P, `enc_priv_key` E, sync columns |
| `items` | `id`, `vault_id`, **`category` P**, **`state` P** (`active|archived|trashed`), **`favorite` P**, **`reprompt` P**, `encrypted_data` E, timestamps, `sync_version`, **`agent_access_policy` P** nullable, `revision`; indexes on (`vault_id`,`updated_at`) and `updated_at` |
| `url_index` | `item_id`, **`domain` P**, **`full_url` P** (index `idx_url_domain_item(domain,item_id)`) |
| `attachments` | `encrypted_meta` E, `encrypted_blob` E (blob stored as text), `size` P |
| `sync_change_log` | `entity_type` (`item|vault|vault_access|settings|keyset`), `entity_id`, `operation`, `version`, `encrypted_snapshot`, `base_revision`, `conflict_payload` |
| `sync_state` | `scope`, `last_synced_version`, `last_synced_at` |
| `id_alias_state`, `id_aliases` | sync id aliasing (DM:508303-508330) |

**Answer to round-1 open question 6 (Observed):** `url_index` stores **plaintext** hostnames and full URLs. `buildUrlIndexRows` (DM:509167-509174) writes `{itemId, domain: resolveCredentialDomain(url).hostname, fullUrl}` for every URL of every item, including in the local DB for items that the user never shared. It is the matching index for autofill. So the set of sites a user has accounts on is readable by anyone with file access to `vault.encrypted.db`, without any key. Also plaintext: item category, favourite, "ask for password" flag, state, per-item agent policy, vault type/appearance.

Not encrypted at rest at file level (no SQLCipher/`PRAGMA key`); confidentiality = field-level AEAD. File permissions: no chmod/umask handling for the DB path was found (Unknown).

### 3.3 Unlock flows and agent access

#### 3.3.1 Unlock paths
1. **Password** (`unlockWithPassword`, round 1 section 1.2, DM:515022-515100; new facts): derive PMK via `unlockPwmRoot` (Argon2id with the profile's stored params, DM:508531-508549) then decrypt `encSymKey` and verify by decrypting `encPrivKey`. Legacy rows go through `unlockMasterKey` (`key_hierarchy`) and `migratePwmAccount` (`account_security$1` `migrate`) which creates the keyset root and `device_key_envelope`.
2. **Recovery key**: `recoverPwmPassword` (DM:511767) verifies the recovery key, re-wraps the root with a new password (new salt, `revision+1`), PUTs the new bundle. A step-up proof is required via `POST /auth/step-up` and `/auth/step-up/verify` with `purpose:"recovery.regenerate"` (email code), valid `expiresIn` seconds.
3. **Biometric** (`biometric.mjs`, DM:507681-507800): helper commands `status`, `enroll`, `unlock`, `unlock-batch`, `verify`, `remove`. `enroll` sends `{accountId: nativeSlot}\n<payload>` on stdin, where payload = `JSON(encrypt("pmk.biometric", PMK))` if the DK is unlocked, else base64(PMK); `unlock` returns the key, decoded by `decodeBiometricKey` (JSON -> DK-decrypt, else raw base64). 3-second cooldown after failure (`unlockCooldownUntilByAccount`). Windows maps to `windowsHello` (`resolveBiometryType`). **Derived:** the biometric Keychain item holds the PMK (DK-encrypted when possible); the biometric prompt gates the Keychain read via `SecAccessControl`/`LAContext` (strings: `SecAccessControl failed:`, `Biometric unlock is not enrolled`, `unlock your vault`, `verify your identity`). The exact `SecAccessControlCreateFlags` is not recoverable from strings (Unknown).
4. **Cross-session persistence** (`session.mjs`): after unlock the PMK is stored, DK-encrypted with purpose `pwm.session.<id>.<incarnation>`, in Keychain item `aside.pwm.session_<id>` together with `expiresAt`, `agentExpiresAt`, `lastPasswordVerifiedAt`; reloaded on daemon start (`loadPwmSessionFromKeychain`). Default `autoLockTimeout` 10080 min (7 days); `-1` = never (DM:126720, `session.mjs` load).
5. **Profile-wide**: `unlockAll` (`passwordManagerProfileProcedure`, DM:570946) and `biometricUnlockAll` unlock every account bound to a Chromium profile.

#### 3.3.2 `agentAccessPolicy`
- Values (Observed, DM:504570, PP:19080): `always`, `while-unlocked`, `never`. Global default in code: **`while-unlocked`** (DM:126741 `DEFAULT_APP_SETTINGS`, PP:210). Per-item override column `items.agent_access_policy` (nullable). Help text says "default is Always allow" (`$S/site/text/help_passwords.md:75`) - **still a conflict, confirmed**; both settings paths (daemon defaults and extension defaults) say `while-unlocked`. No code path was found that writes `always` at setup.
- Logic (DM:517124 and `agent_access.mjs:3`): `item policy ?? global`; `never` -> not accessible; `while-unlocked` -> accessible iff the vault **UI is not locked**; `always` -> accessible. Additionally the daemon requires a live PMK for agents: `hasAgentAccess` -> `getAgentSessionMasterKey` (DM:511118).
- **New finding (Derived):** `getAgentSessionMasterKey` returns the in-memory PMK unless `agentExpiresAt` is a number in the past (`isExpired` is false for `null`). I grepped every assignment of `agentExpiresAt`: it is only ever `null`, or restored from the persisted blob, which is also `null` (DM:510855, 510951, 511015, 511047, 511089). Therefore `agentExpiresAt` is **never set to a deadline in this build**. Consequences:
  - `lockPasswordUiSession` (DM:511072-511087, used by `lockUiSession`) sets `expiresAt = UI_LOCKED_EXPIRES_AT (0)` and clears the persisted Keychain copy **but keeps `masterKey` in RAM**; agents keep access under `always` (that is the design the round-1 "UI lock vs agent" note described).
  - When the auto-lock timer expires, `getSessionMasterKey` returns null (UI view) but only calls `clearPasswordSession` if `isExpired(agentExpiresAt)` - which is false - so the PMK **stays in daemon memory** after the visible "auto-lock" and remains usable for agents under `always` until the daemon exits or an explicit `lock` (DM:515290-515293 `lock()` = `clearPasswordSession`) is performed. Inferred risk: the "auto-lock after N minutes" does not zero the key for the agent path. (Not run; static reading of `session.mjs:getSessionMasterKey/getPasswordSessionExpiresAt`.)
- Agent create/update/TOTP enroll are gated by `requireCreateAllowed` (not accessible -> error; `never` -> error; `while-unlocked` + UI locked -> error) (DM:517738-517760). `listVaults` is `[]` unless allowed.
- Excluded domains (`neverSaveDomains`): still no evidence they are applied on the agent path (Unknown, as round 1).

#### 3.3.3 How agents request credentials (REPL globals and what they return)

The REPL (QuickJS WASM host `QuickJSBridge`, DM:521502) gets these password-related globals when the session is not incognito (DM:522286-522351):

| Global | Condition | Methods | What the agent receives |
|---|---|---|---|
| `passwordManager` (`PasswordManagerRepl`, DM:517977) | `!incognito` | `listAccounts`, `listVaults`, `listItems`, `autofillItem(page, pwmAccountId, itemId)`, `createItem`, `updateItem`, `enrollTotpFromPage`, `fillOneTimeCode`, `generatePassword`, `fillPassword` | summaries without secrets; `generatePassword` returns `{type:"generated-password-ref", refId}`; autofill returns nothing (prints "Password-manager autofill triggered.") |
| `externalPasswordManagers` (`ExternalPasswordManagersRepl`, DM:502315) | `!incognito` and desktop (darwin/win32), not cloud (`assertExternalDesktop`, DM:501700-501716) | `list()`, `autofillUnlockPassword(page, provider, ref)` | status only; the user's stored unlock password for the provider is typed into the provider's extension page by CDP; the agent never gets the string |
| `applePasswords` (`ApplePasswordsRepl`, DM:396618) | `isApplePasswordsSupported()` = darwin and Darwin major >= 25 (macOS 26) (DM:302009), **no incognito gate except for `saveLogin`** | `capabilities`, `requestAuth`, `verifyAuth(pin)`, `listLogins(url)`, **`getPasswords(url, username)`**, `getOtps(url)`, `saveLogin`, `autofillLogin` | **plaintext passwords and OTPs returned to REPL code** (see 3.5 and threat model) |

Corrections about the names in the brief:
- **`password_input` is not an agent "request credentials" tool.** The module `password_input` (DM:502120-502190) holds three helpers (`resolvePasswordInput`, `fillPasswordInput`, `submitPasswordInput`) used only by `autofillUnlockPassword` to type a stored *external manager* unlock password into `<input type=password>` on the provider's own `chrome-extension://<providerId>/` page. Guards: same-origin check on `location.protocol//host`, `INPUT` type password, not disabled/readonly, editability check, `page` must belong to the agent's own browser tab and to the profile owner's account (`EXTERNAL_PAGE_NOT_AUTHORIZED`), frame/context identity re-checked before and after fill (`EXTERNAL_PAGE_CHANGED`), value set with the native `HTMLInputElement.prototype.value` setter plus `input`/`change` events, then Enter. Failures are reported as one generic message ("External password manager unlock was not confirmed. Inspect the page before continuing; do not automatically retry").
- **`is_capture_allowed` (`isCaptureAllowed`, DM:324494-324532) is not a vault gate.** It is the Context-Awareness/memory capture gate (settings `contextAwareness.enabled|pausedUntil|captureTypedText|rules[do_not_observe]`, blocked Aside Computer Use apps on Windows). It uses `credential_domain` (`resolveCredentialDomain`, DM:324438: hostname + public-suffix registrable domain via the `psl`-style parser) only to compare a `urlDomain` rule. It has no relation to `autofillItem`. The vault's own URL scoping is `findMatchingLoginItemsByUrl`.
- **`credential_domain`** is also used by the vault for `url_index` hostnames (`buildUrlIndexRows`) and by `/credentials/metadata` lookups (DM:565968-566004).

Autofill chain (round 1 section 4.1 verified, plus facts): daemon `Aside.performPasswordManagerAutofill` over the extension bridge -> Agent Manager -> `chrome.runtime.sendMessage("clcdgiame...", {command:"performAutofill"})` -> Vault `onMessageExternal` (sender id check `fjdhphbdlfjogobdofoaagnlnkoibdge`, PP:49673) -> daemon `getAgentAutofillPayload` -> `chrome.tabs.sendMessage(tab, {command:"fillCredentials", ..., privilegedSource:"agent"}, {frameId:0})` (PP:35352+). `buildLoginFillPayload` (DM:517387) and `buildStructuredFillPayload`/`deriveAutofillFields` (DM:517485) show the payload contents: login = `{username, password}` (OAuth/passkey variants carry no password); card = `{cardType, cardholderName, number, expMonth, expYear, cvv}`; identity = `{firstName, lastName, fullName, birthDate (YYYYMMDD), email, phone, address1, city, state, postalCode, country}`. Card/identity items have **no URL check** in `getAutofillPayload` (DM:517700-517716) and no per-fill user prompt.

#### 3.3.4 How the extension and the browser authenticate to the daemon
- Challenge-response: `GET /auth/daemon/challenge?clientKind=...` -> `{challenge, challengeId}`; the extension calls the private browser API `chrome.asideAccount.signDaemonAuthChallenge(challenge)` (schema in `FS:126657`: `asideAccount.signDaemonAuthChallenge`) which signs `"Aside Daemon Auth v1\0" + challenge` (string `FS:94148`, "Aside Daemon Auth v1") using the **installation signing key**; `POST /auth/daemon/session` returns a bearer; `/auth/daemon/verify` also exists (digest `3997-daemon_auth`). Errors seen in the browser binary: `Invalid daemon auth challenge`, `Installation signing key unavailable`, `Permission denied: missing private entitlements`, `Aside account profile context unavailable` (`FS` near 94140-94150).
- **Chromium-side consumer of the same scheme:** `chrome/browser/ui/autofill/aside_vault_settings_request.cc` (`FS:268683`; strings `?input=`, `OnAuthorized`, `Missing or invalid daemon Authorization.`, `useBuiltinPasswordManager`) issues `GET http://127.0.0.1:21420/trpc/passwordManager.settings.get?input=...` (`FS:96112`) and reads `useBuiltinPasswordManager`. **Derived:** the browser asks the daemon whether the Aside Vault is the active built-in password manager and uses the answer in autofill UI; it must present the signed-challenge bearer (`OnAuthorized` callback).

#### 3.3.5 Cloud-agent PMK upload and revoke (corrected)
- Endpoint: `POST https://api.aside.com/cloud-agent/sessions/<sessionId>/vault-key` with `{pmk: base64(PMK), keysetId?}` -> `{expiresAt}` (`cloud_seed.mjs` = DM:566896-566930 `seedCloudPasswordManager`). **Correction:** it reads `getSessionMasterKey(accountId)` (the **UI session** key), not the agent session key; so it requires the vault to be unlocked in the UI, errors `LOCKED` ("Unlock Password Manager to continue this cloud task.") otherwise, and `FORBIDDEN` if `agentAccessPolicy === "never"` ("Allow agent access in Password Manager settings first.") or if the Password Manager account is not the Aside account signed in to the task (owner kind `aside`, `userId` equality, re-checked after settings read).
- Revoke: `DELETE ${apiBase}/cloud-agent/sessions/<sessionId>/vault-key` with `authorization: Bearer <token>` (Agent Manager `assets/conversation-BqA0Xc0h.js`, `lock` mutation; failure text "Could not lock the cloud vault. Try again."). It also calls local `passwordManager.auth.lock` (full lock) first.
- UI driver (Observed): hook `De` in `conversation-BqA0Xc0h.js` polls the cloud session; a suspension of kind `ask-user-question` whose first question has header `"vault-unlock"` is the cloud tool `request_password_manager_unlock` (tool description DM:546194: "Ask the user to unlock Password Manager for this cloud browser... unlock runs on the user device and automatically resumes this call... Do not ask for the master password through SendMessage"). The mutation `transfer` = (optional `auth.unlock` with the typed password) then `auth.seedCloud` then `resolveSuspension` with answer `"unlocked"`; a decline answers `"cancelled"`. **Observed:** the React effect `useEffect(() => { ... y.mutate(void 0) }, [...])` runs **without checking `f` (the pending vault-unlock request)**: when the local vault is unlocked and initialized, the provider is mounted and this view has not yet seeded, it uploads the PMK automatically. **Inferred:** where `Ps` is mounted (cloud task conversation view) this means opening a cloud task while the vault is unlocked and policy != never transfers the PMK without a separate confirmation tap; I did not verify every mount site.
- What the server does with the PMK (retention, KMS, scope): **Unknown**. The cloud runtime then holds the vault in a daemon with `PLAINTEXT_DK` (no DK encryption layer, `dk_manager.mjs:39`).
- `finalConfirm` (`runtimeConfig.finalConfirm`, DM:107065, prompt block DM:546627-546650 `<final_confirm>`): a **prompt-level** rule (only applies when `permissionMode !== read-only`, not for headless/sub-agent sessions, and only top-level or side-chat sessions get the block). It tells the model to call `request_action_confirmation` before "sending messages... purchases... account/security/privacy changes... final form submissions" and says "You may still navigate, read, draft, fill forms before submit". There is **no code coupling** between finalConfirm and `passwordManager.autofillItem`: autofill is allowed under the vault policy alone, and the content script submits the login form itself (`submitAfterAutofill` default `true`, `skipSubmit` only if asked). Derived interplay: logging in via the vault is treated as "fill forms before submit" by the prompt, but the vault's fill submits immediately; a credit-card fill is also a "fill before submit" step with no extra prompt. A payment submit would need the model to honour `<final_confirm>`; the vault does not enforce it. Unattended runs add `UNATTENDED_RUN_PROMPT` (not vault-specific).

### 3.4 Autofill and passkeys

#### 3.4.1 Content scripts and detection (round 1 section 2 verified; new details)
- `content/content.js` (manifest content script, all frames, `document_start`) only builds the shadow-DOM host + `<iframe src=chrome-extension://.../iframe.html#/_extension/_iframe/{inline-menu|login-suggestion|notification-bar|account-password-dialog|fido2-dialog}/>` UI (routes from `iframe-D0ItNf40.js` route table). UI runs in the extension origin, not the page.
- `content-runtime.js` is injected on demand into the ISOLATED world by `chrome.scripting.executeScript({files:["content-runtime.js"], injectImmediately:true, world:"ISOLATED"})` (PP:49325-49360) and bootstraps once (`window.__ASIDE_PM_CONTENT_RUNTIME_BOOTSTRAPPED__`, CR:21987). It owns field detection (MutationObserver `Mu`, rule table with `autocomplete_score`, contexts `login`, `login-step-identifier`, `login-step-password`, `change-password`, `otp`, `oauth-provider`), save-prompt/autosave capture and filling.
- Capture of typed credentials: the runtime observes submitted forms (`evaluateAutosaveState`, `showAutosaveNotification`, `cachePendingSelectedAutofill`, `cacheMultiStepUsername` in the PP handler map PP:50160-50370) to offer "save login / update password"; `neverSaveDomains` suppresses. Cached multi-step username is kept in `chrome.storage.session` (workflow keys `notification-bar:pending:<tabId>`, PP:23821).
- `autofill-page-script.js` (MAIN world, 1,403 bytes): listens for `window.postMessage({type:"BRO_AUTOFILL_ACTIVATE_SUBMIT_CANDIDATE", bridgeId:"submit_<n>_<n>"})`, finds `[data-bro-submit-bridge-id=<id>]`, clicks it; for `<a href="javascript:...">` where the click is not prevented it executes the href with `globalThis.eval`. Purpose: submit-after-fill with page-world semantics. Observed: `a = globalThis.eval; a(t)` where `t` is the URL-decoded `javascript:` body of an element **the page itself owns**; the message is a window `postMessage`, so any page script can trigger it (but only against elements it can already click; no new capability for the page). Inferred: low severity.
- Offscreen document: only clears clipboard (`navigator.clipboard.writeText("")`, fallback `execCommand("copy")`, then `window.close()`); reason `CLIPBOARD`, justification "Clear copied secrets from the clipboard after a timeout" (PP:29695-29710; `EXT/assets/offscreen-2pbTn94C.js`).
- Password generator chunks `password-generator-*.js` (options minNumbers/minSpecial/customSymbols) and the 1Password-like item model (categories incl. software license `100`, driver license `103`, outdoor license `104`, field types `concealed`, `monthYear`, `sshKey`, `reference`, `linked`, `totp`).
- Equivalent domains default: `[apple.com, icloud.com]`, `[google.com, youtube.com, gmail.com]`, `[microsoft.com, live.com, outlook.com]`, `[amazon.com, aws.amazon.com]` (DM:126726-126737); `allowAutofillOnHttp:false`.

#### 3.4.2 `identity_autofill_values` and the field mapping
- Daemon module `identity_autofill_values` (`1369-esm-identity_autofill_values.mjs`, DM:126781-126830) provides `composeFullName(first, last)` (Hangul names are composed `last+first` with no space; otherwise `[first,last].join(" ")`), `formatBirthDateValue(epochSeconds)` -> `YYYYMMDD`, `parseBirthDate` (accepts 8-digit, 6-digit with 2-digit-year pivot at the current year mod 100, and 3-part forms with day/month disambiguation; valid only 1900-2099).
- Mapping table (`deriveAutofillFields`, DM:517485-517530): credit card item ids `type`, `cardholder`, `ccnum`, `expiry` (monthYear `YYYYMM`), `cvv` -> `{cardType, cardholderName, number, expMonth, expYear, cvv}`; identity ids `firstname`, `lastname`, `birthdate`, `email`, `defphone`, `address{street,city,state,zip,country}` (with legacy aliases `first-name`, `last-name`, `phone`, `email`) -> `{firstName, lastName, fullName, birthDate, email, phone, address1, city, state, postalCode, country}`.
- Content-runtime side: those names are mapped to Chromium-style autofill types (`cc-number`, `cc-name`, `cc-exp-month`, `cc-exp-year`, `cc-exp`, `cc-csc`, `given-name`/`first-name`, `postal-code`, `birthDate` ... CR:5345-5359, 13105-13128, 13658-13733, 15375-15409). Two-digit-year handling: if the target input `maxLength === 2` or matches `\byy\b`, use the short year (`CR:13661`). Card fill across payment iframes uses `fillCardFrame` to an allowlist of processors (`gF` in PP, round 1).
- Only logins are URL-matched on the agent path (`findMatchingLoginItemsByUrl`); cards and identities are filled wherever the agent asks (DM:517700-517716).

#### 3.4.3 TOTP
- Present. Daemon `otpauth` 9.6.0 (split 3766), `vault_otp` (split 3768): TOTP stored as field type `totp` (`otpauth://` URI) or as a `concealed`/`string` field starting `otpauth://`; section id `credentials`, field id `otp`, label "one-time password". `getItemOTPConfig` accepts `otpauth://totp/...` (`secret, algorithm, digits, period`) or a bare base32 secret; `getItemOTP` generates the code. REPL `fillOneTimeCode` generates the code in the daemon and sends it to the page via `Aside.fillPasswordManagerTotpCode {targetId, code}` (DM:518030-518050). The code is **not** returned to the agent. `enrollTotpFromPage` screenshots the page (JPEG q=90), sends it to the extension (`Aside.scanPasswordManagerTotpQr`), which decodes the QR with **jsQR** and returns the `otpauth` URI to the daemon; replacing an existing authenticator needs `{itemId, replace:true}` and tells the agent to confirm with the user first.
- Extension: setting `autoCopyTotp` (default true) copies the TOTP after autofill (PP:37644), then the offscreen doc clears the clipboard.

#### 3.4.4 FIDO2 / passkeys (round 1 section 3 verified, plus)
- Page script registered with `chrome.scripting.registerContentScripts({id:"aside-fido2-main-world", world:"MAIN", runAt:"document_start", allFrames:true, persistAcrossSessions:true})` (PP:33382-33425), only when the built-in password manager is enabled.
- It wraps `navigator.credentials.create/get` and `PublicKeyCredential.getClientCapabilities`, talks to the isolated-world script via `window.postMessage(..., "*")` with `ASIDE_FIDO2_*` types and ids `fido2_<counter>_<16 random bytes hex>`; the receiving side checks `event.source === window`. Request timeout 120,000 ms (`fido2-page-script.js:154`); conditional-UI observer disconnects after 10 s (`:570`).
- Background (`TS` create PP:34088+, `qS` get): rpId/origin validation (`HI`), rejects requests carrying extensions it cannot honour (`RI`) -> `fallback:true` to the browser's native WebAuthn; algorithms filtered to ES256 (`-7`, `QS`); key generated with WebCrypto `ECDSA P-256` (PP:33587-33600) and stored as JWK in the item's `passkeys[]` (`credentialId, rpId, rpName, userHandle, userName, counter, keyType:"public-key", keyAlgorithm:"ES256", keyCurve, keyValue, creationDate`); new credentials use attestation `"none"` and `counterMode:"none"` (counter 0) (PP:33498, 33981-33982); user dialog (`showFido2Dialog`) is required for create and for get unless conditional; user verification can be forced by `authenticatorSelection.userVerification` (PP:34228) and uses `W2` (password or biometric re-verify).
- **Agent path: none.** The line range PP:33380-34500 (create/get/conditional) contains no `agent`, `agentSessionId` or `privilegedSource` reference; the REPL has no passkey method. Imported passkeys appear as `loginType:"passkey"` items; `buildLoginFillPayload` returns only `{username, passkeyUserName}` for them (no key material). Derived: agents cannot sign with passkeys; they can only trigger a normal page-level WebAuthn flow that the human must approve.
- Import normalisation `normalizeImportedPasskeyKey`: accepts JSON/JWK as is, or base64url PKCS#8 ECDSA P-256 converted to JWK (`plaintext_routes`, split 3942).

#### 3.4.5 The unmasked-input concern (`inputValueElement`): confirmed, with sharper scope
- **Observed:** `Locator.inputValue()` (DM:136012-136015) -> `inputValueElement` (DM:134738-134745) evaluates `function(){ return this.value || ''; }` in the page with no `type=password` check. The page-snapshot reader does redact: `readTextboxValue` returns `"[redacted]"` for non-empty `input[type=password]` (DM:130732) and treats `password`/`tel` as sensitive types (`SENSITIVE_INPUT_TYPES`, DM:130550); the Fill path deliberately avoids echoing a password-field value in its error (DM:134452-134462: error text omits the field value when the target is `type=password`). So the code base is explicitly aware of the leak class and guards it in snapshots and in fill errors, but the generic accessors are not guarded: `locator.inputValue()`, `page.inputValue(sel)` (DM:138134), `locator.evaluate(...)`, `page.evaluate(...)`, `innerHTML`/`textContent`/`getAttribute`, screenshots.
- **Derived:** after `passwordManager.autofillItem`, the plaintext is a DOM property of a page that the same agent drives through CDP; the agent can read it with one call. The vault's guarantee ("The agent can use the login action, but it does not receive the raw password", `$S/site/text/help_password-manager.md:8`) therefore holds for the **API surface** of `passwordManager.*`, not for the browser state. **Inferred risk (unproven; not executed):** a model that is prompt-injected, or merely curious, can exfiltrate any filled credential, card number or CVV. Mitigation noted: the REPL sandbox is QuickJS and `ApplePasswordsRepl`/`ExternalPasswordManagersRepl`/`AsideRepl` are wrapped with `hardenReplSurface` (DM:522331-522345), but `PasswordManagerRepl` and the Playwright-style page objects are not obviously filtered (I did not find an output scrubber keyed on vault values).
- The Apple Passwords REPL (3.5) removes even that nominal barrier: `getPasswords()` returns the password as data to the agent.

### 3.5 Import from, and integration with, external managers

#### 3.5.1 Three different mechanisms (the brief's names)
| Name | What it actually is | Evidence |
|---|---|---|
| `detect_password_managers` | Installed-manager discovery (onboarding / import UI). macOS app paths `/Applications`, `~/Applications`, `/System/Applications`; Windows `LOCALAPPDATA`/`ProgramFiles` paths; plus Chromium-profile extension presence across all detected Chromium profile dirs (`detect_browsers`). Output `{id, metadata:{detectionSources:[{type:"local-app"|"browser-extension", label, browserName?, profileName?}], currentProfileInstalled}}`, sorted browser-extension first. | DM:503866-503932; configs DM:503933-504010; tRPC `detectPasswordManagers` DM:516327-516357, input schema DM:565819 |
| `chromium_extension` | helper `hasChromiumExtension(profilePath, ids)`: true if `Extensions/<id>`, `Local Extension Settings/<id>` or `Preferences`/`Secure Preferences` -> `extensions.settings.<id>` exists | `chromium_extension.mjs:1-35` |
| `external_password_managers` | **Not an importer.** It is the agent feature "unlock the user's external password manager's browser extension for them": `ExternalPasswordManagersRepl.list()` and `autofillUnlockPassword()`, plus the secret store `ExternalPasswordManagerStore`. | DM:501717-501850 (`externalPasswordManagers`), 501854-502110 (store), 502212 (autofill), 502315 (REPL) |

Provider ids and extension ids (public identifiers): 1Password `aeblfdkhhhdcdjpifhhbdiojplfjncoa`, Apple Passwords `pejdijmoenmkgeppbflobdenhhabjlaj` (also native-host origin `mfbcdcnpokpoajjciilocoachedjkima`), Bitwarden `nngceckbapebfimnlniiiahkandclblb`, Dashlane `fdjamakpfbbddfjaooikfcpapjohcfmg`, LastPass `hdokiejnpimakedhajhdlcegeplioahd`, NordPass `eiaeiblijfjekdanodkjadfinkhbfgcd`, Proton Pass `ghmbeldphafepmbegfdlkpapadhbakde` (DM:503933-504010; `PROVIDER_EXTENSION_IDS` DM:68160 excludes Apple Passwords). Seven providers: `1password, apple-passwords, bitwarden, dashlane, lastpass, nordpass, proton-pass`.

`ExternalPasswordManagerStore` (user stores the unlock password of a provider once; the agent later triggers the fill):
- Secret schema `{version:1, owner, connection{provider, connectionId}, password}` encrypted with `encrypt("external-pwm.v1:<owner>:<provider>:<connectionId>", ...)` = DK ChaCha20-Poly1305 (3.1.1) and written to Keychain key `aside.external-pwm.v1.<connectionId>.<uuid>` (`secrets.mjs:80-120`); read-back verified after save (`EXTERNAL_READBACK_FAILED`); `apple-passwords` cannot have a stored password (`EXTERNAL_INVALID_PASSWORD`).
- Owner binding: owner = `<analyticsId>:<mode>:<userId|local>` plus an epoch; account switch, sign-out or suspension throws `EXTERNAL_OWNER_CHANGED` / `EXTERNAL_OWNER_UNAVAILABLE`; operations are serialised and cancellable (`#t` epoch).
- **Migration from vault items:** `importPassword(connection, source, readSource)` copies the old Vault item `{pwmAccountId, vaultId, itemId, revision}` (login item tagged `itemPurpose.type = "external-password-manager-unlock"` or title/URL/notes marker "Aside external password manager unlock credential", `external_unlock_item.mjs`) into the store, states `retained | cleanup-pending | retired` (`secrets.mjs:60-72,190+`). These legacy items are filtered out of the agent's `listItems` (`isExternalUnlockPasswordItem`, DM:517580) and are **not redacted** in redacted snapshots (`redact_vault_snapshot.mjs`: notes kept when `!itemPurpose && isExternalUnlockPasswordItem`, to keep the marker text).
- Unlock requires that the provider's extension be installed in the agent's browser profile (`hasChromiumExtension`), else "<provider> extension is not installed in this browser profile.".

#### 3.5.2 Apple Passwords (two separate integrations)
1. **Agent REPL `applePasswords`** (macOS 26+): the daemon writes `~/Library/Application Support/Google/Chrome/NativeMessagingHosts`-style manifest (`getMacApplePasswordManagerNativeHostManifestPath`) for `com.apple.passwordmanager` -> `/System/Cryptexes/App/System/Library/CoreServices/PasswordManagerBrowserExtensionHelper.app/Contents/MacOS/PasswordManagerBrowserExtensionHelper`, `allowed_origins` = the two Apple extension origins (manifest text DM:396608-396617). The Agent Manager bridge speaks Apple's SRP-style PAKE with a 6-digit PIN that the **user** must read from a system dialog and give to `verifyAuth(pin)` (round 1 section 6.3). After that `getPasswords(url, username)` returns `[{username, password, domain, ...}]` and `getOtps(url)` returns OTPs to the REPL; `autofillLogin` calls `getPasswords` then `locator.fill(password)` from REPL code (DM:396700-396730, selectors `input[type="password"], input[autocomplete="current-password"], input[autocomplete="new-password"]`), `saveLogin` can write a login (blocked in incognito, http(s) only, can read values from page inputs via `inputValue()`).
2. **Import via Credential Exchange** (user-driven): daemon route `/password-manager/import/apple-credential-exchange` and a helper app **Aside Password Importer.app** with an `AsidePasswordImporterProvider.appex` plug-in (macOS Credential Exchange API; installs via `ditto`, `lsregister -f`, `pluginkit -a`; launched with `open <app> --args --aside-home <p> --daemon-base-url http://127.0.0.1:21420 --aside-product-variant stable --account-id <slot> --exchange-session-id <uuid>`; DM:567279+ `runAppleCredentialExchangeImport`, `launchAppleCredentialExchangeImporterApp`, `installAppleCredentialExchangeApp`). Support matrix `getApplePasswordsImportSupport` (DM:567575): Passwords.app import on macOS >= 15, **passkey import >= 26**, agent integration per `isApplePasswordsSupported`. Session store in `apple-credential-exchange-sessions.json` with TTL/retention, states `pending, importing, succeeded, failed, expired, cancelled`, single active session. Requires the vault to be unlocked (`assertAppleCredentialExchangeImportUnlocked`). Items created with the global agent policy argument (`createAppleCredentialExchangePasswordItem(..., agentAccessPolicy, ...)`), URLs normalised to https, passkeys imported with `keyAlgorithm ES256`.
3. If the importer app is missing the daemon error says: "Aside Password Importer is not built yet. Build apps/native-helper/credential-exchange/Aside Password Importer.app first." (leaks first-party monorepo path, informational).

#### 3.5.3 Other importers
- **1Password local database** (`onepassword_local_extractor`, DM:569258-569700): `detect1PasswordDb` opens `1password.sqlite` (read-only, under `~/Library/Group Containers/2BUA8C4S2C.com.1password/...` on macOS or `%LOCALAPPDATA%\1Password` on Windows, `get1PasswordDataDir` DM:1948+) and lists accounts (`account_uuid, user_email, user_name, base_url`). `extract1PasswordLocalDb(masterPassword, accountUuid)` then: reads the **Secret Key from the app database** (`sign_in_provider.secret_key`) and de-obfuscates it by XOR with a hard-coded 1Password obfuscation constant (kind: static key in `deobfuscateSecretKey`, DM:569258, value not reproduced), derives the 2SKD (`compute2SKD`: HKDF(salt/email) + PBKDF2-SHA256 with the account's iteration count, XOR with an HKDF of the secret key; DM:569276), RSA-OAEP(SHA-1) decrypts keyset chain and AES-256-GCM decrypts vault keys and item overview/details, supporting both `account_objects` and split-table schemas. **Observed:** this decrypts another vendor's local vault using the user's 1Password master password plus the Secret Key it reads from disk; the result is mapped (`onepassword_converter`, `onepassword_references`) into Aside items, with `decryptionFailures` and passkey counts reported.
- **NordPass** (`nordpass_import`, `nordpass_converter`), **import sessions** (`import_session_store`), **de-dup** (`deduplicate_items`), and on Windows browser-profile import from `WINDOWS_BROWSER_IMPORT_SOURCES` (Chrome, Edge, Brave, Helium, Comet; round 1).
- Popup file import labels (`edit-mode-CnMO9fHm.js`): `1password`, `1pux`, `bitwarden`, `csv_bitwarden`, `json`, `nordpass`, `apple`/`apple-passwords`/`csv_apple_passwords`, `proton-pass`, `csv_lastpass`, `csv_dashlane`, `csv_chrome`, `csv_firefox` (parsing in the extension, plaintext through the tRPC `createItems` -> `items_imported` audit event).

### 3.6 Sync of vault data and server endpoints

- Protocol: `x-pwm-protocol: 3` header on every call (`fetchPwmAPI`, DM:505516-505540); body field `protocol: getLocalPwmSecurity ? 3 : 2`. Bearer `Authorization` = Aside account access token (`getCredential`, refreshed on `isAccessTokenRefreshError`).
- Entities (`syncEntitySchema`, DM:509717-509730): `entityType ∈ vault, vault_access, vault_key, item, attachment_meta, settings, keyset`; fields `entityId`, `encryptedPayload` (string), `metadata` (record; plaintext, carries e.g. `type`, `orgId`, `appearance`, `metadataEncryption`, `updatedAt`, `baseRevision`, and for access rows `vaultId, accessorType, accessorId, role, vaultKeySn, encryptedBy`), `deleted`, `revision`, `version`.
- Calls (all to `https://api.aside.com` through `fetchAsideAPI`; base path prefix not shown in the module text, the `/pwm/v1/...` paths below appear literally): 
  `POST /vault/sync/commit` (`{protocol, entities, expectedVersion}` -> `{accepted, conflicts, forbidden, newVersion}`; 403 carries `forbidden/accepted` lists), `POST /vault/sync/get-updates` (cursor pagination by `{version, entityType, entityId}`, max 1,000 pages), `GET /vault/sync/manifest/v2?conditional=1&etag=` (ETag cached, <=20 entries), `GET /vault/sync/id-aliases`, `POST /vault/sync/identities` (legacy id registration, batches of 500), `GET|PUT /pwm/v1/security`, `GET /pwm/v1/security/migration`, `POST /pwm/v1/security/reset` (DM:570772), `POST /pwm/v1/keysets/ensure`, `GET /pwm/v1/keysets/lookup?email=`, `GET /pwm/v1/orgs`, `POST /pwm/v1/images`, `GET /pwm/v1/items/<id>/history`, vault access (`/pwm/v1/vaults/<id>/access[/<type>/<id>]`, `/pwm/v1/vaults/<id>/adopt`), `GET /auth/onboarding/recovery-material`, `/auth/step-up[/verify]`, `/credentials/metadata` (site name/logo/brand colour lookup for URLs, up to 100 URLs per request, PP:15456/43826, popup `Er` schema).
- Extension-side Aside-auth endpoints (standalone/web mode, `backend-*.js`, `auth-*.js`, PP:14663-14749): `/auth/email/start`, `/auth/email/verify-code`, `/auth/token/refresh`.
- Server-visible plaintext: entity ids, `entityType`, vault/org/accessor ids and roles, timestamps and revisions, `metadata.type`, `appearance` (vault colour/icon), `agent_access_policy` is in the item `metadata`/row fields (`ROW_FIELDS = [state, favorite, reprompt, agentAccessPolicy]`, DM:512194), so the server also learns per-item agent policy and item `category`/`favorite` (Derived from row projection; exact wire metadata keys not fully traced).
- Synced settings (`SYNCED_APP_SETTINGS_FIELDS`, DM:126744): `autofillEnabled, submitAfterAutofill, showInlineMenu, showSuggestionCard, enableSavePrompt, enableChangePasswordPrompt, autoCopyTotp, neverSaveDomains, allowAutofillOnHttp, disableInIncognito, equivalentDomains, accountPasswordVerificationInterval, agentAccessPolicy`, encrypted with the HKDF `aside.pwm.settings.v1` key; **a policy change on one device therefore propagates to the others**. Not synced: `autoLockTimeout`, `biometricUnlockEnabled`, `useBuiltinPasswordManager`, `externalPasswordManagerProviders`.
- Account lifecycle edge cases coded: the server-reset detection (`assertPwmSyncReady`: if the server bundle has a higher keyset `sn`, the local store is **replaced** and the user told "Aside Vault was reset on another device"), `LOCAL_ONLY_VAULTS` guard when adopting a rotated password, `replaceLocalPwmStore`/`discardLocalPwmStore` wipes DB, session, biometric and settings.
- Real-time: WebSocket `aside-events` topic `pwm` (`pwm.changed`) invalidates caches (PP:50380-50420, round 1).

### 3.7 Chromium-side pieces (strings only)

| Item | Evidence | Reading |
|---|---|---|
| `chrome/browser/profiles/aside_account_password_gate.cc`, class/log tag `AsideAccountPasswordGate` | `FS:250716-250717`; methods `IsBootstrapWindowRequired`, `RefreshBootstrapState`, `OnBootstrapStateLoaded`, `PostHideNormalBrowsers`, `PostMaybeShowBootstrapWindow`, `PostCloseStaleBootstrapPopupAfterExtensionReload`, `PostMaybeOpenFreshBrowser` (`FS:250718-250725`); Objective-C `isAsideAccountPasswordGateActive` on the app delegate (`FS:390332`) | Inferred: a startup gate that hides normal browser windows and shows a bootstrap popup (the Vault extension's account-password dialog) until the account password is confirmed and the extension is available; it reloads/replaces a stale bootstrap popup when the extension reloads. Code not decompiled. |
| Command-line switch `aside-account-password-popup` | `FS:92581` (in the switch list next to `read-anything-side-panel...`) | a toggle/override for that popup; usage Unknown |
| Prefs | `aside.account_password_extension_available` (`FS:82878`), `aside.automatic_password_gate_suppressed` (`FS:82877`) | Inferred: first records that the Vault extension is loaded/available, second suppresses the automatic gate; only names are known |
| `AsideAccountPasswordDownloadUiSuppressed` | `FS:96555` (in a list of download/update prompt metrics) | Inferred: download UI is suppressed while the gate is active |
| `chrome/browser/ui/autofill/aside_vault_settings_request.cc` | `FS:268683-268686`; daemon URL `FS:96112` | described in 3.3.4 |
| private extension API `chrome.asideAccount` | `FS:126657` JSON schema: `getProfileContext`, `setProfileAccount`, `completeProfileAccountSelection`, `openProfileRoute`, `getProfiles`, `requestToken`, `onProfileContextChanged`, **`signDaemonAuthChallenge(challenge)`** | the only browser-side primitive that lets an extension sign for the daemon |
| Chromium's own password manager | many `PasswordManager.*` histograms, `chrome://password-manager`, `actor_login_delegate_impl.cc` (Chrome's "actor login" for agents) remain compiled in | Inferred: Aside layers its Vault over Chromium's autofill UI; the extension uses the `privacy` permission to override built-in password/autofill preferences (`H2()/L2()` "Could not apply Vault browser privacy settings", round 1 section 6.1) |

---

## 4. Third-party dependencies (versions where visible)
- libsodium (WASM, sumo; version not visible) via `libsodium-wrappers` in both the daemon and the extension; `otpauth` 9.6.0 (daemon; extension bundles `otpauth` too); `jsQR` (QR scan); zod; tRPC client (`@trpc/client`, `httpBatchLink`); drizzle-orm + `node:sqlite`; Hono (daemon HTTP); QuickJS (WASM) REPL; React/react-dom + TanStack Router (iframe routes); PostHog (`_posthogReleaseId` in each chunk and `analytics.capture` tRPC calls, daemon `capturePwmEvent` events such as `daemon.native-helper.failed`, `password-manager.unlock.local-vault-key-mismatch`); Geist fonts; Apple CryptoKit/LocalAuthentication/Security (native); Apple Credential Exchange (`ASCredentialExport`-style helper app); 1Password local DB format (reverse-implemented).

## 5. Endpoints table

| Host | Path | Purpose | Evidence |
|---|---|---|---|
| `127.0.0.1:21420` | `/trpc/passwordManager.*` (vault, auth, settings, search, auditLog, sync, accounts, import) | extension and browser -> daemon vault API | PP:10462; REA background digest; `FS:96112` |
| `127.0.0.1:21420` | `/auth/daemon/challenge`, `/auth/daemon/session`, `/auth/daemon/verify`, WS `aside-events` | signed-challenge bearer for local clients | `3997-daemon_auth`, PP:10581-10700 |
| `127.0.0.1:21420` | `/password-manager/import/apple-credential-exchange` | helper app callback | DM:567279+ |
| `api.aside.com` | `POST /cloud-agent/sessions/<id>/vault-key` (`{pmk, keysetId?}`) / `DELETE` same | cloud agent receives / loses the vault key | DM:566924; `conversation-BqA0Xc0h.js` |
| `api.aside.com` | `/vault/sync/commit`, `/vault/sync/get-updates`, `/vault/sync/manifest/v2`, `/vault/sync/id-aliases`, `/vault/sync/identities` | E2EE entity sync | `sync_api.mjs` (DM:511221-511312) |
| `api.aside.com` | `/pwm/v1/security` (GET/PUT), `/pwm/v1/security/migration`, `/pwm/v1/security/reset`, `/pwm/v1/keysets/ensure`, `/pwm/v1/keysets/lookup?email=`, `/pwm/v1/orgs`, `/pwm/v1/images`, `/pwm/v1/items/<id>/history`, `/pwm/v1/vaults/<id>/access...`, `/pwm/v1/vaults/<id>/adopt` | key bundle, org/sharing, images, history | DM:509777-510245, 570772 |
| `api.aside.com` | `/auth/onboarding/recovery-material`, `/auth/step-up`, `/auth/step-up/verify` | recovery-key flows | DM:558490, `account_security$1` |
| `api.aside.com` | `/auth/email/start`, `/auth/email/verify-code`, `/auth/token/refresh` | extension standalone/web sign-in | PP:14663-14749 |
| `api.aside.com` | `/credentials/metadata` | site names/logos for URLs | PP:15456, 43826; DM:566615 |

---

## 6. Threat-model notes

### 6.1 Observed facts relevant to security (no interpretation)
1. Master key derivation is Argon2id t=3, m=64 MiB, salt = first 16 bytes of a random 32; `parallelism:4` is stored but not applied (`kdf.mjs:25-26`, `kdf_config:15`).
2. The server stores the password-wrapped root, the recovery-wrapped root, KDF parameters and salt (`PUT /pwm/v1/security`), plus account-password verifier material (`aukVerifierB64`).
3. One password feeds the vault PMK, the Chrome-sync CSK and account recovery (`derivePmkAndCsk`).
4. `url_index` holds plaintext domains and full URLs; item `category`, `favorite`, `reprompt`, `state` and `agent_access_policy` are plaintext columns (DM:508773-508820, 509167).
5. Persisted unlock session = PMK encrypted under the DK (purpose `pwm.session.<id>.<incarnation>`) in Keychain; biometric item = PMK in Keychain (DK-encrypted when possible).
6. `agentExpiresAt` is never given a deadline; UI-lock and the auto-lock timer do not clear the in-memory PMK; only `lock()` or process exit does (DM:511015-511120, 515290-515296).
7. Default `agentAccessPolicy = while-unlocked`; per-item override; `always` allows agent use with a UI-locked vault; `never` disables. The setting is synced across devices.
8. Agent autofill ships plaintext credentials daemon -> Vault background -> content script in the page; login fills submit the form; card fills include CVV; card/identity fills have no URL match check.
9. Page snapshots redact `type=password` values; `locator.inputValue()` and `evaluate` do not (DM:130732 vs 134738).
10. `applePasswords.getPasswords/getOtps` return plaintext to REPL code (DM:396618+); REPL global exists whenever the host is macOS 26+ (no policy check, no incognito check except `saveLogin`).
11. `externalPasswordManagers.autofillUnlockPassword` types the stored provider unlock password into the provider's extension page via CDP, with same-origin, owner and frame-identity re-checks; the secret is DK-encrypted in Keychain.
12. Cloud: `POST /cloud-agent/sessions/<id>/vault-key {pmk}` uploads the PMK; the client effect auto-triggers it when the local vault is unlocked and policy != never; DELETE revokes; the cloud daemon runs with `PLAINTEXT_DK`.
13. `finalConfirm` is prompt text only; no coupling to vault actions.
14. Vault extension accepts external messages only from extension id `fjdhphbdlfjogobdofoaagnlnkoibdge`; `externally_connectable` has no `matches`; daemon requires a signed challenge from `chrome.asideAccount.signDaemonAuthChallenge` (installation signing key).
15. Passkeys: ES256 only, attestation `none`, counter 0, stored as JWK inside the encrypted item; no agent path.
16. Audit log is plaintext JSON lines under `~/.aside/password-manager/accounts/<id>/audit-logs/` (30-day retention); an `autofill_used` entry is written only after the content script reports success (round 1).
17. 1Password importer reads another app's SQLite DB and the user's Secret Key from it (XOR de-obfuscation with a static constant) and needs the 1Password master password.
18. The Secure Enclave protects only the installation DK; `pq_v1` (ML-KEM-768 SE key + ML-DSA-65) exists in the native addon and requires macOS 26 + Secure Enclave; the scheme actually chosen at install is Unknown.
19. The `postMessage` bridges (`BRO_AUTOFILL_ACTIVATE_SUBMIT_CANDIDATE`, `ASIDE_FIDO2_*`, target origin `"*"`) are page-visible; the FIDO2 receiver checks `event.source === window`.

### 6.2 Inferred risks (interpretation; none executed or reproduced)
- **A (High, Derived+Inferred): prompt-injected or misbehaving agent can read filled secrets.** Facts 8-9: after autofill, one `page.locator('input[type=password]').inputValue()` (or `page.evaluate`) returns the password, card number/CVV, identity data. The "agent never sees the password" claim holds only for the `passwordManager` API return values. Fixing needs a CDP-level mask (like snapshots) or removal of raw value accessors on filled fields.
- **B (High, Inferred): Apple Passwords agent API is outside the vault policy.** Fact 10: `getPasswords` hands plaintext to model-visible code; it is not covered by `agentAccessPolicy`, per-item policy, audit log or the "never see" wording; only the 6-digit PIN pairing step (human-in-the-loop for `verifyAuth`) gates it. Whether the PIN is required for every session was not traced beyond the schema (`requestAuth`/`verifyAuth`).
- **C (Medium): the auto-lock timer is not a key-zeroing event for the agent path.** Fact 6; with `always` an agent can keep using the vault indefinitely after the UI shows locked; with `while-unlocked` the UI-lock check is the only barrier (and `hasAgentAccess` still holds the key in RAM, so a daemon memory read gets it).
- **D (Medium): cloud PMK upload is a custody transfer.** Fact 12: a single value unlocks the full vault; server retention/scope/revoke semantics are Unknown; auto-trigger on unlocked state reduces the explicit-consent surface; the cloud runtime's DK is plaintext. The marketing "stays on your device" has a documented exception for cloud tasks.
- **E (Medium): offline attack target on the server.** Fact 2 + 3: an Aside-side breach yields salt, KDF params and `Enc(root, PMK)`; one 64 MiB / t=3 Argon2id guess (effective p=1, 16-byte salt) per candidate password; the same password also guards the sync key and recovery. Strength depends entirely on password quality; no pepper/secret-key (the `secret_key_hash` column is unused).
- **F (Medium): metadata leakage at rest.** Fact 4: anyone with read access to `~/.aside/password-manager/accounts/<id>/vault.encrypted.db` (backups, other local users, malware without Keychain access) learns every site with a saved login, categories, favourites and per-item agent policy, plus the legacy `master_key` verifier (`SHA-256(AUK)`, which allows offline password testing after one Argon2id per guess, equal cost to the server bundle). File mode not checked (Unknown).
- **G (Low-Medium): `finalConfirm` does not protect vault-driven submits.** Fact 13 + autofill submit default: a login or card fill that includes the submit click can complete an irreversible action before the model has to call `request_action_confirmation`; the guard depends on the model following prompt text.
- **H (Low): `autofill-page-script.js` `eval`.** Fact 19: page-triggerable but only against page-owned elements; no privilege gain beyond the page's own origin.
- **I (Low-Medium): static 1Password obfuscation key and secret-key extraction.** Fact 17: not a vulnerability of Aside's own vault, but the importer decrypts a competitor's local vault on the user's behalf using a Secret Key read from disk; ensure consent UX (not traced).
- **J (Unknown/low): Secure Enclave scheme downgrade.** `InstallMeta.key_storage = software` is an accepted value; if p256_v1 can be created with software keys when no Enclave is available, DK protection would be weaker on such devices. Not provable from strings.

---

## 7. Corrections to round 1, open questions

### Corrections to `04-password-manager.md` / `05-native-layer.md`
1. **DK wrap on macOS** is not `wrapDkP256` in Node: darwin calls native `install-init` / `dk-unwrap` (`helper.mjs:12-68`); `wrapDkP256`/`init-keys` is the Windows CNG path (`native_key_helper.mjs`). Round 1 (04 section 1.4) conflated them.
2. **Native post-quantum scope:** both `SecureEnclave.MLKEM768` (decapsulate) and `SecureEnclave.MLDSA65` are present (round 1 listed only MLDSA65); `pq_v1` uses `encapsulated_key`; the explicit gating strings are in NAT:20964/20968.
3. **Standalone vs daemon** resolved: daemon by default; standalone only if `chrome.storage.local.pwm_backend_mode === "standalone"` and nothing sets it.
4. **`url_index`** is plaintext (round 1 Unknown -> Observed).
5. **`seedCloud`** uses the UI session key (`getSessionMasterKey`), checks policy `never`, owner identity, and has a DELETE revoke counterpart; plus an auto-trigger effect. Round 1 mentioned neither.
6. **`agentExpiresAt` is dead** (always null), so the "agent session expiry" concept in round 1 1.2 does not bound agent access; see 3.3.2.
7. **`password_input`** and **`is_capture_allowed`** do not belong to the vault-credential path (see 3.3.3); the first is the external-manager unlock typing helper, the second is the memory/context-awareness gate.
8. **`external_password_managers`** is an agent-unlock feature with its own Keychain store, not a list of import sources; the Apple Passwords agent API (`applePasswords` REPL, macOS 26+) is a plaintext-returning API missing from round 1's agent-access summary.
9. **Unmasked input concern:** confirmed and extended (3.4.5), including `evaluate`, `page.inputValue`, Apple REPL.
10. Recovery key detail: BIP39 words (16-32 byte entropy); legacy recovery uses **ChaCha20-Poly1305-IETF with AAD**, not XChaCha (round 1 said XChaCha throughout).
11. Salt is 32 bytes generated, 16 bytes used (round 1 noted truncation; here the exact numbers).
12. Default policy conflict persists: no code sets `always` by default.

### Open questions / Unknown
- Which installation scheme macOS 26 selects by default (`p256_v1` vs `pq_v1`) and when `key_storage` is `software`: needs Swift disassembly (`inspect-macho-function-starts` etc. not used; macOS-only readers).
- Exact `SecAccessControl` flags for the biometric Keychain item (biometryCurrentSet vs biometryAny vs userPresence).
- File permissions of `vault.encrypted.db`, `settings.json`, audit logs.
- Server behaviour for `/cloud-agent/sessions/<id>/vault-key` (storage, TTL meaning of `expiresAt`, encryption, who can read it) and `/pwm/v1/security`.
- Where exactly the `Ps`/`De` provider that auto-seeds the cloud vault is mounted (every cloud task view?).
- How `aside-account-password-popup`, `aside.automatic_password_gate_suppressed` and `aside.account_password_extension_available` are driven (C++ not decompiled).
- Whether any layer scrubs vault values from REPL/tool outputs and screenshots.
- libsodium version in the WASM.
- Whether `applePasswords.requestAuth/verifyAuth` PIN is required per call or cached by the Apple helper (not visible in Aside code).
