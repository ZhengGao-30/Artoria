"""build_screens.py <folder> : turn the raw captures of the app into the pictures the page uses.

The folder holds, for each language xx in zh and en:
  crew-xx.png   the main window, 1320x880 at 2x        -> assets/screen/desk-xx.webp and, cropped to the duty desk, desk-xx-m.webp
  shop-xx.png   the team workshop, same window         -> assets/screen/team-xx.webp
  shopm-xx.png  the workshop in a narrow window        -> assets/screen/team-xx-m.webp
README.md in this folder says how the captures were made. Look at every picture at full size before publishing it.
"""
import os
import sys

from PIL import Image, ImageDraw

src = sys.argv[1]
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.makedirs('assets/screen', exist_ok=True)


def save(im, name, size, radius):
    im = im.convert('RGB').resize(size, Image.LANCZOS)
    mask = Image.new('L', (size[0] * 2, size[1] * 2), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] * 2 - 1, size[1] * 2 - 1), radius * 2, fill=255)
    im.putalpha(mask.resize(size, Image.LANCZOS))
    path = f'assets/screen/{name}.webp'
    im.save(path, quality=84, method=4)
    print(path, size, os.path.getsize(path) // 1024, 'KB')


for lang in ('zh', 'en'):
    crew = Image.open(f'{src}/crew-{lang}.png')
    save(crew, f'desk-{lang}', (1980, 1320), 14)
    save(crew.crop((1845, 186, 2621, 1688)), f'desk-{lang}-m', (776, 1502), 30)
    save(Image.open(f'{src}/shop-{lang}.png'), f'team-{lang}', (1980, 1320), 14)
    save(Image.open(f'{src}/shopm-{lang}.png').crop((2, 2, 1114, 2154)), f'team-{lang}-m', (776, 1502), 30)
