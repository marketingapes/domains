#!/usr/bin/env python3
"""Bring each public page's <title> and meta description to the lengths search results show.

Titles over 65 characters and descriptions outside 50-170 are rewritten only from words the
page already uses: the site name is dropped, then the part after a colon; a long description is
cut at a sentence end; a short one gains the page's own next sentence. Page text is not touched.
og/twitter titles and descriptions follow when they repeated the old text. Pages that need a
human choice are listed in ai-readable/seo-overrides.json, which wins over the rules.

  python3 tools/seo-lengths.py             # every site in ai-readable/standard.json
  python3 tools/seo-lengths.py --dry       # print what would change
  python3 tools/seo-lengths.py --check     # exit 1 if anything would change
  python3 tools/seo-lengths.py --site ROOT DOMAIN [sitemaps]   # another repo (NIL, TNT)
Builders that regenerate pages (tools/adsense-builders) are followed by this, like the ad-unit
injector; DDM's builder applies the same rules itself.
"""
import html, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import importlib.util
_s = importlib.util.spec_from_file_location('audit', os.path.join(ROOT, 'tools', 'seo-audit.py'))
A = importlib.util.module_from_spec(_s); _s.loader.exec_module(A)
TMAX, DMIN, DMAX = 65, 50, 170
SEPS = (' | ', ' — ', ' · ', ' – ')

