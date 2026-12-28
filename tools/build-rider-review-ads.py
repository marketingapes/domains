"""Writes btl/phillips/rider-review/ads/index.html, the unlisted preview of the rider review ads, from one copy source."""
import html, json, pathlib, sys
R = pathlib.Path(__file__).resolve().parents[1] / 'btl/phillips/rider-review'
ns = {}
src = (R.parents[2] / 'tools/build-rider-review-ca.py').read_text().split('\n')
exec('\n'.join(l for l in src if l.startswith(('US =', 'CA ='))), ns)
WHERE = {'us': 'Took place outside California, Colorado and Texas', 'ca': 'Took place in California'}
def fits(k): return ('Phillips Law Group is reviewing rideshare assault cases that:\n• Were on a ride booked through Uber or Lyft\n• Happened in 2022 or later\n• ' + WHERE[k] + '\n• Have not been with another lawyer')
CLOSE = 'The check is four short questions, and no one has to describe what happened. The firm gets in touch, and the review is free.\n\nEvery case is different and no outcome is guaranteed. Attorney advertising.'
ADS = {
    'verdict': ('A federal jury in Phoenix held Uber responsible after a rider said her driver assaulted her. The award on February 5, 2026 was $8.5 million.', 'See if you have a case'),
    'home': ('Being assaulted on an Uber or Lyft ride is never the rider’s fault. Survivors have rights, there are people whose job is to help, and others can be held responsible.', 'Survivors have rights'),
    'check': ('The private rider review is four short questions, then a way to reach you. It starts with which ride it happened on.', 'Start the private check'),
}
DESC = 'Free and private'
def body(name, k): return ADS[name][0] + '\n\n' + fits(k) + '\n\n' + CLOSE + '\n\n' + ns['CA' if k == 'ca' else 'US']   # the disclaimer closes the text, as it closes the picture
LINK = {'us': 'https://besttortlawyers.com/phillips/rider-review/', 'ca': 'https://besttortlawyers.com/phillips/rider-review/california/'}
if '--json' in sys.argv:
    print(json.dumps({f'{n}-{k}': {'body': body(n, k), 'title': ADS[n][1], 'desc': DESC, 'link': LINK[k]} for n in ADS for k in ('us', 'ca')}, ensure_ascii=False)); sys.exit()
def card(n, k):
    p = f'{n}-{"ca-" if k == "ca" else ""}'
    return f'''<article class="ad"><header><i>BTL</i><div><b>Best Tort Lawyers</b><small>Sponsored</small></div></header>
<p class="copy">{html.escape(body(n, k)).replace(chr(10), "<br>")}</p>
<img src="/phillips/rider-review/ads/{p}feed.jpg?v=6" width="1080" height="1350" alt="{html.escape(ADS[n][1])}" loading="lazy">
<footer><div><small>BESTTORTLAWYERS.COM</small><b>{html.escape(ADS[n][1])}</b><small>{DESC}</small></div><span>Learn more</span></footer></article>'''
def story(n, k): return f'<img src="/phillips/rider-review/ads/{n}-{"ca-" if k == "ca" else ""}story.jpg?v=6" width="1080" height="1920" alt="{html.escape(ADS[n][1])}, story and reel size" loading="lazy">'
VIDS = {'rights': 'Survivors have rights', 'verdict': 'See if you have a case'}   # 15 seconds each, words on screen, no voice
def video(n, k):
    p = f'/phillips/rider-review/ads/{n}-{"ca-" if k == "ca" else ""}'
    return f'<video controls muted loop playsinline preload="none" poster="{p}feed-video.jpg?v=2" width="1080" height="1350" aria-label="{html.escape(VIDS[n])}, video"><source src="{p}feed.mp4?v=3" type="video/mp4"></video>'
def block(k, title, sub):
    return f'<section><h2>{title}</h2><p class="sub">{sub}</p><div class="row">{"".join(card(n, k) for n in ADS)}</div><h3>Stories and Reels</h3><div class="row st">{"".join(story(n, k) for n in ADS)}</div><h3>Videos</h3><div class="row st">{"".join(video(n, k) for n in VIDS)}</div></section>'
page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rider review ads | Phillips Law Group</title>
<meta name="robots" content="noindex,nofollow">
<link rel="icon" href="/phillips/rider-review/assets/phillips-logo.webp">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@800&display=swap" rel="stylesheet">
<style>
*{{box-sizing:border-box}}body{{margin:0;background:#f1efeb;color:#15171c;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}}
main{{max-width:1240px;margin:0 auto;padding:36px 18px 60px}}h1,h2{{font-family:Montserrat,sans-serif;font-weight:800;letter-spacing:-.02em;line-height:1.1;margin:0}}
h1{{font-size:clamp(1.8rem,5vw,2.7rem)}}h2{{font-size:clamp(1.4rem,3.6vw,1.9rem)}}h3{{margin:30px 0 12px;font-size:1.05rem}}.sub{{margin:8px 0 18px;color:#3a3f47;max-width:62ch}}
section{{margin-top:44px}}.row{{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px;align-items:start}}
.ad{{background:#fff;border:1px solid #ddd8d0;border-radius:12px;overflow:hidden}}.ad header{{display:flex;gap:10px;align-items:center;padding:12px 14px 6px}}
.ad header i{{width:38px;height:38px;border-radius:50%;background:#0f2f52;color:#fff;font:700 .72rem/38px sans-serif;text-align:center}}.ad small{{display:block;color:#5d636d;font-size:.76rem}}
.copy{{margin:0;padding:4px 14px 12px;font-size:.9rem}}img{{display:block;width:100%;height:auto}}.ad footer{{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;background:#f7f5f2}}
.ad footer span{{background:#e3e0da;border-radius:8px;padding:9px 13px;font-weight:650;font-size:.86rem;white-space:nowrap}}.st img,.st video{{border-radius:14px}}video{{display:block;width:100%;height:auto;background:#15171c}}.st{{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}}
</style>
</head>
<body><main>
<h1>Rider review ads</h1>
<p class="sub">Facebook and Instagram. One campaign, two sets of ads, each with its own page and its own disclaimer. None of these is running yet.</p>
{block('us', 'Everywhere else', 'All states except California, Colorado and Texas. Opens the everywhere else page.')}
{block('ca', 'California', 'California only. Opens the California page.')}
</main></body>
</html>
'''
(R / 'ads/index.html').write_text(page)
