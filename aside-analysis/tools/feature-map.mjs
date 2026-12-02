// Group split daemon modules into per-feature REA source selections.
// Usage: node feature-map.mjs <split-dir> <out-dir>
// Writes <out-dir>/<feature>.json (array of module files for --source-paths-json)
// and <out-dir>/features.json (feature -> files, bytes). Selection is by the
// module names Rolldown preserved from Aside's source file names.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const [splitDir, outDir] = process.argv.slice(2);
const index = JSON.parse(readFileSync(join(splitDir, "index.json"), "utf8"));
const base = (n) => n.replace(/\$\d+$/, "");
const FEATURES = {
  "browser-control": /^(cdp|session_manager|profile_window|protocol|extension_bridge(_server)?|aside_secure_auth|console_state_key|aside_world_bundle|console_capture|frame_manager|notification_grants|tracking_params|download|keyboard|wait|actions|frame|locator|file_chooser|mouse|snapshot|video|page|diff|truncate|session_tab_queries|annotate_screenshot|tab_controller|browser|browser_v3|bot_detection|captcha_solver|photon|harden_surface|tab_bootstrap|mv3_api|extension_ids|ws|pick_directory|lasso_shortcuts|chrome|image_resize|image_worker|_aside_image_worker)$/,
  "llm-providers-oauth": /(_models|^model_catalog|^models_generated|^providers?$|^provider_(env|retry|request_policy|session_id)|^custom_provider|^oauth|^pkce$|^callback_server$|^device_code|^token_refresh|^refresh_backoff|^session_state$|^api_client$|^api_error$|^trusted_url|^claude|^anthropic(_messages(_lazy)?)?$|^openai(_.*)?$|^github_copilot|^kimi_code|^xai|^openrouter|^radius|^vercel_|^web_oauth|^bun_oauth|^model_(routing|recency|fast_mode|operations|provider_state)$|^remote_model_catalog|^codex_routing|^commandcode|^pi_messages|^env_api_keys|^usage_window|^prompt_cache|^ai_gateway_models|^credential_(store|chain)|^models(_json|_store|_error)?$|^google_(shared|generative_ai.*|vertex.*)$|^amazon_bedrock|^bedrock|^azure|^mistral|^cerebras|^groq|^deepseek|^fireworks|^together|^typesafe|^zai|^xiaomi|^qwen|^minimax|^moonshotai|^nvidia|^huggingface|^baseten|^meta$|^ant_ling|^cloudflare|^opencode|^thinking_levels|^constrained_sampling|^sanitize_unicode|^transform_messages|^openrouter_cost|^github_copilot_headers|^faux$)/,
  "agent-loop": /^(agent_loop|agent|stream_fn|prompts|prompt|prompt_footer|skills|tool_descriptions|tool_search|tool_states|tool_result_truncation|compaction|compaction_threshold|context_edit|condense_transcript|transcript|preparation|summary|suspension|suspension_prompt|permission|subagent|subagent_model|message_agent|run_lifecycle|draft_artifact_text|format_response|outputs|status_text|work_log|projection|steering|turns|session_turns|agent_stream_protocol|agent_session_stream|message_helpers|message_utils|messages|patch_tool_calls|untrusted_tool_output|output|estimate|cache_stats|generate_session_title|create_session|session_limits|overflow|retry|agent_files|agent_types|agent_canonical_fields|commands|get_time|search_results|frontmatter|layout|with_abort|simple_options|turn_state|run_guard|memory_tool_guard|citation_source|work|ai)$/,
  "memory-context": /^(local_memory_manager|memory_manager|chunker|memory|memories|recall|memory_recall|dream|dreaming|extract|eligibility|extraction|taxonomy(_migrate)?|model_id|model_download|catalog|engine_process|verify_packaged|history|history_extract|page_history|pages|observe_user_browsing|start_context_capture|start_context_awareness|run_comprehension|record_capture|frame_store|summarize_window|summary_types|summary_queries|windows|digest_history|project_capture|encrypt_evidence|ledger|capture_redaction|is_capture_allowed|identity|model|rich_text|tree_diff|marked_esm)$/,
  "vault-passwords": /^(secrets|password_input|unlock|chromium_extension|external_password_managers|apple_passwords|kdf|kdf_config|libsodium_sumo|libsodium_wrappers|recovery|sealed_box|encryption|acl|keyset|secure_storage|records|native_key_helper|helper|helper_client|helper_runtime|crypto|dk_manager|installation|daemon_auth|identity_autofill_values|get_profile_owner_account_id|detect_password_managers|credential_domain|credentials_storage)$/,
  "sandbox-terminal-files": /^(has_permission|seatbelt|windows|backend|spawn|node_pty|terminal|terminal_core|terminal_exec|terminal_text|bash|powershell|exec_session|spawn_exec|shell_path|action_confirmation|resolve_session_permission|policy|edit_file|write_file|read_file|read_range|file_change_tracker|file_path|run_guard|access|service)$/,
  "channels-routines-remote": /^(discord|slack|telegram|imessage|kakaotalk|pairing|pairing_prompt|pairing_action|command_picker|command_picker_action|cli_browser_binding|input|attachments|reactions|suspension_action|transcribe_audio|transcribe_voice|handler|rrule|routine_format|routine_v2|routine_prompts|channel|remote_types|device|session_notifications|completion_sound|contacts|send_message|queries|platform|mentions|manager|runtime|window_binding|notify)$/,
  "computer-use-native": /^(cua|native_helper_manager|native_client|app_instructions|read_canvas_content|appshot_text|analyze_user_apps|detect_ai_subscription|get_browser_import_state|detect_browsers|external_provider|harden_surface)$/,
  "sync-accounts-billing-telemetry": /^(sync|entities|history_sync|merge|outbox|worker|account_lifecycle|accounts|subscription|add_on_credits|aside_usage|aside_image_generation|usage|posthog|telemetry|sentry_integration|current_user|is_sync_enabled|remix_host|extensions_cloud|client|collections|envelope|exclusions|metadata|cookies|auth_params|registry|loop|bootstrap|request_dedupe|http_security|conninfo|http|state|settings)$/,
  "connectors-mcp": /^(gmail|google_accounts|google_docs|google_docs_injected_bundle|google_people|google_sheets|google_throttle|linkedin|notion|x|youtube|image_search|imagegen|mcp|connection|jsonrpc|stdio|streamable_http|oauth_provider|discovery|flow|transport|lines|content|operations|record|discussion|block|user|collection|monitor|space|store|apps)$/,
  "data-layer": /^(db|state_db|migrate|migration_utils|schema|codecs|session|driver|node_sqlite|domain|messages_jsonl|project_v6_migration|message_store|tag_icon|json_store|types)$/,
};
const out = {};
const assigned = new Set();
for (const [feature, re] of Object.entries(FEATURES)) {
  const files = index.filter((e) => (e.kind === "esm" || e.kind === "cjs") && re.test(base(e.name)));
  files.forEach((e) => assigned.add(e.file));
  out[feature] = { files: files.map((e) => e.file), bytes: files.reduce((a, e) => a + e.bytes, 0) };
}
mkdirSync(outDir, { recursive: true });
for (const [f, v] of Object.entries(out)) writeFileSync(join(outDir, `${f}.json`), JSON.stringify(v.files));
writeFileSync(join(outDir, "features.json"), JSON.stringify(out, null, 1));
for (const [f, v] of Object.entries(out)) console.log(f.padEnd(34), String(v.files.length).padStart(4), (v.bytes / 1024).toFixed(0).padStart(6), "KB");
console.log("unassigned modules:", index.filter((e) => !assigned.has(e.file) && e.kind !== "imports" && e.kind !== "entry").length);
