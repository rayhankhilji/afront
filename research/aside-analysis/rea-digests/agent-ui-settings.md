# REA digest: settings

Evidence `settings.evidence.json`; parsed 23 files, 220812 AST nodes, parse failures 0.

Semantic node counts: expression 39618, call-site 12521, binding 8199, parameter 4043, function 3324, return-site 2672, property-slot 2506, literal 1548, task 198, boundary 34, promise 32, module 23, event 16, listener 16, timer 2

## boundary (34)

- `account-CGKPn0sY.js:1` String boundary_kind="coerce", field="String", method="String"
- `account-CGKPn0sY.js:7` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `appearance-CARwRnAF.js:1` parse boundary_kind="parse", field="parse", method="parse"
- `archived-chats-DjTEkATk.js:1` Number boundary_kind="coerce", field="Number", method="Number"
- `lasso-D3hoP9oX.js:1` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `lasso-D3hoP9oX.js:4` String boundary_kind="coerce", field="String", method="String"
- `model-BJftIbUN.js:1` Number boundary_kind="coerce", field="Number", method="Number"
- `password-D2iIMxAb.js:2` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `password-D2iIMxAb.js:2` parse boundary_kind="parse", field="parse", method="parse"
- `password-D2iIMxAb.js:2` String boundary_kind="coerce", field="String", method="String"
- `payment-use-DaVJ9hYU.js:1` String boundary_kind="coerce", field="String", method="String"
- `personalization-ljU8M7ae.js:1` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `privacy-G3qvFfd0.js:5` Number boundary_kind="coerce", field="Number", method="Number"

## event (16)

- `experimental-DzVHDj0I.js:1` None
- `lasso-DDAPrwXk.js:2` None
- `personalization-ljU8M7ae.js:1` None

## listener (16)

- `experimental-DzVHDj0I.js:1` removeListener method="removeListener"
- `experimental-DzVHDj0I.js:1` addListener method="addListener"
- `lasso-DDAPrwXk.js:2` addListener method="addListener"
- `lasso-DDAPrwXk.js:2` removeListener method="removeListener"
- `personalization-ljU8M7ae.js:1` addListener method="addListener"
- `personalization-ljU8M7ae.js:1` removeListener method="removeListener"

## timer (2)

- `context-awareness-BPXY7Vac.js:1` setInterval delay_milliseconds=1000, method="setInterval"
- `password-D2iIMxAb.js:2` setTimeout delay_milliseconds=50, method="setTimeout"

## application-graph endpoints (111)

