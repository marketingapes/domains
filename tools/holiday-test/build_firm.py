#!/usr/bin/env python3
"""Holiday test: the 30-minute firm build.

Takes one firm record (JSON, same fields as BigQuery ma_network.holiday_test_firms plus a few build
settings) and writes, with no network calls:
  1. lfma/holiday/<slug>/index.html  the firm's branded Car Accident page, made from the live
                                      Copperline demo page (firm first, then Law Firm Marketing Apes).
  2. <out>/<slug>/sofia-assistant.json  a Vapi assistant body for the firm's Sofia (POST /assistant).
  3. <out>/<slug>/campaign-draft.json   a paused, conversion-only Meta + Google campaign draft.
  4. <out>/<slug>/kyle-steps.md         invoice line, agreement, welcome email text, ad-spend yes.

Nothing here sends, posts, charges or goes live. The page goes live only when its PR merges; Sofia is
created only when someone POSTs the JSON; the campaign is built paused and spends only on Kyle's yes.

Usage: python3 tools/holiday-test/build_firm.py firm.json --out /path/to/packs
"""
import argparse, colorsys, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEMPLATE = os.path.join(ROOT, 'lfma', 'demo', 'copperline', 'index.html')
START, END = '2026-12-21', '2027-01-03'   # Monday Dec 21 through Sunday Jan 3 (default end, Kyle can move it)


def slugify(s):
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9]+', '-', s.lower()))


