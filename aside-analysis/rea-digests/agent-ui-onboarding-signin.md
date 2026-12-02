# REA digest: onboarding-signin

Evidence `onboarding-signin.evidence.json`; parsed 29 files, 33473 AST nodes, parse failures 0.

Semantic node counts: expression 14343, call-site 2186, binding 1423, property-slot 907, literal 879, function 492, parameter 454, return-site 393, task 90, module 29, promise 21, boundary 14, timer 4, response 3, request 3

## boundary (14)

- `email-auth-form-D1I9I3FO.js:1` parse boundary_kind="parse", field="parse", method="parse"
- `google-sign-in-dtDOysz4.js:1` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `google-sign-in-dtDOysz4.js:1` parse boundary_kind="parse", field="parse", method="parse"
- `google-sign-in-dtDOysz4.js:1` JSON.parse boundary_kind="parse", field="JSON.parse", method="JSON.parse"
- `google-sign-in-dtDOysz4.js:1` String boundary_kind="coerce", field="String", method="String"
- `recovery-CeB_GayE.js:1` String boundary_kind="coerce", field="String", method="String"
- `recovery-key-BRA-kjnL.js:2049` String boundary_kind="coerce", field="String", method="String"
- `recovery-key-BRA-kjnL.js:2050` String boundary_kind="coerce", field="String", method="String"
- `use-email-code-verification-BfTGo1iW.js:1` String boundary_kind="coerce", field="String", method="String"
- `use-email-code-verification-BfTGo1iW.js:1` parse boundary_kind="parse", field="parse", method="parse"

## request (3)

- `google-sign-in-dtDOysz4.js:1` fetch method="fetch", operation_kind="request"
- `use-email-code-verification-BfTGo1iW.js:1` fetch method="fetch", operation_kind="request"

## response (3)

- `google-sign-in-dtDOysz4.js:1` json method="json", operation_kind="response-consumer"
- `use-email-code-verification-BfTGo1iW.js:1` json method="json", operation_kind="response-consumer"

## timer (4)

- `import-progress-DFAq0agJ.js:13` setInterval delay_milliseconds=6000, method="setInterval"
- `splash-oGsPO6vm.js:1` setInterval delay_milliseconds=1000, method="setInterval"
- `splash-oGsPO6vm.js:1` setTimeout method="setTimeout"

## application-graph endpoints (20)

- literal accounts.get (confidence exact)
- literal externalPasswordManagers.list (confidence exact)
- literal accounts.get (confidence exact)
- literal accounts.auth.startEmailAuth (confidence exact)
- literal partial {'start': {'line': 1, 'column': 15788}, 'end': {'line': 1, 'column': 15796}} s (confidence exact)
- literal partial {'start': {'line': 1, 'column': 1752}, 'end': {'line': 1, 'column': 1760}} t (confidence exact)
- literal accounts.get (confidence exact)
- literal referrals.getCode (confidence exact)
- literal onboarding.detectPasswordManagers (confidence exact)
- literal accounts.auth.startGoogleOAuth (confidence exact)
- literal accounts.auth.recoverSyncKey (confidence exact)
- literal accounts.auth.startEmailAuth (confidence exact)
- literal accounts.auth.completeOnboarding (confidence exact)
- literal accounts.auth.resetSyncKey (confidence exact)
- literal accounts.auth.verifyEmailCode (confidence exact)
- literal accounts.auth.startSyncKeyReset (confidence exact)
- literal analytics.capture (confidence exact)
- literal accounts.auth.cancelGoogleOAuth (confidence exact)
- literal referrals.getGuestPasses (confidence exact)
- literal partial {'start': {'line': 1, 'column': 22306}, 'end': {'line': 1, 'column': 22493}} r (confidence exact)
