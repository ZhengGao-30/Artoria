"""share.py : the pictures shown when somebody shares a link, one per language. The first screen without the parts one could only press."""
import io
import os

from PIL import Image

import page

HIDE = '.bar nav,.bar nav+a,.lang,.act{display:none!important}'
with page.browser() as b:
    for lang, name in (('zh', 'share.jpg'), ('en', 'share-en.jpg')):
        pg = page.open_page(b, lang, '1200x630', dpr=2)
        pg.add_style_tag(content=HIDE)
        page.jump(pg, 'top')
        path = os.path.join(page.ROOT, 'assets', name)
        im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((1200, 630), Image.LANCZOS)
        im.save(path, quality=88, optimize=True)
        print(name, os.path.getsize(path) // 1024, 'KB', pg.problems)
        pg.context.close()
