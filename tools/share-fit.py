#!/usr/bin/env python3
"""Make a 1200x630 share picture from a square or portrait photo without cutting it.

The whole photo sits in the middle at full height; the sides are the same photo,
blurred and darkened. Facebook, LinkedIn, X and iMessage crop share pictures to
about 1.91:1, which cuts heads and faces off portrait photos.

  python3 tools/share-fit.py SRC OUT      (needs Pillow; the output is committed)
"""
import sys
from PIL import Image, ImageFilter, ImageEnhance

W, H = 1200, 630

def fit(src, out):
    im = Image.open(src).convert('RGB')
    r = max(W / im.width, H / im.height)
    bg = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    x, y = (bg.width - W) // 2, (bg.height - H) // 2
    bg = bg.crop((x, y, x + W, y + H)).filter(ImageFilter.GaussianBlur(36))
    bg = ImageEnhance.Brightness(bg).enhance(0.55)
    s = H / im.height
    fg = im.resize((round(im.width * s), H), Image.LANCZOS)
    bg.paste(fg, ((W - fg.width) // 2, 0))
    bg.save(out, quality=86, optimize=True, progressive=True)

if __name__ == '__main__':
    fit(sys.argv[1], sys.argv[2])
