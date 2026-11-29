#!/usr/bin/env python3
"""Labeled AdSense units on crazygolfgame.com article pages (Kyle, Nov 28 2026).

Uses TNT's live slot 4634894864 (same ID as CGG_HOME_AD_SLOT / CGG_AD_SLOT).
Max 2 per page, between top-level <h2> sections, never next to an affiliate link.
Idempotent. Run from the repo root: python3 tools/adsense-units/inject_cgg.py
"""
import re, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import inject as inj

ROOT = inj.ROOT
PUB = inj.PUB
SLOT = '4634894864'
START, END = '<!--cgg-ad:start-->', '<!--cgg-ad:end-->'
SCRIPT = '<script src="/assets/cgg-ads.js" defer></script>'


def unit(slot):
    return (f'{START}<aside class="cgg-ad" aria-label="Advertisement">'
            f'<p class="cgg-ad__label">Advertisement</p><div class="cgg-ad__slot">'
            f'<ins class="adsbygoogle" style="display:block" data-ad-client="{PUB}" '
            f'data-ad-slot="{slot}" data-ad-format="auto" data-full-width-responsive="true"></ins>'
            f'<script>(adsbygoogle=window.adsbygoogle||[]).push({{}});</script>'
            f'</div></aside>{END}')


def process(html):
    html = re.sub(re.escape(START) + r'.*?' + re.escape(END), '', html, flags=re.S)
    html = html.replace(SCRIPT + '\n', '').replace(SCRIPT, '')
    c = inj.container(html)
    if not c or 'adsbygoogle.js?client=' + PUB not in html:
        return html, 0
    a, b = c
    h2 = inj.top_level_h2(html, a, b)
    clear = [i for i, pos in enumerate(h2) if inj.clear_of_affiliate(html, pos)]
    picks = []
    mid = [i for i in clear if 0 < i < len(h2) - 1]
    if len(mid) >= 2:
        picks = [mid[0], mid[-1]]
    elif len(mid) == 1 and (0 in clear or (len(h2) - 1) in clear):
        picks = [mid[0], 0 if 0 in clear else len(h2) - 1]
    elif len(clear) >= 2:
        picks = [clear[0], clear[-1]]
    elif clear:
        picks = [clear[0]]
    if not picks:
        return html, 0
    for i in sorted(set(picks), reverse=True):
        html = html[:h2[i]] + unit(SLOT) + html[h2[i]:]
    if SCRIPT not in html:
        html = html.replace('</head>', SCRIPT + '\n</head>', 1)
    return html, len(set(picks))


def main():
    changed = units = 0
    for p in sorted((ROOT / 'cgg' / 'articles').glob('*/index.html')):
        old = p.read_text(encoding='utf-8')
        new, n = process(old)
        units += n
        if new != old:
            p.write_text(new, encoding='utf-8'); changed += 1
    print(f'cgg articles: {units} units, files written: {changed}')


if __name__ == '__main__':
    main()
