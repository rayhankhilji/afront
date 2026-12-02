"""Condense an REA analyze-javascript-application Evidence bundle into the
facts an analyst reads first: requests/endpoints, config sources, child
processes, storage/resources, events/listeners, timers and boundaries, each
with source file and line. Usage: python3 -I rea-digest.py <evidence.json> [out.md]
"""
import collections, json, sys

KEEP = {"request", "response", "config-source", "child-process", "resource", "storage",
        "event", "listener", "timer", "boundary", "worker", "endpoint"}

def loc(n):
    v = (n.get("evidence") or {}).get("location", {}).get("value") or {}
    if v.get("kind") == "source-range":
        return f"{v['source']}:{v['start']['line']}"
    return v.get("path", "?")

def props(n):
    p = n.get("properties") or {}
    return ", ".join(f"{k}={json.dumps(v)[:120]}" for k, v in p.items()
                     if v not in (None, [], {}, "") and k not in ("emitter_key",))

def main(path, out=None):
    rec = json.load(open(path))["records"][0]["normalized_result"]
    sg, g = rec["semantic_graph"], rec["graph"]
    st = rec["statistics"]
    lines = [f"# REA digest: {rec['input_path'].rsplit('/', 1)[-1]}", "",
             f"Evidence `{path.rsplit('/', 1)[-1]}`; parsed {st['parsed_javascript_files']} files, "
             f"{st['visited_ast_nodes']} AST nodes, parse failures {st['parse_failures']}.", ""]
    kinds = collections.Counter(n["kind"] for n in sg["nodes"])
    lines.append("Semantic node counts: " + ", ".join(f"{k} {v}" for k, v in kinds.most_common()))
    lines.append("")
    by = collections.defaultdict(list)
    for n in sg["nodes"]:
        if n["kind"] in KEEP:
            by[n["kind"]].append(n)
    for kind in sorted(by):
        rows = by[kind]
        lines += [f"## {kind} ({len(rows)})", ""]
        seen = set()
        for n in sorted(rows, key=loc):
            row = f"- `{loc(n)}` {n.get('label','')} {props(n)}".rstrip()
            if row not in seen:
                seen.add(row); lines.append(row)
        lines.append("")
    eps = [n for n in g["nodes"] if n.get("kind") == "endpoint"]
    if eps:
        lines += [f"## application-graph endpoints ({len(eps)})", ""]
        for n in eps:
            key = json.loads(n["identity"]["key"])
            conf = (n.get("observations") or [{}])[0].get("evidence", {}).get("confidence")
            lines.append(f"- {' '.join(map(str, key))} (confidence {conf})")
    text = "\n".join(lines) + "\n"
    (open(out, "w").write(text) if out else sys.stdout.write(text))

if __name__ == "__main__":
    main(*sys.argv[1:3])
