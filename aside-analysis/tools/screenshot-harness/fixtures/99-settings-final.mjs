// Re-asserts two settings-group keys that 30-memvault.mjs overrides with empty data.
import base from "./20-settings.mjs";
export default {
  "models.listSettingsInventory": base["models.listSettingsInventory"],
  "onboarding.analyzeUserApps": base["onboarding.analyzeUserApps"],
};
