"""fetch_fonts.py <empty folder> : download the three Glow Sans SC faces the site is cut from, and check them. 136 MB of downloads, 27 MB kept."""
import hashlib
import io
import os
import sys
import urllib.request
import zipfile

BASE = 'https://github.com/welai/glow-sans/releases/download/v0.93/GlowSansSC-{}-v0.93.zip'
FACES = {
    'GlowSansSC-Extended-Heavy.otf': ('Extended', '7ac74f3fcef9909e513cce97f94b2b357dcc9ce6c5795aa53b63c8bcb1a5f296'),
    'GlowSansSC-Normal-ExtraBold.otf': ('Normal', '9275b784cee7d885bdb5d9b1bf54b275de8caf79169b989b9f42aa84f20800fa'),
    'GlowSansSC-Normal-Medium.otf': ('Normal', '56481618894253fb71427a097706f9a440806b4957a7381946dc6464b98aa192'),
}

to = sys.argv[1]
os.makedirs(to, exist_ok=True)
for width in sorted({w for w, _ in FACES.values()}):
    print('downloading', BASE.format(width), flush=True)
    with urllib.request.urlopen(BASE.format(width), timeout=60) as r:
        archive = zipfile.ZipFile(io.BytesIO(r.read()))
    for face, (w, sha) in FACES.items():
        if w != width:
            continue
        data = archive.read(next(n for n in archive.namelist() if os.path.basename(n) == face))
        if hashlib.sha256(data).hexdigest() != sha:
            sys.exit(f'{face} is not the expected file. Nothing was written for it.')
        with open(os.path.join(to, face), 'wb') as f:
            f.write(data)
        print(face, len(data) // 1024, 'KB, checked')
