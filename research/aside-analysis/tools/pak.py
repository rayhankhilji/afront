"""Chromium .pak (v4/v5) extractor. Usage: python3 -I pak.py IN.pak OUTDIR
Decompresses gzip and Chromium-brotli (0x1e 0x9b header) entries; names files by id + sniffed ext."""
import gzip, os, struct, sys
import brotli

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
b = open(src, "rb").read()
ver = struct.unpack("<I", b[:4])[0]
if ver == 5:
    enc, n, na = struct.unpack("<IHH", b[4:12]); hdr = 12
elif ver == 4:
    n, enc = struct.unpack("<IB", b[4:9]); na = 0; hdr = 9
else:
    raise SystemExit(f"pak version {ver}")
ents = [struct.unpack("<HI", b[hdr + 6 * i: hdr + 6 * i + 6]) for i in range(n + 1)]
def sniff(d):
    s = d[:400].lstrip()
    if s.startswith(b"\x89PNG"): return ".png"
    if s[:4] == b"GIF8": return ".gif"
    if s.startswith(b"<svg") or b"<svg" in s[:200]: return ".svg"
    if s[:1] == b"<": return ".html"
    if s[:1] in b"{[" : return ".json"
    try:
        d[:2000].decode("utf-8")
        return ".js" if any(k in d[:4000] for k in (b"function", b"import ", b"export ", b"const ", b"=>")) else ".txt"
    except UnicodeDecodeError:
        return ".bin"
for i in range(n):
    rid, off = ents[i]; end = ents[i + 1][1]
    d = b[off:end]
    if d[:2] == b"\x1e\x9b":
        d = brotli.decompress(d[8:])
    elif d[:2] == b"\x1f\x8b":
        try: d = gzip.decompress(d)
        except Exception: pass
    open(os.path.join(out, f"{rid}{sniff(d)}"), "wb").write(d)
print(n, "entries")