def clean(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()

def short_title(t):
    if len(t) <= TMAX: return t
    head, brand = t, ''
    for sep in SEPS:
        if sep in t:
            i = t.rfind(sep); head, brand = t[:i].strip(), t[i:]
            break
    tries = [head] if head != t else []
    for cut in (': ', ' (', ' — ', '? '):
        if cut in head:
            main = head.split(cut)[0].strip() + ('?' if cut == '? ' else '')
            tries += [main + brand, main]
    for x in tries:
        if 10 <= len(x) <= TMAX: return x
    return None

def sentences(s):
    return [x.strip() for x in re.split(r'(?<=[.!?])\s+(?=[A-Z0-9“"(])', s) if x.strip()]

def body_text(h):
    body = h.split('</head>', 1)[-1]
    body = re.sub(r'(?is)<(script|style|noscript|svg|nav|header|footer|form|button)[^>]*>.*?</\1>', ' ', body)
    return [clean(p) for p in re.findall(r'(?is)<p\b[^>]*>(.*?)</p>', body) if len(clean(p)) >= 20]

def fit_desc(d, h):
    if DMIN <= len(d) <= DMAX: return d
    if len(d) > DMAX:
        out = ''
        for s in sentences(d):
            if len((out + ' ' + s).strip()) <= 160: out = (out + ' ' + s).strip()
            else: break
        if len(out) >= DMIN: return out
        cut = d[:157].rsplit(' ', 1)[0].rstrip(',;:—-')
        return cut + '…'
    out = d.rstrip()
    for p in body_text(h):
        for s in sentences(p):
            if s in out or s.lower() == out.lower(): continue
            nxt = (out + ('' if out.endswith(('.', '!', '?')) else '.') + ' ' + s).strip()
            if len(nxt) > 160: continue
            out = nxt
            if len(out) >= DMIN: return out
    return out if len(out) >= DMIN else None

def set_title(h, old, new):
    return re.sub(r'(<title[^>]*>).*?(</title>)', lambda m: m.group(1) + html.escape(new, quote=False) + m.group(2), h, count=1, flags=re.S | re.I)

def set_meta(h, attr, key, old, new):
    def rep(m):
        t = m.group(0)
        c = re.search(r'\bcontent\s*=\s*(["\'])(.*?)\1', t, re.S)
        if not c or html.unescape(c.group(2)).strip() != old: return t
        return t[:c.start(2)] + html.escape(new, quote=True) + t[c.end(2):]
    pat = r'<meta\b[^>]*\b%s\s*=\s*["\']%s["\'][^>]*>' % (attr, re.escape(key))
    return re.sub(pat, rep, h, count=1, flags=re.I)

def apply(h, override):
    head, sep, rest = h.partition('</head>')
    t = re.search(r'<title[^>]*>(.*?)</title>', head, re.S | re.I)
    notes = []
    if t:
        old = clean(t.group(1))
        new = override.get('title') or short_title(old)
        if new is None: notes.append('title: needs a person')
        elif new != old:
            head = set_title(head, old, new)
            for a, k in (('property', 'og:title'), ('name', 'twitter:title')):
                head = set_meta(head, a, k, old, new)
    d = A.meta(head, 'name', 'description')
    if d is not None:
        new = override.get('description') or fit_desc(d, h)
        if new is None: notes.append('description: needs a person')
        elif new != d:
            head = set_meta(head, 'name', 'description', d, new)
            for a, k in (('property', 'og:description'), ('name', 'twitter:description')):
                head = set_meta(head, a, k, d, new)
    for old_s, new_s in override.get('replace', []):
        head = head.replace(old_s, new_s)
    for k in ('og:title', 'og:description', 'twitter:title', 'twitter:description'):
        if k in override:
            a = 'property' if k.startswith('og:') else 'name'
            cur = A.meta(head, a, k)
            if cur is not None: head = set_meta(head, a, k, cur, override[k])
    return head + sep + rest, notes

def run_site(base, domain, sitemaps, mode, overrides, skip, changed):
    urls = []
    for sm in sitemaps:
        p = os.path.join(base, sm)
        if os.path.exists(p): urls += re.findall(r'<loc>\s*([^<\s]+)', open(p).read())
    for u in dict.fromkeys(urls):
        f = A.page_file(base, domain, u)
        if not f: continue
        rel = os.path.relpath(f, base)
        if rel in skip.get(domain, []) or os.path.relpath(f, ROOT) in skip.get('*', []): continue
        h = open(f, encoding='utf-8').read()
        new, notes = apply(h, overrides.get(domain, {}).get(rel, {}))
        if mode == 'dry':
            for n in notes: print(f'{domain} {rel}: {n}')
            if new != h:
                ot, nt = (clean(re.search(r'<title[^>]*>(.*?)</title>', x, re.S).group(1)) for x in (h, new))
                od, nd = A.meta(h, 'name', 'description'), A.meta(new, 'name', 'description')
                print(f'{domain} {rel}')
                if ot != nt: print(f'   T {len(ot)}→{len(nt)}: {nt}')
                if od != nd: print(f'   D {len(od or "")}→{len(nd or "")}: {nd}')
        if new != h:
            changed.append(f)
            if mode == 'write': open(f, 'w', encoding='utf-8').write(new)

def main():
    a = sys.argv[1:]
    mode = 'check' if '--check' in a else 'dry' if '--dry' in a else 'write'
    ov = json.load(open(os.path.join(ROOT, 'ai-readable', 'seo-overrides.json')))
    skip = ov.get('skip', {}); changed = []
    if '--site' in a:
        i = a.index('--site'); base, domain = a[i + 1:i + 3]
        sms = a[i + 3].split(',') if len(a) > i + 3 and not a[i + 3].startswith('--') else ['sitemap.xml']
        run_site(base, domain, sms, mode, ov['pages'], skip, changed)
    else:
        std = json.load(open(os.path.join(ROOT, 'ai-readable', 'standard.json')))
        skip.setdefault('*', []).extend(std.get('seo_skip', {}).get('files', []))
        for d in std['domains']:
            if d['folder'] in ov.get('builder_applies', []): continue
            sms = ['sitemap.xml'] + (['sitemap-tools.xml'] if d['folder'] == 'ddm' else [])
            run_site(os.path.join(ROOT, d['folder']), d['domain'], sms, mode, ov['pages'], skip, changed)
    if mode == 'check':
        if changed: print('Title or description length off on:\n  ' + '\n  '.join(changed[:40])); sys.exit(1)
        print('Title and description lengths: up to date')
    elif mode == 'write': print(f'{len(changed)} pages updated')

if __name__ == '__main__': main()
