"""Writes a Talk to Tex page for each site in sites.json.
Usage: python3 -I tools/tex/build.py <repo root>
- <dir>/talk-to-tex/index.html where the site already has a real homepage
- <dir>/index.html where "home" is true (placeholder homepages only)
- copies lfma/assets/mascot-tie.png to <dir>/talk-to-tex/tex.png
No sticky or fixed elements (Kyle's rule). Each screen fits the window (swipe pages).
"""
import html, json, os, re, shutil, sys

root = sys.argv[1]
cfg = json.load(open(os.path.join(root, 'tools/tex/sites.json')))
tpl = open(os.path.join(root, 'tools/tex/page.html')).read()

GA_TAG = re.compile(r"<script>\(function\(d,h,i\).*?'(G-[A-Z0-9]+)'\);</script>\n")
SUBPAGE_META = '''<meta name="robots" content="index,follow">
<title>{{TITLE}}</title>
<meta name="description" content="{{DESC}}">
<link rel="canonical" href="{{URL}}">
<meta property="og:title" content="{{TITLE}}">
<meta property="og:description" content="{{DESC}}">
<meta property="og:url" content="{{URL}}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{{NAME}}">
<meta property="og:image" content="{{SHARE}}">
<meta property="og:image:alt" content="{{TITLE}}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{{TITLE}}">
<meta name="twitter:description" content="{{DESC}}">
<meta name="twitter:image" content="{{SHARE}}">'''
SAY = 'Tap once and talk to Tex, the A.I. gorilla who answers calls in a voice cloned from Kyle Gosselin. '


def home_head(current, s):
    """Homepages keep their own GA4 tag, canonical, link preview and schema, with the
    'being prepared' text replaced. Safe to run again on a page this script already wrote."""
    ga = GA_TAG.search(current)
    if not ga:
        raise SystemExit('no GA4 tag on ' + s['dir'])
    start, end = current.index('<meta name="robots"'), current.index('</script>', current.index('application/ld+json')) + len('</script>')
    meta = '\n'.join(l.strip() for l in current[start:end].splitlines() if l.strip())
    desc = SAY + s['line']
    meta = re.sub(re.escape(s['name']) + r'\. Our website is being prepared\. Please check back for updates\.', lambda m: desc, meta)
    return meta, ga.group(0)


for s in cfg['sites']:
    out_dir = os.path.join(root, s['dir'], 'talk-to-tex')
    os.makedirs(out_dir, exist_ok=True)
    shutil.copyfile(os.path.join(root, 'lfma/assets/mascot-tie.png'), os.path.join(out_dir, 'tex.png'))
    page_cfg = {
        'assistantId': cfg['assistant_id'], 'publicKey': cfg['vapi_public_key'],
        'siteName': s['name'], 'siteDomain': s['domain'], 'siteContext': s['context'], 'dir': s['dir'], 'noteHook': cfg['note_hook'],
    }
    rep = {
        '{{GTM}}': s['gtm'], '{{NAME}}': html.escape(s['name']), '{{DOMAIN}}': s['domain'],
        '{{LINE}}': html.escape(s['line']), '{{ACCENT}}': s['accent'],
        '{{CFG}}': json.dumps(page_cfg).replace('</', '<\\/'),
        '{{IMG}}': '/talk-to-tex/tex.png',
    }
    def render(meta, ga):
        page = tpl.replace('{{META}}', meta).replace('{{GA}}', ga)
        for k, v in rep.items():
            page = page.replace(k, v)
        return page
    home = os.path.join(root, s['dir'], 'index.html')
    current = open(home).read()
    ga = GA_TAG.search(current)  # sites that count visits with their own GA4 tag count this page too
    if s.get('home'):
        # The whole homepage is Tex, so no second copy at /talk-to-tex/ (only the picture lives there).
        meta, ga = home_head(current, s)
        open(home, 'w').write(render(meta, ga))
    else:
        share = re.search(r'<meta property="og:image" content="([^"]+)"', current).group(1)
        rep.update({'{{TITLE}}': 'Talk to Tex · ' + html.escape(s['name']), '{{DESC}}': html.escape(SAY + s['line']),
                    '{{URL}}': 'https://%s/talk-to-tex/' % s['domain'], '{{SHARE}}': share})
        open(os.path.join(out_dir, 'index.html'), 'w').write(render(SUBPAGE_META, ga.group(0) if ga else ''))
    print('wrote', s['dir'], 'home' if s.get('home') else '')
