#!/usr/bin/env python3
"""Check every public page (the pages in each site's sitemap) for the on-page basics.

  python3 tools/seo-audit.py                     # every domain in ai-readable/standard.json, summary table
  python3 tools/seo-audit.py --json out.json     # full per-page results
  python3 tools/seo-audit.py --site ROOT DOMAIN  # any other site folder (NIL, TNT)
No network calls. A page passes when it has: lang, viewport, one title (10-65 chars, unique in the site),
a meta description (50-170 chars), a canonical that matches its address, og:title/description/url/type/image,
an og:image file that exists, twitter:card, exactly one h1, alt on every image, and (homepage) JSON-LD.
"""
import html, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHECKS = ['lang', 'viewport', 'title', 'title_len', 'title_unique', 'description', 'description_len', 'canonical',
          'og_title', 'og_description', 'og_url', 'og_type', 'og_image', 'og_image_file', 'twitter_card', 'one_h1',
          'img_alt', 'jsonld']

def meta(h, attr, name):
    for m in re.finditer(r'<meta\b[^>]*>', h, re.I):
        t = m.group(0)
        if re.search(r'\b%s\s*=\s*["\']%s["\']' % (attr, re.escape(name)), t, re.I):
            c = re.search(r'\bcontent\s*=\s*(["\'])(.*?)\1', t, re.I | re.S)
            return html.unescape(c.group(2)).strip() if c else ''
    return None

def link(h, rel):
    for m in re.finditer(r'<link\b[^>]*>', h, re.I):
        t = m.group(0)
        if re.search(r'\brel\s*=\s*["\']%s["\']' % rel, t, re.I):
            c = re.search(r'\bhref\s*=\s*(["\'])(.*?)\1', t, re.I)
            return c.group(2).strip() if c else ''
    return None

def page_file(base, domain, url):
    rel = re.sub(r'^https?://(www\.)?%s/' % re.escape(domain), '', url)
    p = os.path.join(base, rel, 'index.html') if rel == '' or rel.endswith('/') else os.path.join(base, rel)
    return p if os.path.exists(p) else None

def image_exists(base, domain, src):
    if not src: return False
    m = re.match(r'^https?://(www\.)?([^/]+)(/.*)?$', src)
    if m:
        if m.group(2) != domain: return bool(re.search(r'\.(jpe?g|png|webp|gif)(\?|$)', src, re.I))  # another host: format only
        path = m.group(3) or '/'
    elif src.startswith('/'): path = src
    else: return False  # relative og:image does not work in previews
    path = path.split('?')[0]
    if not re.search(r'\.(jpe?g|png|webp|gif)$', path, re.I): return False  # SVG and others do not show in link previews
    f = os.path.join(base, path.lstrip('/'))
    return os.path.exists(f) or os.path.exists(f + '.b64')

def audit_site(base, domain, sitemap_names=('sitemap.xml',)):
    urls = []
    for sm in sitemap_names:
        p = os.path.join(base, sm)
        if os.path.exists(p): urls += re.findall(r'<loc>\s*([^<\s]+)', open(p).read())
    rows, titles = [], {}
    for u in dict.fromkeys(urls):
        f = page_file(base, domain, u)
        if not f: continue
        h = open(f, encoding='utf-8', errors='ignore').read()
        head = h.split('</head>')[0]
        t = re.search(r'<title[^>]*>(.*?)</title>', head, re.I | re.S)
        title = html.unescape(re.sub(r'\s+', ' ', t.group(1))).strip() if t else ''
        desc = meta(head, 'name', 'description')
        canon = link(head, 'canonical')
        ogimg = meta(head, 'property', 'og:image')
        body = h.split('</head>', 1)[-1]
        imgs = re.findall(r'<img\b[^>]*>', body, re.I)
        r = {'url': u, 'file': os.path.relpath(f, base), 'title': title,
             'lang': bool(re.search(r'<html\b[^>]*\blang=', h, re.I)),
             'viewport': meta(head, 'name', 'viewport') is not None,
             'title_ok': bool(title), 'title_len': 10 <= len(title) <= 65,
             'description': bool(desc), 'description_len': bool(desc) and 50 <= len(desc) <= 170,
             'canonical': bool(canon) and canon.rstrip('/') == u.rstrip('/'),
             'og_title': bool(meta(head, 'property', 'og:title')),
             'og_description': bool(meta(head, 'property', 'og:description')),
             'og_url': bool(meta(head, 'property', 'og:url')),
             'og_type': bool(meta(head, 'property', 'og:type')),
             'og_image': bool(ogimg), 'og_image_file': image_exists(base, domain, ogimg),
             'twitter_card': bool(meta(head, 'name', 'twitter:card')),
             'one_h1': len(re.findall(r'<h1\b', body, re.I)) == 1,
             'img_alt': all(re.search(r'\balt\s*=', i, re.I) for i in imgs),
             'jsonld': 'application/ld+json' in h,
             'imgs_missing_alt': sum(1 for i in imgs if not re.search(r'\balt\s*=', i, re.I))}
        r['title'] = title
        titles.setdefault(title, []).append(r)
        rows.append(r)
    for t, rs in titles.items():
        for r in rs: r['title_unique'] = bool(t) and len(rs) == 1
    for r in rows:
        r['jsonld'] = r['jsonld'] if r['url'].rstrip('/') == f'https://{domain}' else True  # required on the homepage only
        r['fails'] = [c for c in CHECKS if not r.get('title_ok' if c == 'title' else c)]
    return rows

def main():
    a = sys.argv[1:]
    sites = []
    if '--site' in a:
        i = a.index('--site'); sites.append((a[i + 1], a[i + 2], tuple(a[i + 3].split(',')) if len(a) > i + 3 and not a[i + 3].startswith('--') else ('sitemap.xml',)))
    else:
        cfg = json.load(open(os.path.join(ROOT, 'ai-readable', 'standard.json')))
        sites = [(os.path.join(ROOT, d['folder']), d['domain'], ('sitemap.xml',) + (('sitemap-tools.xml',) if d['folder'] == 'ddm' else ())) for d in cfg['domains']]
    out, total = {}, {'pages': 0, 'pass': 0}
    print(f"{'domain':30} pages pass  " + ' '.join(c[:6] for c in CHECKS))
    for base, domain, sms in sites:
        rows = audit_site(base, domain, sms); out[domain] = rows
        fails = {c: sum(1 for r in rows if c in r['fails']) for c in CHECKS}
        ok = sum(1 for r in rows if not r['fails'])
        total['pages'] += len(rows); total['pass'] += ok
        print(f"{domain:30} {len(rows):5} {ok:4}  " + ' '.join(f'{fails[c]:6}' for c in CHECKS))
    print(f"TOTAL pages={total['pages']} fully passing={total['pass']}")
    if '--json' in a: json.dump(out, open(a[a.index('--json') + 1], 'w'), indent=1)

if __name__ == '__main__': main()
