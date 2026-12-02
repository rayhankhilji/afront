# REA digest: computer-use-native

Evidence `computer-use-native.evidence.json`; parsed 12 files, 12409 AST nodes, parse failures 0.

Semantic node counts: expression 6353, call-site 954, property-slot 445, literal 376, binding 359, function 216, parameter 212, return-site 183, task 63, promise 33, boundary 20, timer 12, module 12, config-source 6, event 5, listener 5

## boundary (20)

- `2779-esm-native_helper_manager.mjs:28` parse boundary_kind="parse", field="parse", method="parse"
- `2779-esm-native_helper_manager.mjs:28` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `2779-esm-native_helper_manager.mjs:498` String boundary_kind="coerce", field="String", method="String"
- `2779-esm-native_helper_manager.mjs:523` String boundary_kind="coerce", field="String", method="String"
- `2779-esm-native_helper_manager.mjs:533` String boundary_kind="coerce", field="String", method="String"
- `2779-esm-native_helper_manager.mjs:560` String boundary_kind="coerce", field="String", method="String"
- `2779-esm-native_helper_manager.mjs:664` String boundary_kind="coerce", field="String", method="String"
- `2781-esm-native_client.mjs:7` parse boundary_kind="parse", field="parse", method="parse"
- `3707-esm-analyze_user_apps.mjs:103` Number boundary_kind="coerce", field="Number", method="Number"
- `3707-esm-analyze_user_apps.mjs:149` Number boundary_kind="coerce", field="Number", method="Number"
- `3708-esm-detect_ai_subscription.mjs:126` parse boundary_kind="parse", field="parse", method="parse"
- `3708-esm-detect_ai_subscription.mjs:127` parse boundary_kind="parse", field="parse", method="parse"
- `3708-esm-detect_ai_subscription.mjs:33` String boundary_kind="coerce", field="String", method="String"
- `3708-esm-detect_ai_subscription.mjs:62` parse boundary_kind="parse", field="parse", method="parse"
- `3709-esm-get_browser_import_state.mjs:18` parse boundary_kind="parse", field="parse", method="parse"
- `3709-esm-get_browser_import_state.mjs:7` parse boundary_kind="parse", field="parse", method="parse"
- `3710-esm-detect_browsers.mjs:189` Number boundary_kind="coerce", field="Number", method="Number"
- `3710-esm-detect_browsers.mjs:232` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `3710-esm-detect_browsers.mjs:253` Number boundary_kind="coerce", field="Number", method="Number"

## config-source (6)

- `3710-esm-detect_browsers.mjs:44` LOCALAPPDATA key="LOCALAPPDATA", source_kind="environment"
- `3710-esm-detect_browsers.mjs:44` LOCALAPPDATA key="LOCALAPPDATA", source_kind="default"
- `3710-esm-detect_browsers.mjs:45` ProgramFiles key="ProgramFiles", source_kind="environment"
- `3710-esm-detect_browsers.mjs:45` ProgramFiles key="ProgramFiles", source_kind="default", value="C:\\Program Files"
- `3710-esm-detect_browsers.mjs:46` ProgramFiles(x86) key="ProgramFiles(x86)", source_kind="default", value="C:\\Program Files (x86)"
- `3710-esm-detect_browsers.mjs:46` ProgramFiles(x86) key="ProgramFiles(x86)", source_kind="environment"

## event (5)

- `2779-esm-native_helper_manager.mjs` close event_name="close"
- `2779-esm-native_helper_manager.mjs` error event_name="error"
- `2779-esm-native_helper_manager.mjs` data event_name="data"

## listener (5)

- `2779-esm-native_helper_manager.mjs:356` once:close event_name="close", method="once"
- `2779-esm-native_helper_manager.mjs:539` on:error event_name="error", method="on"
- `2779-esm-native_helper_manager.mjs:559` on:data event_name="data", method="on"
- `2779-esm-native_helper_manager.mjs:563` once:error event_name="error", method="once"
- `2779-esm-native_helper_manager.mjs:570` once:close event_name="close", method="once"

## timer (12)

- `2328-esm-appshot_text.mjs:28` setTimeout method="setTimeout"
- `2779-esm-native_helper_manager.mjs:352` setTimeout delay_milliseconds=2000, method="setTimeout"
- `2779-esm-native_helper_manager.mjs:353` setTimeout delay_milliseconds=1000, method="setTimeout"
- `2779-esm-native_helper_manager.mjs:382` setTimeout delay_milliseconds=1000, method="setTimeout"
- `2779-esm-native_helper_manager.mjs:410` setTimeout method="setTimeout"
- `2779-esm-native_helper_manager.mjs:482` setTimeout method="setTimeout"
- `2779-esm-native_helper_manager.mjs:510` setTimeout method="setTimeout"
- `2779-esm-native_helper_manager.mjs:545` setInterval delay_milliseconds=10000, method="setInterval"
- `2779-esm-native_helper_manager.mjs:672` setTimeout method="setTimeout"
- `2779-esm-native_helper_manager.mjs:868` setTimeout delay_milliseconds=1000, method="setTimeout"
- `2779-esm-native_helper_manager.mjs:877` setTimeout method="setTimeout"
- `3708-esm-detect_ai_subscription.mjs:23` setTimeout method="setTimeout"

## application-graph endpoints (3)

- candidate appshots (confidence low)
- candidate contextAwareness (confidence low)
- candidate computerUse (confidence low)
