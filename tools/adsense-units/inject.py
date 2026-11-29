#!/usr/bin/env python3
"""Place labeled, responsive AdSense units on article pages of the non-legal content brands.

Run from the repo root AFTER any tools/adsense-builders/<brand>/build.py run:
    python3 tools/adsense-units/inject.py            # all brands in BRANDS
    python3 tools/adsense-units/inject.py ddm toss   # some brands
    python3 tools/adsense-units/inject.py --check    # exit 1 if any page would change

Rules (Kyle, Nov 28 2026), enforced again by tests/adsense-units.test.mjs:
  * only ca-pub-5194583669093303 and slot IDs that already run live (SLOTS below). Never invent one.
  * article pages only: never home, hubs, offers, guides, deals, checklists, tools, legal pages.
  * at most 2 units per page, each between two top-level sections of the article body
    (right before an <h2>), never next to an affiliate link or button.
  * every unit is labeled "Advertisement", responsive, and collapses when AdSense has nothing to show.
Never add a brand to BRANDS if it is a legal brand (btl, nil, dihac, lfma, lee, ma) or held (sliq, bhs).
The pass is idempotent: it removes its own earlier blocks before it writes new ones.
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
PUB = 'ca-pub-5194583669093303'
# Both slots already serve live responsive units on tonedntasty.com (data-ad-format=auto).
SLOTS = ('4634894864', '6844099110')
BRANDS = ['ddm', 'h2m', 'px', 'ri', 'tbrew', 'tnd', 'toss', 'wiwc']

START, END = '<!--ma-ad:start-->', '<!--ma-ad:end-->'
CSS_ID = 'ma-ad-css'
CSS = (
    '<style id="ma-ad-css">'
    '.ma-ad{display:block;clear:both;margin:2rem 0;padding:0;text-align:center;border:0;background:none}'
    '.ma-ad-label{display:none;margin:0 0 .4rem;font:600 .68rem/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;'
    'letter-spacing:.14em;text-transform:uppercase;color:#6b6b6b}'
    '.ma-ad:has(ins[data-ad-status="filled"]) .ma-ad-label{display:block}'
    '.ma-ad:has(ins[data-ad-status="unfilled"]){display:none}'
    '.ma-ad ins.adsbygoogle{display:block;margin:0 auto;max-width:100%}'
    '@media print{.ma-ad{display:none!important}}'
    '</style>'
)
VOID = {'br', 'hr', 'img', 'input', 'meta', 'link', 'source', 'area', 'base', 'col', 'embed', 'param', 'track', 'wbr'}
AFFILIATE = re.compile(
    r'rel="[^"]*sponsored|amzn\.to|amazon\.[a-z.]+/[^"]*tag=|anrdoezrs|jdoqocy|tkqlhce|kqzyfj|dpbolvw|awin1\.com|'
    r'impact\.com|shareasale|class="[^"]*\b(offer|cta|affiliate|btn|button)\b', re.I)
TAG = re.compile(r'<(/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*?)(/?)>')


def unit(slot):
    return (f'{START}<div class="ma-ad" role="complementary" aria-label="Advertisement">'
            f'<span class="ma-ad-label">Advertisement</span>'
            f'<ins class="adsbygoogle" style="display:block" data-ad-client="{PUB}" data-ad-slot="{slot}" '
            f'data-ad-format="auto" data-full-width-responsive="true"></ins>'
            f'<script>(adsbygoogle=window.adsbygoogle||[]).push({{}});</script></div>{END}')


def strip(html):
    html = re.sub(re.escape(START) + r'.*?' + re.escape(END), '', html, flags=re.S)
    return re.sub(r'<style id="ma-ad-css">.*?</style>', '', html, flags=re.S)


def container(html):
    """(start, end) of the article body: the .prose div, else the <article> element."""
    m = re.search(r'<div class="[^"]*\bprose\b[^"]*"[^>]*>', html)
    name = 'div'
    if not m:
        m = re.search(r'<article\b[^>]*>', html)
        name = 'article'
    if not m:
        return None
    depth, pos = 0, m.start()
    for t in TAG.finditer(html, m.start()):
        if t.group(2).lower() != name:
            continue
        depth += -1 if t.group(1) else 1
        if depth == 0:
            return m.end(), t.start()
    return None


def top_level_h2(html, a, b):
    out, depth = [], 0
    for t in TAG.finditer(html, a, b):
        n = t.group(2).lower()
        if n in VOID or t.group(4) == '/':
            continue
        if t.group(1):
            depth -= 1
            continue
        if n == 'h2' and depth == 0:
            out.append(t.start())
        if n not in ('script', 'style'):
            depth += 1
        else:  # skip script/style bodies
            depth += 1
    return out


def clear_of_affiliate(html, pos):
    return not AFFILIATE.search(html[max(0, pos - 700):pos]) and not AFFILIATE.search(html[pos:pos + 250])


def process(html):
    html = strip(html)
    c = container(html)
    if not c or 'adsbygoogle.js?client=' + PUB not in html or '</head>' not in html:
        return html, 0
    a, b = c
    h2 = top_level_h2(html, a, b)
    picks = []
    if len(h2) >= 3:
        for i in range(1, len(h2) - 1):
            if clear_of_affiliate(html, h2[i]):
                picks.append(i); break
    if picks and len(h2) >= 5:
        for i in range(len(h2) - 2, picks[0] + 1, -1):
            if clear_of_affiliate(html, h2[i]):
                picks.append(i); break
    if not picks:
        return html, 0
    for n, i in sorted(enumerate(picks), key=lambda x: -h2[x[1]]):
        html = html[:h2[i]] + unit(SLOTS[n]) + html[h2[i]:]
    html = html.replace('</head>', CSS + '</head>', 1)
    return html, len(picks)


def main(argv):
    check = '--check' in argv
    brands = [x for x in argv if not x.startswith('--')] or BRANDS
    changed = total = 0
    for b in brands:
        if b not in BRANDS:
            sys.exit(f'{b}: not an AdSense content brand (legal, held, agency or tool-only sites are never added here)')
        n_pages = n_units = 0
        for p in sorted((ROOT / b / 'articles').glob('*/index.html')):
            old = p.read_text(encoding='utf-8')
            new, n = process(old)
            n_pages += 1; n_units += n
            if new != old:
                changed += 1
                if not check:
                    p.write_text(new, encoding='utf-8')
        print(f'{b}: {n_pages} article pages, {n_units} units')
        total += n_units
    print(f'total units {total}, files {"that would change" if check else "written"}: {changed}')
    if check and changed:
        sys.exit(1)


if __name__ == '__main__':
    main(sys.argv[1:])