def shade(hexc, l_mult):
    r, g, b = (int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = max(0, min(1, l * l_mult))
    return '#' + ''.join('%02x' % round(c * 255) for c in colorsys.hls_to_rgb(h, l, s))


def split_name(firm):
    """'Harbor & Pine Injury Law' -> ('Harbor & Pine', 'INJURY LAW')."""
    m = re.match(r'^(.*?)\s+((?:injury|accident|trial|law|legal|attorneys?|lawyers?|group|firm|p\.?c\.?|llp|pllc|&\s*associates)(?:\s.*)?)$', firm, re.I)
    if m and m.group(1).strip():
        return m.group(1).strip(), m.group(2).upper()
    return firm, 'LAW FIRM'


def must_replace(s, old, new, count=None):
    if old not in s:
        raise SystemExit('template changed, could not find: ' + old[:80])
    return s.replace(old, new) if count is None else s.replace(old, new, count)


def build_page(f):
    t = open(TEMPLATE, encoding='utf-8').read()
    firm, slug = f['firm'], f['slug']
    short, suffix = split_name(firm)
    E = html.escape
    where = ', '.join(x for x in [f.get('city', ''), f.get('state', '')] if x)
    # assets stay with the demo folder
    t = re.sub(r'(src|srcset)="(img/|sofia\.jpg)', r'\1="/demo/copperline/\2', t)
    t = t.replace('url(img/', 'url(/demo/copperline/img/')
    t = re.sub(r'<title>.*?</title>', '<title>Car Accident Lawyers · %s</title>' % E(firm), t, count=1)
    t = re.sub(r'<meta name="description"[^>]*>', '<meta name="description" content="Hurt in a car accident%s? Request a free case review from %s.">' % (' in ' + E(where) if where else '', E(firm)), t, count=1)
    t = re.sub(r'<div class="demo">.*?</div>\n', '', t, count=1)
    t = re.sub(r'\.demo( b)?\{[^}]*\}\n', '', t)
    t = t.replace('<b>Copperline</b><small>INJURY LAW</small>', '<b>%s</b><small>%s</small>' % (E(short), E(suffix)))
    t = t.replace('<b style="margin:0">Copperline</b><small>INJURY LAW</small>', '<b style="margin:0">%s</b><small>%s</small>' % (E(short), E(suffix)))
    t = t.replace('aria-label="Copperline Injury Law home"', 'aria-label="%s home"' % E(firm))
    t = t.replace('Why Copperline', 'Why ' + E(short))
    t = t.replace("Copperline's AI intake assistant", E(short) + "'s AI intake assistant")
    t = t.replace('you agree that Copperline Injury Law, and Law Firm Marketing Apes on its behalf,', 'you agree that %s, and Law Firm Marketing Apes on its behalf,' % E(firm))
    # demo phone lines come off: the firm's own Sofia line is added after it exists
    t = re.sub(r'\s*<a class="heroline" href="tel:\+16195391455">.*?</a>', '', t, count=1, flags=re.S)
    t = re.sub(r'\s*<span class="alt">Or call her demo line now:.*?</span>', '', t, count=1, flags=re.S)
    t = re.sub(r'\s*<p class="callline">.*?</p>', '', t, count=1, flags=re.S)
    t = must_replace(t, ' You can hear her now on the demo line, (619) 539-1455.', '')
    # thank-you card
    t = must_replace(t, '<span class="ok">Demo · Request received</span>', '<span class="ok">Request received</span>')
    t = must_replace(t, "<h2>Here's what would happen next</h2>", "<h2>Thanks. Here's what happens next</h2>")
    t = must_replace(t, '<li>A text from the firm arrives right away.</li>', '<li>You get a text from %s.</li>' % E(firm))
    t = must_replace(t, "<li>Sofia, the firm's AI intake assistant, calls within about a minute to hear what happened.</li>", "<li>Sofia, our AI intake assistant, calls you within about a minute to hear what happened.</li>")
    t = must_replace(t, '<li>If it fits, she connects the person to the intake team, or they confirm by text and it goes to the firm.</li>', '<li>If it fits, she connects you to our intake team, or you confirm by text and our team reaches out.</li>')
    t = re.sub(r'<p class="small">This is a demo, so nothing was sent or saved.</p>\s*<a class="btn line" href="firm-view/">.*?</a>\s*<a class="btn line" href="campaign/"[^>]*>.*?</a>',
               '<p class="small" id="sentNote">Your request went to %s.</p>' % E(firm), t, count=1, flags=re.S)
    # footer
    t = must_replace(t, 'A made-up firm for demonstration only. No office, attorneys or phone line exist.', E(firm) + (' · ' + E(where) if where else ''))
    t = re.sub(r'<div><b>Built by Law Firm Marketing Apes</b>.*?</div>\n  </div>', '<div><b>Page by Law Firm Marketing Apes</b><a href="https://lawfirmmarketingapes.com/privacy.html">Privacy</a><a href="https://lawfirmmarketingapes.com/terms.html">Terms</a></div>\n  </div>', t, count=1, flags=re.S)
    t = re.sub(r'<div class="legal">.*?</div>', '<div class="legal">Attorney advertising. This page is run for %s by Law Firm Marketing Apes, a marketing company, not a law firm. Sofia is an AI intake assistant, not a lawyer. Nothing here is legal advice or creates an attorney-client relationship. Past results do not guarantee future outcomes. %s&#8217;s counsel approves this page.</div>' % (E(firm), E(firm)), t, count=1, flags=re.S)
    # colours: the firm's main colour replaces copper
    c = f.get('color', '').strip()
    if re.fullmatch(r'#[0-9a-fA-F]{6}', c or ''):
        c = c.lower()
        pairs = {'#e07a3f': c, '#c65a22': shade(c, .8), '#b9521e': shade(c, .72), '#f6a96b': shade(c, 1.3), '#ffd2a8': shade(c, 1.6), '#f0a060': shade(c, 1.25)}
        for a, b in pairs.items():
            t = re.sub(re.escape(a), b, t, flags=re.I)
        t = t.replace('rgba(224,122,63,.45)', b'rgba(%d,%d,%d,.45)'.decode() % tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)))
        t = t.replace('%23e07a3f', '%23' + c[1:])
    # form: real send (endpoint null = preview, nothing sent)
    cfg = {'endpoint': f.get('intake_endpoint') or None, 'firm': firm, 'slug': slug, 'campaignId': 'HOLIDAY-%s-CAR-2026-12' % slug.upper(), 'source': 'lfma/holiday/' + slug}
    script_old = re.search(r"  // demo form: checks name and phone.*?\n\}\)\(\);", t, re.S)
    if not script_old:
        raise SystemExit('template changed: form script not found')
    new = ("  // firm form: checks name and phone, sends to the firm's intake hook (none set = preview, nothing sent).\n"
           "  var C=" + json.dumps(cfg) + ";\n"
           "  var f=document.getElementById('f');\n"
           "  var utm=(function(){try{var p=new URLSearchParams(location.search),o=[];['utm_source','utm_medium','utm_campaign','utm_content'].forEach(function(k){var v=(p.get(k)||'').replace(/[^\\w.\\-]/g,'').slice(0,60);if(v)o.push(k.slice(4)+'='+v)});return o.join(', ')}catch(x){return ''}})();\n"
           "  f.onsubmit=function(e){e.preventDefault();var ok=true;['name','phone'].forEach(function(n){var el=f.elements[n];var w=el.parentNode;if(!el.value.trim()){w.classList.add('err');ok=false}else w.classList.remove('err')});\n"
           "    if(!ok)return;var btn=f.querySelector('button');btn.disabled=true;\n"
           "    var id='hol-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);\n"
           "    var b=new URLSearchParams({name:f.elements.name.value.trim(),phone:f.elements.phone.value.trim(),email:f.elements.email.value.trim(),request:f.elements.request.value.trim(),firm:C.firm,firm_slug:C.slug,campaign:C.campaignId,source:C.source,utm:utm,event_id:id,consent_text:f.querySelector('.consent').textContent.trim(),submitted_at:new Date().toISOString()});\n"
           "    var send=C.endpoint?fetch(C.endpoint,{method:'POST',body:b}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status)}):Promise.resolve('preview');\n"
           "    send.then(function(v){if(v==='preview'){document.getElementById('sentNote').textContent='Preview page: nothing was sent.'}else{try{(window.dataLayer=window.dataLayer||[]).push({event:'generate_lead',event_id:id,firm_slug:C.slug})}catch(x){}}\n"
           "      f.style.display='none';var d=document.getElementById('done');d.classList.add('on');d.scrollIntoView({block:'center',behavior:'smooth'})})\n"
           "    .catch(function(){btn.disabled=false;alert('Something went wrong. Please press the button again.')})};\n"
           "})();")
    t = t[:script_old.start()] + new + t[script_old.end():]
    check = t.replace('/demo/copperline/', '/')
    for bad in ('Copperline', '619', 'made-up', 'demo line', 'demo'):
        if bad.lower() in check.lower():
            raise SystemExit('left in the page: ' + bad)
    return t


