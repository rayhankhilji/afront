# REA digest: vault-passwords

Evidence `vault-passwords.evidence.json`; parsed 38 files, 59611 AST nodes, parse failures 0.

Semantic node counts: expression 40534, call-site 5595, property-slot 3614, binding 2919, literal 1496, parameter 1247, function 764, return-site 706, task 230, boundary 56, promise 43, module 38, config-source 7, event 6, listener 5, request 4, timer 3, response 2

## boundary (56)

- `1132-esm-libsodium_wrappers.mjs:2503` Number boundary_kind="coerce", field="Number", method="Number"
- `1132-esm-libsodium_wrappers.mjs:2504` Number boundary_kind="coerce", field="Number", method="Number"
- `1360-esm-records.mjs:14` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `1360-esm-records.mjs:14` parse boundary_kind="parse", field="parse", method="parse"
- `1361-esm-native_key_helper.mjs:18` parse boundary_kind="parse", field="parse", method="parse"
- `1361-esm-native_key_helper.mjs:18` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `1361-esm-native_key_helper.mjs:25` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `1361-esm-native_key_helper.mjs:25` parse boundary_kind="parse", field="parse", method="parse"
- `1366-esm-daemon_auth_1.mjs:136` parse boundary_kind="parse", field="parse", method="parse"
- `1366-esm-daemon_auth_1.mjs:139` parse boundary_kind="parse", field="parse", method="parse"
- `1366-esm-daemon_auth_1.mjs:237` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `1366-esm-daemon_auth_1.mjs:28` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `1366-esm-daemon_auth_1.mjs:32` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `1369-esm-identity_autofill_values.mjs:16` String boundary_kind="coerce", field="String", method="String"
- `1369-esm-identity_autofill_values.mjs:25` Number boundary_kind="coerce", field="Number", method="Number"
- `1369-esm-identity_autofill_values.mjs:27` Number boundary_kind="coerce", field="Number", method="Number"
- `1369-esm-identity_autofill_values.mjs:32` Number boundary_kind="coerce", field="Number", method="Number"
- `1369-esm-identity_autofill_values.mjs:33` Number boundary_kind="coerce", field="Number", method="Number"
- `1369-esm-identity_autofill_values.mjs:35` Number boundary_kind="coerce", field="Number", method="Number"
- `1369-esm-identity_autofill_values.mjs:36` Number boundary_kind="coerce", field="Number", method="Number"
- `1369-esm-identity_autofill_values.mjs:37` Number boundary_kind="coerce", field="Number", method="Number"
- `2229-esm-apple_passwords_1.mjs:4` Number boundary_kind="coerce", field="Number", method="Number"
- `2262-esm-credentials_storage.mjs:145` String boundary_kind="coerce", field="String", method="String"
- `2262-esm-credentials_storage.mjs:216` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `2262-esm-credentials_storage.mjs:269` String boundary_kind="coerce", field="String", method="String"
- `2761-esm-helper_runtime.mjs:173` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `2761-esm-helper_runtime.mjs:173` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `2761-esm-helper_runtime.mjs:176` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `2761-esm-helper_runtime.mjs:22` String boundary_kind="coerce", field="String", method="String"
- `2761-esm-helper_runtime.mjs:28` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `2761-esm-helper_runtime.mjs:80` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3692-esm-secrets.mjs:13` parse boundary_kind="parse", field="parse", method="parse"
- `3692-esm-secrets.mjs:214` parse boundary_kind="parse", field="parse", method="parse"
- `3692-esm-secrets.mjs:214` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3692-esm-secrets.mjs:216` parse boundary_kind="parse", field="parse", method="parse"
- `3692-esm-secrets.mjs:216` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3692-esm-secrets.mjs:5` parse boundary_kind="parse", field="parse", method="parse"
- `3692-esm-secrets.mjs:51` parse boundary_kind="parse", field="parse", method="parse"
- `3692-esm-secrets.mjs:51` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3692-esm-secrets.mjs:6` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3692-esm-secrets.mjs:6` parse boundary_kind="parse", field="parse", method="parse"
- `3696-esm-chromium_extension.mjs:10` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3697-esm-external_password_managers.mjs:3` parse boundary_kind="parse", field="parse", method="parse"
- `3699-esm-helper_client.mjs:47` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3699-esm-helper_client.mjs:59` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3997-esm-daemon_auth.mjs:3` String boundary_kind="coerce", field="String", method="String"

