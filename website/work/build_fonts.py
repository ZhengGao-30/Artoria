"""build_fonts.py <folder with the Glow Sans SC sources> : cut the fonts down to what the pages use. Run after every copy change.

fetch_fonts.py downloads the sources (Glow Sans SC 0.93, SIL OFL 1.1) and checks them.
  glow-*.woff2   the characters of the Chinese page, with the Latin letters
  latin-*.woff2  Latin letters only, for the English page. Quotation marks and the ellipsis are full width in this family;
                 here they are swapped for the proportional forms the font keeps under its `pwid` feature.
"""
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

from fontTools.ttLib import TTFont

SRC = os.path.abspath(sys.argv[1])
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
FACE = {'ext-heavy': 'GlowSansSC-Extended-Heavy.otf', 'text': 'GlowSansSC-Normal-Medium.otf', 'text-bold': 'GlowSansSC-Normal-ExtraBold.otf'}

sys.stdout.reconfigure(encoding='utf-8')
html = open('index.html', encoding='utf8').read()
js = open('js/text.js', encoding='utf8').read()
zh = js[js.index('const zh = {'):js.index('const all = ')]
strip = lambda s: re.sub(r'<[^>]+>', '', s)
body = strip(re.sub(r'<script.*?</script>', '', html, flags=re.S))
headings = ''.join(strip(x) for x in re.findall(r'<h[123][^>]*>.*?</h[123]>|<p class="say-big">.*?</p>|<label.*?</label>', html, re.S))
tasks = ''.join(re.findall(r'data-task="([^"]*)"', html))  # an order is printed on the slips in the heading face
roles = ''.join(re.findall(r"\['([^']+)', '", zh))
bold = ''.join(strip(x) for x in re.findall(r'<(?:b|dd|em|button|a|i|q|span|p class="(?:hint|dh|herline)[^>]*)[^>]*>.*?</(?:b|dd|em|button|a|i|span|p)>', html, re.S))
bold += strip(''.join(re.findall(r'<div class="pet">.*?</div>', html, re.S))) + zh
han = lambda s: set(re.findall(r'[\u3000-\u9fff\uff00-\uffef]', s))
ascii_ = set(map(chr, range(32, 127)))
punct = set('，。、：；「」（）？·…—“”✓')
latin = ascii_ | set('‘’“”…–—·')  # no accents: typed ones fall back to a system face
SETS = {
    'glow-ext-heavy': han(headings + tasks + roles) | ascii_ | punct, 'glow-text': han(body + zh) | ascii_ | punct, 'glow-text-bold': han(bold) | ascii_ | punct,
    'latin-ext-heavy': latin, 'latin-text': latin, 'latin-text-bold': latin,
}


def tidy(path, latin_only):
    """Drop dead weight, and point the curly quotes and the ellipsis at their proportional glyphs on the English page."""
    font = TTFont(path)
    cff = font['CFF '].cff
    top = cff[cff.fontNames[0]]
    # A CID font keeps its private data per FDArray entry. The sources carry a second, unused copy at the top: 190 KB of subroutines.
    top.rawDict.pop('Private', None)
    vars(top).pop('Private', None)
    if latin_only:
        gsub, swap = font['GSUB'].table, {}
        for rec in gsub.FeatureList.FeatureRecord:
            if rec.FeatureTag == 'pwid':
                for i in rec.Feature.LookupListIndex:
                    for sub in gsub.LookupList.Lookup[i].SubTable:
                        swap.update(getattr(getattr(sub, 'ExtSubTable', sub), 'mapping', {}))
        for table in font['cmap'].tables:
            for code in map(ord, '‘’“”…'):
                if code in table.cmap:
                    table.cmap[code] = swap.get(table.cmap[code], table.cmap[code])
    font.flavor = 'woff2'
    font.save(path)
    return TTFont(path)


def cut(name):
    kind, face = name.split('-', 1)
    out = f'assets/fonts/{name}.woff2'
    features = 'ccmp,liga,kern,locl,lnum,tnum,mark' + (',pwid' if kind == 'latin' else '')
    subprocess.run([sys.executable, '-m', 'fontTools.subset', os.path.join(SRC, FACE[face]), '--unicodes=' + ','.join(f'{ord(c):X}' for c in sorted(SETS[name])),
                    f'--output-file={out}', '--flavor=woff2', f'--layout-features={features}', '--no-hinting', '--desubroutinize'], check=True, stderr=subprocess.DEVNULL)
    font = tidy(out, kind == 'latin')
    have, widths = font.getBestCmap(), font['hmtx']
    missing = ''.join(sorted(c for c in SETS[name] if ord(c) not in have))
    quotes = {c: widths[have[ord(c)]][0] for c in '‘’“”…' if ord(c) in have}
    return name, len(SETS[name]), 'characters, not in the font:', missing or 'none', 'widths', quotes, os.path.getsize(out) // 1024


with ThreadPoolExecutor(3) as pool:
    for row in pool.map(cut, SETS):
        print(*row, 'KB')
