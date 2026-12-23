"""stills.py <wide|tablet|phone> [stops] : the pictures shown where the 3D table does not run, taken from the table itself.
Run it again after a change of camera, light or art. The pictures of the app chapter hold text, so each language has its own."""
import base64
import io
import os
import sys
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

import page

size, dpr, suffix = {'wide': ('1600x1000', 1, ''), 'tablet': ('768x1024', 1.5, '-t'), 'phone': ('390x844', 2, '-m')}[sys.argv[1]]
stops = sys.argv[2].split(',') if len(sys.argv) > 2 else page.STOPS[:-1]
FILE = {'top': 'hero'}


def save(item):
    name, png = item
    path = os.path.join(page.ROOT, 'assets', 'still', name + '.webp')
    Image.open(io.BytesIO(png)).convert('RGBA').save(path, quality=74, alpha_quality=100, method=4)
    return f'{name} {os.path.getsize(path) // 1024} KB'


with page.browser() as b:
    shots = []
    for lang in ('zh', 'en'):
        mine = [s for s in stops if s in ('app', 'team') or lang == 'zh']
        if not mine:
            continue
        pg = page.open_page(b, lang, size, dpr=dpr)
        for stop in mine:
            page.jump(pg, stop)  # long enough for the lamps under the bases to come up
            url = pg.evaluate("()=>{__t.draw();return document.getElementById('stage').toDataURL('image/png')}")
            shots.append((FILE.get(stop, stop) + (f'-{lang}' if stop in ('app', 'team') else '') + suffix, base64.b64decode(url.split(',')[1])))
        print('problems', pg.problems)
        pg.context.close()
    with ThreadPoolExecutor(6) as pool:
        print(*pool.map(save, shots), sep='\n')
