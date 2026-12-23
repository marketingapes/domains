#!/usr/bin/env python3
"""Make each site's link preview card (1200x630 JPEG) from ai-readable/share-cards.json.
  python3 tools/share-cards.py          # write <folder>/assets/share/card.jpg for every site that has a name
Needs Pillow. Run by hand when a site's name or line changes; the cards are committed, not built on deploy."""
import json, os
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = json.load(open(os.path.join(ROOT, 'ai-readable', 'share-cards.json')))
DOMAINS = {d['folder']: d['domain'] for d in json.load(open(os.path.join(ROOT, 'ai-readable', 'standard.json')))['domains']}
FONT = {'bold': '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf', 'semi': '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf',
        'mono': '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'}
W, H = 1200, 630

def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def wrap(draw, text, font, width):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def fit(draw, text, width, max_size, min_size, max_lines, kind='bold'):
    for size in range(max_size, min_size - 1, -4):
        f = ImageFont.truetype(FONT[kind], size)
        lines = wrap(draw, text, f, width)
        if len(lines) <= max_lines: return f, lines
    return f, lines[:max_lines]

def mascot(color, height):
    m = Image.open(os.path.join(ROOT, CFG['mascot'])).convert('RGBA')
    m = m.resize((int(m.width * height / m.height), height), Image.LANCZOS)
    r, g, b, a = m.split()
    lum = Image.merge('RGB', (r, g, b)).convert('L')
    # dark outline becomes the accent colour; the white face stays as cut-out (background shows through)
    alpha = Image.eval(Image.merge('RGB', (r, g, b)).convert('L'), lambda v: 255 if v < 128 else 0)
    alpha = Image.composite(alpha, Image.new('L', m.size, 0), a)
    out = Image.new('RGBA', m.size, color + (255,)); out.putalpha(alpha)
    return out

def card(folder, c):
    bg, accent = rgb(c['bg']), rgb(c['accent'])
    im = Image.new('RGB', (W, H), bg)
    d = ImageDraw.Draw(im)
    # soft vertical shade for depth
    for y in range(H):
        k = y / H * 0.35
        d.line([(0, y), (W, y)], fill=tuple(int(v * (1 - k)) for v in bg))
    light = sum(bg) / 3 > 140
    ink = (20, 20, 20) if light else (244, 247, 245)
    soft = (90, 90, 90) if light else (170, 180, 175)
    x0 = 80
    if c.get('mascot'):
        m = mascot(accent, 420); im.paste(m, (70, (H - m.height) // 2), m); x0 = 70 + m.width + 50
    width = W - x0 - 70
    f, lines = fit(d, c['name'].upper() if len(c['name']) <= 26 else c['name'], width, 96, 56, 2)
    f2, l2 = fit(d, c['line'], width, 42, 28, 3, 'semi') if c.get('line') else (None, [])
    block = 34 + len(lines) * int(f.size * 1.08) + (22 + len(l2) * int(f2.size * 1.25) if l2 else 0)
    y = max(60, (H - 120 - block) // 2)
    d.rectangle([x0, y, x0 + 90, y + 10], fill=accent); y += 34
    for ln in lines: d.text((x0, y), ln, font=f, fill=ink); y += int(f.size * 1.08)
    if l2:
        y += 22
        for ln in l2: d.text((x0, y), ln, font=f2, fill=soft); y += int(f2.size * 1.25)
    fm = ImageFont.truetype(FONT['mono'], 30)
    d.text((x0, H - 90), DOMAINS[folder], font=fm, fill=accent)
    out = os.path.join(ROOT, folder, 'assets', 'share', 'card.jpg')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, 'JPEG', quality=88, optimize=True, progressive=True)
    return out

if __name__ == '__main__':
    for folder, c in CFG['sites'].items():
        if c.get('name'): print(card(folder, c))
