# REA digest: billing

Evidence `billing.evidence.json`; parsed 5 files, 9994 AST nodes, parse failures 0.

Semantic node counts: expression 4615, call-site 725, binding 444, property-slot 310, literal 284, parameter 204, function 153, return-site 141, task 16, boundary 14, promise 8, module 5, timer 1

## boundary (14)

- `add-on-credits-dialog-CLVOyQDn.js:1` String boundary_kind="coerce", field="String", method="String"
- `add-on-credits-dialog-CLVOyQDn.js:1` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `add-on-credits-dialog-CLVOyQDn.js:1` Number boundary_kind="coerce", field="Number", method="Number"
- `billing-CscPITcA.js:1` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `billing-CscPITcA.js:2` String boundary_kind="coerce", field="String", method="String"

## timer (1)

- `add-on-credits-dialog-CLVOyQDn.js:1` setTimeout delay_milliseconds=1000, method="setTimeout"

## application-graph endpoints (11)

- literal billing.getSubscription (confidence exact)
- literal billing.setAutoReload (confidence exact)
- literal billing.getSubscription (confidence exact)
- literal billing.createPortal (confidence exact)
- literal models.getSubscriptionUsage (confidence exact)
- literal accounts.get (confidence exact)
- literal billing.createCheckout (confidence exact)
- literal billing.getUsage (confidence exact)
- literal billing.createAddOnCheckout (confidence exact)
- literal billing.createPortal (confidence exact)
- literal billing.getSummary (confidence exact)