## config-source (7)

- `1366-esm-daemon_auth_1.mjs:201` ASIDE_DEV_AUTH_ORIGINS key="ASIDE_DEV_AUTH_ORIGINS", source_kind="environment"
- `3712-esm-detect_password_managers.mjs:39` LOCALAPPDATA key="LOCALAPPDATA", source_kind="default"
- `3712-esm-detect_password_managers.mjs:39` LOCALAPPDATA key="LOCALAPPDATA", source_kind="environment"
- `3712-esm-detect_password_managers.mjs:40` ProgramFiles key="ProgramFiles", source_kind="default", value="C:\\Program Files"
- `3712-esm-detect_password_managers.mjs:40` ProgramFiles key="ProgramFiles", source_kind="environment"
- `3712-esm-detect_password_managers.mjs:41` ProgramFiles(x86) key="ProgramFiles(x86)", source_kind="default", value="C:\\Program Files (x86)"
- `3712-esm-detect_password_managers.mjs:41` ProgramFiles(x86) key="ProgramFiles(x86)", source_kind="environment"

## event (6)

- `2262-esm-credentials_storage.mjs` event event_name="models:credentials-changed"
- `2761-esm-helper_runtime.mjs` error event_name="error"
- `2761-esm-helper_runtime.mjs` exit event_name="exit"
- `2761-esm-helper_runtime.mjs` line event_name="line"
- `2761-esm-helper_runtime.mjs` close event_name="close"

## listener (5)

- `2761-esm-helper_runtime.mjs:163` once:close event_name="close", method="once"
- `2761-esm-helper_runtime.mjs:168` once:error event_name="error", method="once"
- `2761-esm-helper_runtime.mjs:169` once:error event_name="error", method="once"
- `2761-esm-helper_runtime.mjs:170` once:exit event_name="exit", method="once"
- `2761-esm-helper_runtime.mjs:171` on:line event_name="line", method="on"

## request (4)

- `3997-esm-daemon_auth.mjs:177` fetch method="fetch", operation_kind="request"
- `3997-esm-daemon_auth.mjs:195` WebSocket method="WebSocket", operation_kind="request"
- `3997-esm-daemon_auth.mjs:66` fetch method="fetch", operation_kind="request"
- `3997-esm-daemon_auth.mjs:99` fetch method="fetch", operation_kind="request"

## response (2)

- `3997-esm-daemon_auth.mjs:117` json method="json", operation_kind="response-consumer"
- `3997-esm-daemon_auth.mjs:79` json method="json", operation_kind="response-consumer"

## timer (3)

- `1131-esm-libsodium_sumo.mjs:1023` setTimeout delay_milliseconds=1, method="setTimeout"
- `1131-esm-libsodium_sumo.mjs:1024` setTimeout delay_milliseconds=1, method="setTimeout"
- `2761-esm-helper_runtime.mjs:167` setTimeout delay_milliseconds=5000, method="setTimeout"

## application-graph endpoints (10)

- literal partial {'start': {'line': 99, 'column': 25}, 'end': {'line': 104, 'column': 16}} new URL(`/auth/daemon/session`, dn) (confidence exact)
- candidate externalPasswordManagers (confidence low)
- literal partial {'start': {'line': 195, 'column': 19}, 'end': {'line': 195, 'column': 79}} toWebSocketUrl(dn) (confidence exact)
- candidate /auth/daemon/challenge (confidence low)
- candidate /auth/daemon/verify (confidence low)
- literal partial {'start': {'line': 177, 'column': 27}, 'end': {'line': 177, 'column': 73}} ii (confidence exact)
- candidate /auth/daemon/session (confidence low)
- candidate authorization (confidence low)
- candidate x-api-key (confidence low)
- literal partial {'start': {'line': 66, 'column': 25}, 'end': {'line': 66, 'column': 97}} Xn (confidence exact)
