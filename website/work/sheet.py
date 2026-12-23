"""sheet.py <out name> <columns> <width of one> <pictures...> : put pictures of a check on one sheet."""
import os
import sys

from PIL import Image

name, cols, width, *files = sys.argv[1:]
cols, width = int(cols), int(width)
out = os.environ.get('OUT', 'work/out')
ims = [Image.open(os.path.join(out, f + '.jpg')).convert('RGB') for f in files]
ims = [i.resize((width, round(i.height * width / i.width)), Image.LANCZOS) for i in ims]
h = max(i.height for i in ims)
sheet = Image.new('RGB', (cols * (width + 6) - 6, ((len(ims) + cols - 1) // cols) * (h + 6) - 6), '#888')
for n, i in enumerate(ims):
    sheet.paste(i, ((n % cols) * (width + 6), (n // cols) * (h + 6)))
sheet.save(os.path.join(out, name + '.jpg'), quality=88)
