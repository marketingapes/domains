#!/usr/bin/env python3
"""Add the missing on-page basics to every public page (the pages in each sitemap). Additive only:
an existing title, description, canonical or preview tag is never rewritten, except a preview image
that cannot show (missing file, relative address, or SVG), which is pointed at the site's preview card.

  python3 tools/seo-fill.py                 # every site in ai-readable/standard.json
  python3 tools/seo-fill.py --check         # exit 1 if anything would change
  python3 tools/seo-fill.py --site ROOT DOMAIN NAME IMAGE [sitemaps]   # another repo (NIL, TNT)
Tags go right after </title>, so tracking code in the head is left as it is.
"""
import html, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import importlib.util
_s = importlib.util.spec_from_file_location('audit', os.path.join(ROOT, 'tools', 'seo-audit.py'))
A = importlib.util.module_from_spec(_s); _s.loader.exec_module(A)

def esc(s): return html.escape(s, quote=True)

def page_text_description(h):
    body = h.split('</head>', 1)[-1]
    body = re.sub(r'(?is)<(script|style|noscript|svg|nav|header|footer|form|button)[^>]*>.*?</\1>', ' ', body)
    for p in re.findall(r'(?is)<p\b[^>]*>(.*?)</p>', body):
        t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', p))).strip()
        if len(t) >= 60:
            if len(t) > 160:
                t = t[:157].rsplit(' ', 1)[0].rstrip(',;:') + '…'
            return t
    # short pages: the main heading and the first paragraphs, in the page's own words
    h1 = re.search(r'(?is)<h1\b[^>]*>(.*?)</h1>', body)
    parts = ([re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', h1.group(1)))).strip().rstrip('.') + '.'] if h1 else [])
    parts += [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', p))).strip() for p in re.findall(r'(?is)<p\b[^>]*>(.*?)</p>', body)[:2]]
    t = ' '.join(x for x in parts if x)
    if len(t) >= 40:
        return t if len(t) <= 160 else t[:157].rsplit(' ', 1)[0] + '…'
    return None

def image_size(base, image):
    """Width and height of a local JPEG or PNG, read from its header (no extra packages)."""
    path = os.path.join(base, image.lstrip('/')) if image.startswith('/') else None
    try:
        b = open(path, 'rb').read() if path else b''
    except OSError:
        b = b''
    if b[:8] == b'\x89PNG\r\n\x1a\n':
        return int.from_bytes(b[16:20], 'big'), int.from_bytes(b[20:24], 'big')
    if b[:2] == b'\xff\xd8':
        i = 2
        while i + 9 < len(b):
            if b[i] != 0xFF: i += 1; continue
            m = b[i + 1]
            if m in (0xC0, 0xC1, 0xC2):
                return int.from_bytes(b[i + 7:i + 9], 'big'), int.from_bytes(b[i + 5:i + 7], 'big')
            i += 2 + int.from_bytes(b[i + 2:i + 4], 'big')
    return 1200, 630

def fill(h, url, domain, site_name, image, is_home):
    head_end = h.find('</head>')
    if head_end < 0: return h
    head = h[:head_end]
    t = re.search(r'<title[^>]*>(.*?)</title>', head, re.I | re.S)
    if not t: return h
    title = html.unescape(re.sub(r'\s+', ' ', t.group(1))).strip()
    desc = A.meta(head, 'name', 'description')
    add = []
    if not desc:
        desc = page_text_description(h)
        if desc: add.append(f'<meta name="description" content="{esc(desc)}">')
    if A.link(head, 'canonical') is None: add.append(f'<link rel="canonical" href="{esc(url)}">')
    og = lambda k: A.meta(head, 'property', k)
    tw = lambda k: A.meta(head, 'name', k)
    if og('og:title') is None: add.append(f'<meta property="og:title" content="{esc(title)}">')
    if og('og:description') is None and desc: add.append(f'<meta property="og:description" content="{esc(desc)}">')
    if og('og:url') is None: add.append(f'<meta property="og:url" content="{esc(url)}">')
    if og('og:type') is None: add.append('<meta property="og:type" content="website">')
    if og('og:site_name') is None: add.append(f'<meta property="og:site_name" content="{esc(site_name)}">')
    img_abs = f'https://{domain}{image}' if image.startswith('/') else image
    cur = og('og:image')
    iw, ih = image_size(BASE, image)
    new = h
    if cur is None:
        add += [f'<meta property="og:image" content="{esc(img_abs)}">', f'<meta property="og:image:width" content="{iw}">',
                f'<meta property="og:image:height" content="{ih}">', f'<meta property="og:image:alt" content="{esc(site_name)}">']
    elif not A.image_exists(BASE, domain, cur) and img_abs not in head:
        # Keep the page's own image tag (some pages and tests rely on it) and put a working one first,
        # which is the one Facebook, LinkedIn and others use.
        add += [f'<meta property="og:image" content="{esc(img_abs)}">', f'<meta property="og:image:width" content="{iw}">',
                f'<meta property="og:image:height" content="{ih}">']
    if tw('twitter:card') is None: add.append('<meta name="twitter:card" content="summary_large_image">')
    if tw('twitter:title') is None: add.append(f'<meta name="twitter:title" content="{esc(title)}">')
    if tw('twitter:description') is None and desc: add.append(f'<meta name="twitter:description" content="{esc(desc)}">')
    ti = tw('twitter:image')
    if ti is None: add.append(f'<meta name="twitter:image" content="{esc(img_abs)}">')
    elif not A.image_exists(BASE, domain, ti):
        new = re.sub(r'(<meta\b[^>]*\bname\s*=\s*["\']twitter:image["\'][^>]*\bcontent\s*=\s*)(["\']).*?\2', lambda m: m.group(1) + '"' + esc(img_abs) + '"', new, count=1, flags=re.I)
    if is_home and 'application/ld+json' not in h:
        ld = {'@context': 'https://schema.org', '@graph': [
            {'@type': 'Organization', '@id': f'https://{domain}/#org', 'name': site_name, 'url': f'https://{domain}/', 'logo': img_abs},
            {'@type': 'WebSite', '@id': f'https://{domain}/#site', 'name': site_name, 'url': f'https://{domain}/', 'publisher': {'@id': f'https://{domain}/#org'}}
            | ({'description': desc} if desc else {})]}
        add.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace('</', '<\\/') + '</script>')
    if add:
        m = re.search(r'</title>', new, re.I)
        new = new[:m.end()] + '\n' + '\n'.join(add) + new[m.end():]
    return new

SKIP = set()
def run_site(base, domain, site_name, image, sitemaps, check, changed):
    global BASE; BASE = base
    urls = []
    for sm in sitemaps:
        p = os.path.join(base, sm)
        if os.path.exists(p): urls += re.findall(r'<loc>\s*([^<\s]+)', open(p).read())
    for u in dict.fromkeys(urls):
        f = A.page_file(base, domain, u)
        if not f or os.path.relpath(f, ROOT) in SKIP: continue
        h = open(f, encoding='utf-8', errors='ignore').read()
        new = fill(h, u, domain, site_name, image, u.rstrip('/') == f'https://{domain}')
        if new != h:
            changed.append(f)
            if not check: open(f, 'w', encoding='utf-8').write(new)

def main():
    a = sys.argv[1:]; check = '--check' in a; changed = []
    if '--site' in a:
        i = a.index('--site'); base, domain, name, image = a[i + 1:i + 5]
        sms = a[i + 5].split(',') if len(a) > i + 5 and not a[i + 5].startswith('--') else ['sitemap.xml']
        run_site(base, domain, name, image, sms, check, changed)
    else:
        std = json.load(open(os.path.join(ROOT, 'ai-readable', 'standard.json')))
        SKIP.update(std.get('seo_skip', {}).get('files', []))
        cards = json.load(open(os.path.join(ROOT, 'ai-readable', 'share-cards.json')))['sites']
        for d in std['domains']:
            c = cards.get(d['folder'], {})
            if c.get('share_image') == 'keep': continue
            about = os.path.join(ROOT, 'ai-readable', 'about', d['folder'] + '.md')
            name = c.get('name') or re.search(r'^# (.+)$', open(about).read(), re.M).group(1).strip()
            image = c.get('share_image') or '/assets/share/card.jpg'
            sms = ['sitemap.xml'] + (['sitemap-tools.xml'] if d['folder'] == 'ddm' else [])
            run_site(os.path.join(ROOT, d['folder']), d['domain'], name, image, sms, check, changed)
    if check:
        if changed: print('SEO basics missing on:\n  ' + '\n  '.join(os.path.relpath(x, ROOT) for x in changed[:40])); sys.exit(1)
        print('SEO basics: up to date')
    else: print(f'{len(changed)} pages updated')

if __name__ == '__main__': main()
