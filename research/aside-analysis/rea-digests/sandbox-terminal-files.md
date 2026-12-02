# REA digest: sandbox-terminal-files

Evidence `sandbox-terminal-files.evidence.json`; parsed 37 files, 40458 AST nodes, parse failures 0.

Semantic node counts: expression 23377, call-site 3033, property-slot 1791, binding 1429, literal 1044, parameter 883, function 767, return-site 710, task 219, promise 108, boundary 43, module 37, event 17, listener 16, timer 10, config-source 6

## boundary (43)

- `0047-esm-node_pty.mjs:20` String boundary_kind="coerce", field="String", method="String"
- `0047-esm-node_pty.mjs:44` String boundary_kind="coerce", field="String", method="String"
- `0057-esm-has_permission.mjs:87` String boundary_kind="coerce", field="String", method="String"
- `0059-esm-windows_1.mjs:31` parse boundary_kind="parse", field="parse", method="parse"
- `0068-esm-service_6.mjs:105` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `0068-esm-service_6.mjs:113` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `0068-esm-service_6.mjs:140` parse boundary_kind="parse", field="parse", method="parse"
- `0068-esm-service_6.mjs:148` parse boundary_kind="parse", field="parse", method="parse"
- `0068-esm-service_6.mjs:155` Number boundary_kind="coerce", field="Number", method="Number"
- `0068-esm-service_6.mjs:156` Number boundary_kind="coerce", field="Number", method="Number"
- `0068-esm-service_6.mjs:157` Number boundary_kind="coerce", field="Number", method="Number"
- `0068-esm-service_6.mjs:378` String boundary_kind="coerce", field="String", method="String"
- `0068-esm-service_6.mjs:423` parse boundary_kind="parse", field="parse", method="parse"
- `0068-esm-service_6.mjs:468` parse boundary_kind="parse", field="parse", method="parse"
- `0068-esm-service_6.mjs:75` Number boundary_kind="coerce", field="Number", method="Number"
- `0068-esm-service_6.mjs:76` Number boundary_kind="coerce", field="Number", method="Number"
- `0068-esm-service_6.mjs:89` parse boundary_kind="parse", field="parse", method="parse"
- `0068-esm-service_6.mjs:96` parse boundary_kind="parse", field="parse", method="parse"
- `1254-esm-action_confirmation.mjs:41` parse boundary_kind="parse", field="parse", method="parse"
- `2249-esm-service_5.mjs:316` String boundary_kind="coerce", field="String", method="String"
- `2249-esm-service_5.mjs:333` String boundary_kind="coerce", field="String", method="String"
- `2249-esm-service_5.mjs:376` parse boundary_kind="parse", field="parse", method="parse"
- `2358-esm-edit_file.mjs:124` Number boundary_kind="coerce", field="Number", method="Number"
- `2397-esm-terminal_core.mjs:4` Number boundary_kind="coerce", field="Number", method="Number"
- `2401-esm-powershell.mjs:133` String boundary_kind="coerce", field="String", method="String"
- `2401-esm-powershell.mjs:232` String boundary_kind="coerce", field="String", method="String"
- `2401-esm-powershell.mjs:283` String boundary_kind="coerce", field="String", method="String"
- `2785-esm-service_4.mjs:1068` parse boundary_kind="parse", field="parse", method="parse"
- `2785-esm-service_4.mjs:443` parse boundary_kind="parse", field="parse", method="parse"
- `2785-esm-service_4.mjs:539` String boundary_kind="coerce", field="String", method="String"
- `2785-esm-service_4.mjs:626` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `2785-esm-service_4.mjs:758` String boundary_kind="coerce", field="String", method="String"
- `2785-esm-service_4.mjs:766` String boundary_kind="coerce", field="String", method="String"
- `2785-esm-service_4.mjs:922` parse boundary_kind="parse", field="parse", method="parse"
- `2785-esm-service_4.mjs:970` parse boundary_kind="parse", field="parse", method="parse"
- `3545-esm-service_3.mjs:19` String boundary_kind="coerce", field="String", method="String"
- `3545-esm-service_3.mjs:96` String boundary_kind="coerce", field="String", method="String"
- `3682-esm-service_2.mjs:3` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `3682-esm-service_2.mjs:48` String boundary_kind="coerce", field="String", method="String"
- `3682-esm-service_2.mjs:59` parse boundary_kind="parse", field="parse", method="parse"
- `3682-esm-service_2.mjs:81` String boundary_kind="coerce", field="String", method="String"
- `3990-esm-service.mjs:122` String boundary_kind="coerce", field="String", method="String"
- `3990-esm-service.mjs:130` parse boundary_kind="parse", field="parse", method="parse"

