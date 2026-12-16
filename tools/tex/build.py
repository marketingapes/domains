"""Writes a Talk to Tex page for each site in sites.json.
Usage: python3 -I tools/tex/build.py <repo root>
- <dir>/talk-to-tex/index.html on every site
- <dir>/index.html too where "home" is true (placeholder homepages only)
- copies lfma/assets/mascot-tie.png to <dir>/talk-to-tex/tex.png
No sticky or fixed elements (Kyle's rule). Each screen fits the window (swipe pages).
"""
import html, json, os, shutil, sys

root = sys.argv[1]
cfg = json.load(open(os.path.join(root, 'tools/tex/sites.json')))
tpl = open(os.path.join(root, 'tools/tex/page.html')).read()

for s in cfg['sites']:
    out_dir = os.path.join(root, s['dir'], 'talk-to-tex')
    os.makedirs(out_dir, exist_ok=True)
    shutil.copyfile(os.path.join(root, 'lfma/assets/mascot-tie.png'), os.path.join(out_dir, 'tex.png'))
    page_cfg = {
        'assistantId': cfg['assistant_id'], 'publicKey': cfg['vapi_public_key'],
        'siteName': s['name'], 'siteDomain': s['domain'], 'siteContext': s['context'], 'dir': s['dir'],
    }
    rep = {
        '{{GTM}}': s['gtm'], '{{NAME}}': html.escape(s['name']), '{{DOMAIN}}': s['domain'],
        '{{LINE}}': html.escape(s['line']), '{{ACCENT}}': s['accent'],
        '{{HUMAN}}': cfg['human_line'], '{{HUMAN_LABEL}}': cfg['human_line_label'],
        '{{CFG}}': json.dumps(page_cfg).replace('</', '<\\/'),
        '{{IMG}}': '/talk-to-tex/tex.png',
    }
    page = tpl
    for k, v in rep.items():
        page = page.replace(k, v)
    open(os.path.join(out_dir, 'index.html'), 'w').write(page)
    if s.get('home'):
        open(os.path.join(root, s['dir'], 'index.html'), 'w').write(page)
    print('wrote', s['dir'], 'home' if s.get('home') else '')