def sofia(f, template):
    firm, short = f['firm'], split_name(f['firm'])[0]
    a = json.loads(json.dumps(template))
    sysmsg = a['model']['messages'][0]['content']
    sysmsg = re.sub(r'IMPORTANT: Copperline Injury Law is a made-up firm\..*?results\.\n', 'You are AI, not a lawyer. You never give legal or medical advice, never estimate what a claim is worth, and never promise representation, money or results.\n', sysmsg, count=1, flags=re.S)
    sysmsg = re.sub(r'\nQUESTIONS ABOUT THE DEMO OR THE SERVICE\n.*?\n\n', '\n', sysmsg, count=1, flags=re.S)
    sysmsg = sysmsg.replace(' on this demo line', '').replace('Copperline Injury Law', firm)
    out = {
        'name': (('HOL TEST · Sofia · ' if f.get('is_test') else 'HOL · Sofia · ') + short)[:40],  # Vapi caps names at 40
        'voice': a['voice'], 'transcriber': a['transcriber'], 'recordingEnabled': True,
        'firstMessage': "Hi, I'm Sofia, the AI assistant for %s. This call is recorded. Tell me what happened, in your own words." % firm,
        'firstMessageMode': 'assistant-speaks-first', 'endCallMessage': 'Thanks for calling %s. Take care.' % firm,
        'silenceTimeoutSeconds': 30, 'maxDurationSeconds': 600, 'serverMessages': [],
        'analysisPlan': a['analysisPlan'],
        'model': {'provider': 'openai', 'model': 'gpt-4o', 'temperature': 0.3, 'messages': [{'role': 'system', 'content': sysmsg}], 'tools': [{'type': 'endCall'}]},
        'metadata': {'campaign': 'HOLIDAY-%s-CAR-2026-12' % f['slug'].upper(), 'tenant_id': f['slug'], 'firm': firm, 'is_test': str(bool(f.get('is_test'))).lower(), 'built_by': 'tools/holiday-test/build_firm.py'},
    }
    out['analysisPlan']['structuredDataPlan']['schema']['properties']['outcome']['enum'] = ['qualified_consented', 'no_consent', 'not_a_fit', 'off_script', 'incomplete']
    line = re.sub(r'[^\d+]', '', f.get('intake_line', ''))
    if line and not line.startswith('+'):
        line = '+1' + line[-10:]
    if re.fullmatch(r'\+1\d{10}', line):
        tr = json.loads(json.dumps(a['model']['tools'][0]))
        tr['destinations'][0]['number'] = line
        tr['destinations'][0]['description'] = firm + ' intake team'
        out['model']['tools'].insert(0, tr)
    else:  # no intake line yet: no live transfer, Sofia closes with "the team will reach out"
        out['model']['messages'][0]['content'] += '\nNOTE: live transfer is not set up yet. After consent, thank them and say the team will reach out shortly. Never offer to connect them now.\n'
    return out


