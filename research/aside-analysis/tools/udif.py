"""Minimal UDIF (.dmg) decoder: writes each blkx partition as a raw image.
Usage: python3 -I udif.py IN.dmg OUTDIR"""
import bz2, lzma, os, plistlib, struct, sys, zlib

src, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)
f = open(src, "rb")
f.seek(-512, 2)
koly = f.read(512)
assert koly[:4] == b"koly", "no koly trailer"
data_fork_off = struct.unpack(">Q", koly[0x18:0x20])[0]
xml_off, xml_len = struct.unpack(">QQ", koly[0xD8:0xE8])
f.seek(xml_off)
pl = plistlib.loads(f.read(xml_len))
for i, blk in enumerate(pl["resource-fork"]["blkx"]):
    name = blk.get("Name", str(i))
    d = blk["Data"]
    assert d[:4] == b"mish"
    n = struct.unpack(">I", d[200:204])[0]
    safe = "".join(c if c.isalnum() else "_" for c in name)[:60]
    path = os.path.join(outdir, f"{i}_{safe}.img")
    with open(path, "wb") as out:
        for c in range(n):
            e = d[204 + 40 * c: 244 + 40 * c]
            typ, _, sec, cnt, coff, clen = struct.unpack(">IIQQQQ", e)
            if typ in (0xFFFFFFFF, 0x7FFFFFFE):
                continue
            out.seek(sec * 512)
            if typ in (0, 2):
                out.truncate(max(out.tell(), (sec + cnt) * 512))
                continue
            f.seek(data_fork_off + coff)
            raw = f.read(clen)
            if typ == 1:
                buf = raw
            elif typ == 0x80000005:
                buf = zlib.decompress(raw)
            elif typ == 0x80000006:
                buf = bz2.decompress(raw)
            elif typ == 0x80000008:
                buf = lzma.LZMADecompressor().decompress(raw)
            else:
                raise SystemExit(f"unsupported chunk type {typ:#x} in {name}")
            out.write(buf)
    print(path, os.path.getsize(path))