- candidate EXT_texture_compression_rgtc (confidence low)
- candidate WEBGL_compressed_texture_pvrtc (confidence low)
- candidate EXT_texture_norm16 (confidence low)
- literal models.setAiGatewayModelIds (confidence exact)
- literal passwordManager.auth.biometricRemove (confidence exact)
- literal passwordManager.auth.recoverPassword (confidence exact)
- candidate WEBGL_lose_context (confidence low)
- literal accounts.auth.syncKeyStatus (confidence exact)
- literal contextAwareness.requestPermissions (confidence exact)
- literal settings.getAll (confidence exact)
- literal passwordManager.auth.verifyRecoveryStepUp (confidence exact)
- literal accounts.auth.me (confidence exact)
- candidate WEBGL_compressed_texture_s3tc_srgb (confidence low)
- literal settings.getAll (confidence exact)
- candidate WEBGL_multi_draw (confidence low)
- literal passwordManager.settings.update (confidence exact)
- literal passwordManager.auth.status (confidence exact)
- literal passwordManager.settings.get (confidence exact)
- candidate EXT_clip_control (confidence low)
- literal passwordManager.auth.startRecoveryStepUp (confidence exact)
- literal sessions.listPreviewItems (confidence exact)
- candidate EXT_texture_compression_bptc (confidence low)
- literal models.removeCustomProviderConfig (confidence exact)
- literal accounts.get (confidence exact)
- literal models.listAvailableImages (confidence exact)
- literal remoteControl.status (confidence exact)
- literal externalPasswordManagers.list (confidence exact)
- literal projects.listSkills (confidence exact)
- literal passwordManager.auth.verifyRecovery (confidence exact)
- literal passwordManager.auth.clearVaultData (confidence exact)
- literal passwordManager.auth.biometricEnroll (confidence exact)
- literal remoteControl.enable (confidence exact)
- literal accounts.get (confidence exact)
- literal developers.runCliSettings (confidence exact)
- literal partial {'start': {'line': 4225, 'column': 85465}, 'end': {'line': 4225, 'column': 85527}} new URL("/health",jl) (confidence exact)
- literal passwordManager.accounts.list (confidence exact)
- literal contextAwareness.historyStatus (confidence exact)
- literal passwordManager.vault.deleteItem (confidence exact)
- literal accounts.auth.me (confidence exact)
- literal accounts.get (confidence exact)
- literal settings.getAll (confidence exact)
- literal models.listCredentials (confidence exact)
- literal passwordManager.auth.resetAccount (confidence exact)
- literal passwordManager.auth.status (confidence exact)
- literal accounts.auth.signOut (confidence exact)
- literal developers.getAsideBrowserSkill (confidence exact)
- literal developers.installCli (confidence exact)
- literal developers.installAsideBrowserSkill (confidence exact)
- literal accounts.summary (confidence exact)
- literal settings.getAll (confidence exact)
- literal settings.getAll (confidence exact)
- literal passwordManager.auth.proveRecoveryAccess (confidence exact)
- literal accounts.auth.deleteAccount (confidence exact)
- literal accounts.deviceCodeDecide (confidence exact)
- literal sessions.createAndPrompt (confidence exact)
- literal passwordManager.vault.getSnapshot (confidence exact)
- candidate WEBGL_compressed_texture_s3tc (confidence low)
- literal models.removeCredential (confidence exact)
- candidate EXT_texture_filter_anisotropic (confidence low)
- candidate WEBGL_compressed_texture_astc (confidence low)
- literal sessions.list (confidence exact)
- literal accounts.get (confidence exact)
- candidate custom-json (confidence low)
- candidate KHR_parallel_shader_compile (confidence low)
- literal externalPasswordManagers.migrationPlan (confidence exact)
- literal contextAwareness.appIcons (confidence exact)
- literal onboarding.analyzeUserApps (confidence exact)
- literal passwordManager.import.applePasswordsImportSupport (confidence exact)
- literal models.setAsideModelIds (confidence exact)
- literal contextAwareness.clear (confidence exact)
- literal passwordManager.auth.biometricStatus (confidence exact)
- literal developers.checkCliInstallation (confidence exact)
- literal passwordManager.accounts.setSyncEnabled (confidence exact)
- literal contextAwareness.listApplications (confidence exact)
- literal models.listOpenRouterModelIds (confidence exact)
- literal passwordManager.sync.trigger (confidence exact)
- literal models.searchAiGatewayModels (confidence exact)
- literal contextAwareness.summaryModelDefault (confidence exact)
- literal accounts.deviceCodePending (confidence exact)
- literal accounts.deviceCodeLookup (confidence exact)
- literal models.listSettingsInventory (confidence exact)
- literal onboarding.detectPasswordManagers (confidence exact)
- candidate EXT_color_buffer_float (confidence low)
- literal models.listAsideModelIds (confidence exact)
- literal remoteControl.disable (confidence exact)
- literal developers.getCliSettings (confidence exact)
- literal externalPasswordManagers.importPreferences (confidence exact)
- literal passwordManager.auth.biometricUnlock (confidence exact)
- candidate webview (confidence low)
- literal models.listAiGatewayModelIds (confidence exact)
- literal passwordManager.auth.unlock (confidence exact)
- literal models.searchAsideModels (confidence exact)
- literal accounts.auth.signOutDevice (confidence exact)
- literal settings.getAll (confidence exact)
- literal developers.checkAgentInstallations (confidence exact)
- literal passwordManager.vault.getSnapshot (confidence exact)
- literal accounts.auth.devices (confidence exact)
- candidate WEBGL_multisampled_render_to_texture (confidence low)
- candidate WEBGL_compressed_texture_etc (confidence low)
- literal models.searchOpenRouterModels (confidence exact)
- literal settings.getAll (confidence exact)
- literal settings.getAll (confidence exact)
- literal accounts.auth.updateProfile (confidence exact)
- literal contextAwareness.historyList (confidence exact)
- literal sessions.delete (confidence exact)
- literal settings.getAll (confidence exact)
- literal sessions.unarchive (confidence exact)
- literal contextAwareness.captureHere (confidence exact)
- literal models.setOpenRouterModelIds (confidence exact)
- literal passwordManager.sync.status (confidence exact)
- literal passwordManager.auth.regenerateRecovery (confidence exact)