def campaign(f):
    slug, firm = f['slug'], f['firm']
    url = 'https://lawfirmmarketingapes.com/holiday/%s/' % slug
    geo = f.get('state') or 'STATE NEEDED'
    utm = lambda ch, a: '%s?utm_source=%s&utm_medium=paid&utm_campaign=holiday-%s-car&utm_content=%s' % (url, ch, slug, a)
    angles = [
        ('a1', 'Hurt in a car accident? Get a free case review today.', 'Send a short form and Sofia, our AI intake assistant, calls you back in about a minute, day or night.'),
        ('a2', 'Crash over the holidays? We still pick up.', 'Nights, weekends and holidays. Tell us what happened and our team takes it from there.'),
        ('a3', 'The insurance company already called?', 'Talk to us first. Free case review, no fee unless we win.'),
    ]
    return {
        'status': 'DRAFT, PAUSED. Spends nothing until Kyle says yes.',
        'rules': 'campaign-rules/ALL-CHANNEL-CAMPAIGN-RULES.md: conversion-only, last click 1-day click 0-day view, one CBO campaign per claim type, exclude everyone who already converted, read back the optimization event before launch.',
        'firm': firm, 'claim_type': 'Car Accident', 'landing_page': url, 'schedule': {'start': START + ' 00:00 America/Los_Angeles', 'end': END + ' 23:59 America/Los_Angeles'},
        'plan': f.get('plan'), 'budget': 'Kyle sets it (ad spend is separate from the $1,500).',
        'meta': {
            'campaign': 'HOLIDAY | %s | Car Accident | CBO | Leads | PAUSED' % firm,
            'objective': 'OUTCOME_LEADS', 'buying': 'campaign budget (CBO), lowest cost',
            'optimization_event': 'Lead (website pixel + CAPI on the firm page form send)',
            'attribution': '1-day click, 0-day view', 'geo': geo + ((' · ' + f['cities']) if f.get('cities') else ''), 'age': '25-65',
            'ad_sets': ['Prospect · Feeds', 'Prospect · Reels + Stories'],
            'exclusions': 'anyone who fired Lead on this page in the last 180 days',
            'ads': [{'angle': a, 'headline': h, 'primary_text': p, 'cta': 'Get quote', 'url': utm('facebook', a)} for a, h, p in angles],
        },
        'google': {
            'campaign': 'HOLIDAY | %s | Car Accident | Search | PAUSED' % firm,
            'bidding': 'Maximize conversions on the LFMA lead conversion (never Maximize clicks)',
            'keywords': ['car accident lawyer', 'car accident attorney near me', 'auto accident lawyer', 'rear ended lawyer', 'car crash attorney'],
            'negatives': ['jobs', 'salary', 'free legal aid', 'school', 'how to become'],
            'url': utm('google', 'search'),
        },
        'gates_before_spend': [
            'Firm page live and a TEST form send lands (BigQuery + Sofia calls back).',
            'Sofia for the firm created and its transfer tested on a real phone call.',
            'Lead event seen on the pixel from the TEST send.',
            'Optimization event read back from Meta/Google = Lead / lead conversion.',
            "Firm's counsel approved the page and ads; Kyle's yes and daily cap.",
        ],
    }


def kyle_steps(f):
    first = (f.get('contact_name') or 'there').split()[0]
    return '\n'.join([
        '# %s · holiday test · your steps' % f['firm'], '',
        '1. Invoice in QuickBooks: %s, "LFMA holiday AI campaign test, Dec 21 through the holidays", to %s. Ad spend is separate.' % (f.get('plan') or 'plan not picked', f.get('email', '')),
        '2. Agreement: the firm signs before the build.',
        "3. Firm's counsel approves the page (lfma/holiday/%s/) and the ad copy in campaign-draft.json." % f['slug'],
        '4. Welcome email to %s, from your mailbox:' % f.get('email', ''), '',
        "   Subject: You're in: your holiday AI campaign starts Monday, Dec 21", '',
        '   Hi %s,' % first, '',
        "   You're one of the 10 firms in the holiday test. I'll build your campaign live with you in about 30 minutes, and it starts Monday, December 21.", '',
        "   To build it I need three things: your logo or website, the number your intake team answers, and the cities you want cases from. Reply here or text me with them and I'll send a time for the build.", '',
        '   Kyle', '',
        '5. Ad spend (only on the $1,500 plan): your yes and a daily cap turn the paused campaign on for Monday, Dec 21.', ''])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('record')
    ap.add_argument('--out', required=True)
    ap.add_argument('--sofia-template', default=os.path.join(os.path.dirname(__file__), 'sofia-template.json'))
    a = ap.parse_args()
    f = json.load(open(a.record))
    f['slug'] = f.get('slug') or slugify(f['firm'])
    page = build_page(f)
    pdir = os.path.join(ROOT, 'lfma', 'holiday', f['slug'])
    os.makedirs(pdir, exist_ok=True)
    open(os.path.join(pdir, 'index.html'), 'w', encoding='utf-8').write(page)
    od = os.path.join(a.out, f['slug'])
    os.makedirs(od, exist_ok=True)
    json.dump(sofia(f, json.load(open(a.sofia_template))), open(os.path.join(od, 'sofia-assistant.json'), 'w'), indent=2)
    json.dump(campaign(f), open(os.path.join(od, 'campaign-draft.json'), 'w'), indent=2)
    open(os.path.join(od, 'kyle-steps.md'), 'w').write(kyle_steps(f))
    print('page   lfma/holiday/%s/index.html' % f['slug'])
    print('pack   %s/{sofia-assistant.json,campaign-draft.json,kyle-steps.md}' % od)


if __name__ == '__main__':
    main()