## config-source (6)

- `0058-esm-seatbelt.mjs:76` ASIDE_SANDBOX_EXEC key="ASIDE_SANDBOX_EXEC", source_kind="default", value="/usr/bin/sandbox-exec"
- `0058-esm-seatbelt.mjs:76` ASIDE_SANDBOX_EXEC key="ASIDE_SANDBOX_EXEC", source_kind="environment"
- `0059-esm-windows_1.mjs:3` ASIDE_WINDOWS_SANDBOX_HELPER key="ASIDE_WINDOWS_SANDBOX_HELPER", source_kind="environment"
- `2290-cjs-windows.mjs:6` PATHEXT key="PATHEXT", source_kind="environment"
- `2785-esm-service_4.mjs:1091` PATH key="PATH", source_kind="default"
- `2785-esm-service_4.mjs:1091` PATH key="PATH", source_kind="environment"

## event (17)

- `0068-esm-service_6.mjs` end event_name="end"
- `0068-esm-service_6.mjs` entry event_name="entry"
- `0068-esm-service_6.mjs` drain event_name="drain"
- `0068-esm-service_6.mjs` error event_name="error"
- `2224-esm-backend.mjs:125` None
- `2224-esm-backend.mjs:208` None
- `2226-esm-policy_1.mjs:132` None
- `2249-esm-service_5.mjs` event event_name="routine:changed"
- `2394-esm-read_range.mjs` data event_name="data"
- `2394-esm-read_range.mjs` error event_name="error"
- `2394-esm-read_range.mjs` end event_name="end"
- `2398-esm-spawn_exec.mjs` data event_name="data"
- `2400-esm-bash.mjs` exit event_name="exit"
- `2401-esm-powershell.mjs` close event_name="close"
- `2401-esm-powershell.mjs` error event_name="error"
- `2785-esm-service_4.mjs` event event_name="computer-use:cursor"

## listener (16)

- `0068-esm-service_6.mjs:200` once:drain event_name="drain", method="once"
- `0068-esm-service_6.mjs:284` on:error event_name="error", method="on"
- `0068-esm-service_6.mjs:285` on:end event_name="end", method="on"
- `0068-esm-service_6.mjs:290` on:entry event_name="entry", method="on"
- `2224-esm-backend.mjs:125` on method="on"
- `2224-esm-backend.mjs:208` on method="on"
- `2394-esm-read_range.mjs:27` on:data event_name="data", method="on"
- `2394-esm-read_range.mjs:51` on:end event_name="end", method="on"
- `2394-esm-read_range.mjs:64` once:error event_name="error", method="once"
- `2398-esm-spawn_exec.mjs:21` on:data event_name="data", method="on"
- `2398-esm-spawn_exec.mjs:22` on:data event_name="data", method="on"
- `2398-esm-spawn_exec.mjs:25` off:data event_name="data", method="off"
- `2400-esm-bash.mjs:228` on:exit event_name="exit", method="on"
- `2401-esm-powershell.mjs:134` once:error event_name="error", method="once"
- `2401-esm-powershell.mjs:135` once:close event_name="close", method="once"

## timer (10)

- `0068-esm-service_6.mjs:174` setTimeout method="setTimeout"
- `0068-esm-service_6.mjs:195` setTimeout method="setTimeout"
- `2339-esm-exec_session.mjs:121` setTimeout delay_milliseconds=2000, method="setTimeout"
- `2339-esm-exec_session.mjs:186` setInterval delay_milliseconds=60000, method="setInterval"
- `2397-esm-terminal_core.mjs:24` setTimeout method="setTimeout"
- `2397-esm-terminal_core.mjs:79` setTimeout method="setTimeout"
- `2400-esm-bash.mjs:80` setTimeout method="setTimeout"
- `2785-esm-service_4.mjs:1258` setInterval delay_milliseconds=240000, method="setInterval"
- `3545-esm-service_3.mjs:34` setTimeout method="setTimeout"
- `3990-esm-service.mjs:152` setTimeout method="setTimeout"

## application-graph endpoints (10)

- candidate readdir (confidence low)
- candidate timezone (confidence low)
- candidate permission (confidence low)
- candidate computerUse (confidence low)
- candidate agentTaskNotifications (confidence low)
- candidate computerUseApps (confidence low)
- candidate routineDeviceId (confidence low)
- candidate permission (confidence low)
- candidate permission (confidence low)
- candidate permission (confidence low)
