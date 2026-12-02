# REA digest: lasso

Evidence `lasso.evidence.json`; parsed 8 files, 86815 AST nodes, parse failures 0.

Semantic node counts: expression 12204, call-site 5981, binding 3521, parameter 2645, function 2267, return-site 1932, property-slot 460, literal 284, module 8, boundary 7, task 6, listener 4, event 4, promise 1

## boundary (7)

- `capture-result-DV_QHOhX.js:1` String boundary_kind="coerce", field="String", method="String"
- `lasso-D3hoP9oX.js:1` safeParse boundary_kind="parse", field="safeParse", method="safeParse"
- `lasso-D3hoP9oX.js:4` String boundary_kind="coerce", field="String", method="String"
- `lasso-shortcuts-B8t5McNi.js:4` parse boundary_kind="parse", field="parse", method="parse"

## event (4)

- `lasso-DDAPrwXk.js:2` None

## listener (4)

- `lasso-DDAPrwXk.js:2` addListener method="addListener"
- `lasso-DDAPrwXk.js:2` removeListener method="removeListener"

## application-graph endpoints (6)

- literal partial {'start': {'line': 1205, 'column': 37}, 'end': {'line': 1205, 'column': 162}} value-sha256:0b08d32801059f05656c0e0d8526b5745b0dc12f709a7ae11e73685e4bcc971d (confidence exact)
- literal partial {'start': {'line': 10553, 'column': 16}, 'end': {'line': 10553, 'column': 61}} b (confidence exact)
- literal partial {'start': {'line': 10578, 'column': 16}, 'end': {'line': 10586, 'column': 8}} new URL("/auth/daemon/session", v) (confidence exact)
- literal partial {'start': {'line': 10663, 'column': 13}, 'end': {'line': 10663, 'column': 59}} Wy(v) (confidence exact)
- literal settings.getAll (confidence exact)
- literal partial {'start': {'line': 10644, 'column': 69}, 'end': {'line': 10644, 'column': 112}} w (confidence exact)
