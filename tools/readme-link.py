#!/usr/bin/env python3
"""Put one plain, visible link to the site's readme in the footer of every public page.

The link says what it is ("About this site (for AI and search)") and points to the readme that
tools/ai-readable.py writes from the site's own pages. It is ordinary page text: nothing hidden,
nothing that asks an AI or a search engine to say or rank anything. Pages with no <footer> are
left as they are and listed.

  python3 tools/readme-link.py            # every site in ai-readable/standard.json
  python3 tools/readme-link.py --check    # exit 1 if a page would change
  python3 tools/readme-link.py --site ROOT DOMAIN [sitemaps] [--href /README.md]
Builders that regenerate pages are followed by this, like seo-lengths.py; DDM's builder adds the
same line itself.
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import importlib.util
_s = importlib.util.spec_from_file_location('audit', os.path.join(ROOT, 'tools', 'seo-audit.py'))
A = importlib.util.module_from_spec(_s); _s.loader.exec_module(A)
LABEL = 'About this site (for AI and search)'

def line(href):
    return (f'<p class="site-readme" style="font-size:12px;margin:10px 0 0;opacity:.8">'
            f'<a href="{href}">{LABEL}</a></p>')

def add(h, href):
    if 'class="site-readme"' in h: return h
    i = h.lower().rfind('</footer>')
    if i < 0: return None
    return h[:i] + line(href) + h[i:]

def run_site(base, domain, sitemaps, href, mode, changed, nofooter, skip=()):
    urls = []
    for sm in sitemaps:
        p = os.path.join(base, sm)
        if os.path.exists(p): urls += re.findall(r'<loc>\s*([^<\s]+)', open(p).read())
    for u in dict.fromkeys(urls):
        f = A.page_file(base, domain, u)
        if not f or os.path.relpath(f, ROOT) in skip: continue
        h = open(f, encoding='utf-8').read()
        new = add(h, href)
        if new is None: nofooter.append(u); continue
        if new != h:
            changed.append(f)
            if mode == 'write': open(f, 'w', encoding='utf-8').write(new)

def main():
    a = sys.argv[1:]; mode = 'check' if '--check' in a else 'write'
    href = a[a.index('--href') + 1] if '--href' in a else '/readme.md'
    changed, nofooter = [], []
    if '--site' in a:
        i = a.index('--site'); base, domain = a[i + 1:i + 3]
        sms = a[i + 3].split(',') if len(a) > i + 3 and not a[i + 3].startswith('--') else ['sitemap.xml']
        run_site(base, domain, sms, href, mode, changed, nofooter)
    else:
        std = json.load(open(os.path.join(ROOT, 'ai-readable', 'standard.json')))
        skip = set(std.get('seo_skip', {}).get('files', []))
        for d in std['domains']:
            if d['folder'] == 'ddm': continue   # its builder writes the line
            sms = ['sitemap.xml']
            run_site(os.path.join(ROOT, d['folder']), d['domain'], sms, href, mode, changed, nofooter, skip)
    if mode == 'check':
        if changed: print('Readme link missing on:\n  ' + '\n  '.join(changed[:40])); sys.exit(1)
        print('Readme link: up to date')
    else:
        print(f'{len(changed)} pages updated; no footer on {len(nofooter)}:')
        for u in nofooter: print('  ' + u)

if __name__ == '__main__': main()
