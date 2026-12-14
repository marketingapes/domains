// LOUDR free opt-in + $2,500 year-end pilot page generator. Output is static HTML, no build step on the site.
// usage: node tools/loudr-optin-build.mjs <site-folder> <brand> <accent> <tenant> <domain>
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function buildPage({ brand, accent, tenant, domain, endpoint, gtm = null, eeClick = false, site = tenant }) {
  const pageId = 'loudr-optin-' + tenant + '-v1';
  const cfg = {
    pageId, tenant, domain, campaignId: 'LOUDR-PILOT-202612',
    // TODO(kyle yes): endpoint is the existing LFMA agency_contact_form Make hook. Not verified that its scenario handles source=loudr_optin. Set to null to keep the page in preview (nothing sent).
    endpoint,
    // TODO(kyle yes): paste the QuickBooks payment link for the $2,500 year-end pilot (the link in Gmail draft 1a2722ae79b5c3b9, verified $2,500.00). null keeps the pay button off.
    // The single QuickBooks checkout for the $2,500 Marketing Apes Pilot (same link as Gmail draft 1a2722ae79b5c3b9 and PR 591).
    // Wired in, but the button stays OFF until Kyle's yes: set checkoutEnabled to true.
    checkoutUrl: process.env.LOUDR_CHECKOUT_URL || null,
    checkoutEnabled: false,
    closes: '2026-12-18'
  };
  const html = `<!doctype html>
<html lang="en">
<head>
${gtm ? `<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');</script>
<!-- End Google Tag Manager -->` : ''}
${eeClick ? `<script src="/assets/ee-click.js?v=1" defer data-site="${site}"></script>` : ''}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Your office closes. Your ads keep running. So can your intake. | ${brand}</title>
<meta name="description" content="A free 7:15 PM intake check for injury firms, and the $2,500 year-end pilot: campaign build, results page, 30 days management. Ad budget separate.">
<style>
:root{--bg:#07090a;--panel:#10161a;--line:#233038;--ink:#eef4f1;--mute:#9fb0aa;--acc:${accent};--on:#03140a}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 system-ui,-apple-system,Segoe UI,Arial,sans-serif}
a{color:var(--acc)}
.wrap{max-width:1040px;margin:0 auto;padding:0 20px}
.top{padding:18px 0;border-bottom:1px solid var(--line);font-size:14px;color:var(--mute);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
.top b{color:var(--ink)}
.hero{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;padding:56px 0 40px;align-items:start}
.eyebrow{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--acc);font-weight:700}
h1{font-size:clamp(34px,5.2vw,58px);line-height:1.05;margin:14px 0 18px;letter-spacing:-.02em}
h1 em{font-style:normal;color:var(--acc)}
.lede{font-size:19px;color:#cfdad5;max-width:34em}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:24px}
label{display:block;font-size:13px;color:var(--mute);margin:12px 0 4px}
input,select{width:100%;padding:12px;border-radius:8px;border:1px solid var(--line);background:#0a0f12;color:var(--ink);font:inherit}
input:focus,select:focus{outline:2px solid var(--acc);outline-offset:1px}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.consent{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:var(--mute);margin-top:14px}
.consent input{width:auto;margin-top:4px}
button,.btn{display:block;width:100%;margin-top:16px;padding:15px;border:0;border-radius:10px;background:var(--acc);color:var(--on);font:700 17px system-ui;cursor:pointer;text-align:center;text-decoration:none}
button[disabled],.btn[aria-disabled=true]{opacity:.45;cursor:not-allowed}
.hp{position:absolute;left:-9999px;height:0;overflow:hidden}
.free{font-size:13px;color:var(--mute);margin-top:10px;text-align:center}
section{padding:44px 0;border-top:1px solid var(--line)}
h2{font-size:clamp(26px,3.4vw,38px);line-height:1.12;margin:0 0 10px;letter-spacing:-.01em}
.sub{color:var(--mute);margin:0 0 26px;max-width:40em}
.tl{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;counter-reset:s}
.tl div{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px;position:relative}
.tl time{display:block;font-weight:800;font-size:22px;color:var(--acc);margin-bottom:6px}
.tl p{margin:0;font-size:15px;color:#cfdad5}
.td{display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:start}
.price{font-size:54px;font-weight:800;letter-spacing:-.03em;line-height:1}
.price small{font-size:16px;color:var(--mute);font-weight:500;letter-spacing:0}
ul.ck{list-style:none;padding:0;margin:14px 0}
ul.ck li{padding:8px 0 8px 28px;position:relative;border-bottom:1px solid var(--line)}
ul.ck li:before{content:"";position:absolute;left:4px;top:15px;width:12px;height:7px;border-left:3px solid var(--acc);border-bottom:3px solid var(--acc);transform:rotate(-45deg)}
.fine{font-size:13px;color:var(--mute)}
.kicker{font-size:clamp(20px,2.6vw,28px);font-weight:800;color:var(--acc);margin:0 0 18px;line-height:1.2}
h2 em{font-style:normal;color:var(--acc)}
.done{display:none}
.done.on{display:block}
.pill{display:inline-block;border:1px solid var(--acc);color:var(--acc);border-radius:99px;padding:3px 12px;font-size:12px;font-weight:700;letter-spacing:.06em}
footer{padding:30px 0 50px;border-top:1px solid var(--line);color:var(--mute);font-size:13px}
@media(max-width:820px){.hero,.td{grid-template-columns:1fr}.tl{grid-template-columns:1fr 1fr}.row{grid-template-columns:1fr}}
@media(max-width:480px){.tl{grid-template-columns:1fr}}
</style>
</head>
<body>
${gtm ? `<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${gtm}" height="0" width="0" style="display:none;visibility:hidden" title="Google Tag Manager"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->` : ''}
<div class="wrap">
<div class="top"><span><b>${brand}</b> &middot; for injury law firms</span><span>Year-end pilot round closes Friday, December 18</span></div>

<div class="hero">
<div>
<div class="eyebrow">Free 7:15 PM intake check</div>
<h1>Your office closes. Your ads keep running. <em>So can your intake.</em></h1>
<p class="lede">Somebody clicks your car accident ad at 7:15 tonight. Who picks up? Who follows up? By tomorrow morning, can you tell which inquiry became a consult, and which one signed?</p>
<p class="lede">Take the free check. It takes five minutes and you can run it tonight on your own firm.</p>
</div>
<div class="card" id="formCard">
<form id="optin" novalidate>
<div id="formArea">
<strong>Get the free 7:15 PM check</strong>
<label for="firm">Firm name</label><input id="firm" name="firm" autocomplete="organization" required>
<div class="row"><div><label for="name">Your name</label><input id="name" name="name" autocomplete="name" required></div>
<div><label for="email">Work email</label><input id="email" name="email" type="email" autocomplete="email" required></div></div>
<div class="row"><div><label for="phone">Phone (optional)</label><input id="phone" name="phone" type="tel" autocomplete="tel"></div>
<div><label for="state">Main state or market</label><input id="state" name="state" placeholder="Example: Arizona" required></div></div>
<label for="case_type">Main case type</label>
<select id="case_type" name="case_type" required><option value="">Choose one</option><option>Car accident</option><option>Truck accident</option><option>Mass tort</option><option>SSDI</option><option>Sexual abuse</option><option>Other injury</option></select>
<div class="hp"><label for="website_url">Leave blank</label><input id="website_url" name="website_url" tabindex="-1" autocomplete="off"></div>
<label class="consent"><input type="checkbox" id="consent" required><span>I agree ${brand} (Marketing Apes LLC) may email me this check and follow up about the year-end pilot. I can unsubscribe at any time. No obligation to buy anything.</span></label>
<button type="submit" id="go">Send me the free check</button>
<div class="free" id="msg" role="status">Free. No payment. No card.</div>
</div>
</form>
<div class="done" id="done">
<span class="pill">YOU'RE IN</span>
<h2 style="margin-top:14px">Your 7:15 PM check</h2>
<ul class="ck">
<li>Call the number on your accident ads at 7:15 PM. Time how long until a live person who can help a new caller answers.</li>
<li>Fill out your own website form at 7:16 PM. Time how long until someone contacts you.</li>
<li>Check that both inquiries were logged with their source (ad, page, phone).</li>
<li>Find out who owns follow-up overnight, and what they do if the person does not answer.</li>
<li>Tomorrow, can you see which inquiries became consults and which your firm confirms as signed?</li>
</ul>
<p class="fine">Any "no" is the gap. The year-end pilot below is built to close it.</p>
<a href="#pilot" class="btn">See the year-end pilot</a>
</div>
</div>
</div>

<section aria-labelledby="t1">
<h2 id="t1">What happens at 7:15 PM</h2>
<p class="sub">The same inquiry, with and without a closed loop.</p>
<div class="tl">
<div><time>6:00 PM</time><p>Your office closes. Your ads keep running.</p></div>
<div><time>7:15 PM</time><p>A crash victim clicks your ad, calls, and fills out your form.</p></div>
<div><time>7:16 PM</time><p>Sofia, our intake line, answers, asks your screening questions, and logs the inquiry with its source.</p></div>
<div><time>8:00 AM</time><p>Your team opens one results page: who called, who qualified, who your firm confirmed as signed.</p></div>
</div>
</section>

<section id="proof" aria-labelledby="tp">
<p class="kicker">These are our scrappy test campaigns. Imagine what we can do.</p>
<div class="eyebrow">Real results</div>
<h2 id="tp">AI takes the 4 hours of the day <em>that suck.</em></h2>
<p class="sub">The missed calls, the follow-ups, the outreach you didn't want to do.</p>
<p class="sub"><strong>The numbers you didn't want to look into.</strong></p>
<div class="tl">
<div><time>$19.91</time><p>per Meta lead. LA County abuse claims: 67 leads on $1,334.15 Meta spend.</p></div>
<div><time>9 + 1</time><p>MultiPlan provider review requests, and 1 consult booked.</p></div>
<div><time>60</time><p>SSDI status records returned by the firm.</p></div>
</div>
<p class="fine">Past campaigns for other firms. Firm names left off. Past results do not predict yours. <a href="https://lawfirmmarketingapes.com/real-results/">See the real results page</a> (draft, not live yet).</p>
</section>

<section id="pilot" aria-labelledby="t2">
<div class="td">
<div>
<div class="eyebrow">The year-end pilot</div>
<h2 id="t2">Marketing Apes Pilot</h2>
<p class="sub">Campaign build, results page, 30 days management. Ad budget separate. No volume guarantee.</p>
<div class="price">$2,500 <small>once</small></div>
<p class="fine">One case type, one market. Your firm funds the ad budget separately. No automatic renewal.</p>
</div>
<div class="card">
<ul class="ck">
<li>Campaign build for your case type and market</li>
<li>Sofia answers and screens inquiries, including after hours</li>
<li>Results page for your team</li>
<li>30 days management from launch</li>
<li>Before anything launches, we confirm your case type, market and intake contact with you</li>
</ul>
<a class="btn" id="pay" href="#" aria-disabled="true">Start the $2,500 pilot</a>
<p class="fine" id="payNote">Checkout is not open yet. Opt in above and Kyle will send your link.</p>
<p class="fine">This round closes Friday, December 18. We are taking up to 10 firms.</p>
</div>
</div>
</section>

<section class="close" style="text-align:center"><h2>Let your staff take the holidays off.</h2></section>

<footer>
<p>Marketing Apes LLC &middot; 2020 Monte Vista Drive, Vista, CA 92084 &middot; <a href="tel:+16197360356">(619) 736-0356</a></p>
<p>Advertisement for marketing services to law firms. No guaranteed case volume, signed cases, or results. Your firm's rules on case acceptance and advertising stay yours.</p>
<p>To stop receiving marketing emails, reply "unsubscribe".</p>
<p class="net">This site is part of the <a href="https://marketingapes.com/network/">Marketing Apes Network</a>.</p>
</footer>
</div>
<script src="config.js"><\/script>
<script>
(function(){
  var C = window.LOUDR_CONFIG, f = document.getElementById('optin');
  var q = new URLSearchParams(location.search);
  var keep = ['sid','subid','utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
  var clicks = ['gclid','gbraid','wbraid','fbclid','ttclid','msclkid'];
  var pay = document.getElementById('pay'), note = document.getElementById('payNote');
  if (C.checkoutEnabled === true && C.checkoutUrl) { pay.href = C.checkoutUrl; pay.setAttribute('aria-disabled','false'); pay.rel='noopener'; note.textContent = 'Use your firm billing email at checkout.'; }
  else { pay.addEventListener('click', function(e){ e.preventDefault(); }); }
  f.addEventListener('submit', function(e){
    e.preventDefault();
    var msg = document.getElementById('msg'), v = function(id){ return (f.elements[id].value || '').trim(); };
    if (v('website_url')) return;
    if (!v('firm') || !v('name') || !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(v('email')) || !v('state') || !v('case_type') || !f.elements.consent.checked) {
      msg.textContent = 'Please fill the required fields and tick the box.'; return;
    }
    var data = { source:'loudr_optin', page_id:C.pageId, tenant_id:C.tenant, domain:C.domain, campaign_id:C.campaignId,
      firm_name:v('firm'), contact_name:v('name'), email:v('email'), phone:v('phone'), state:v('state'), case_type:v('case_type'),
      firm:v('firm'), name:v('name'), consent:true, consent_text:'email_followup_about_loudr_optin_v1', page:location.href, referrer:document.referrer, timestamp:new Date().toISOString() };
    keep.forEach(function(k){ if (q.get(k)) data[k] = q.get(k); });
    clicks.forEach(function(k){ if (q.get(k)) data[k] = q.get(k); });
    try { if (window.eeClick && window.eeClick.fields) { var ef = window.eeClick.fields() || {}; Object.keys(ef).forEach(function(k){ if (ef[k] && !data[k]) data[k] = ef[k]; }); } } catch (x) {}
    var go = document.getElementById('go');
    function showDone(){
      document.getElementById('formArea').style.display = 'none';
      document.getElementById('done').className = 'done on';
      if (window.dataLayer) window.dataLayer.push({ event:'loudr_optin', page_id:C.pageId, tenant_id:C.tenant });
    }
    function showError(){
      go.disabled = false;
      msg.textContent = 'Sorry, that did not send. Please try again, or call (619) 736-0356.';
      msg.setAttribute('role','alert');
    }
    if (!C.endpoint) { showError(); return; }
    go.disabled = true;
    msg.textContent = 'Sending...';
    fetch(C.endpoint, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data), keepalive:true })
      .then(function(res){ if (res && res.ok) { showDone(); } else { showError(); } })
      .catch(function(){ showError(); });
  });
})();
<\/script>
</body>
</html>
`;
  const js = '// Edit values here only with Kyle\'s yes. See PR body.\nwindow.LOUDR_CONFIG = Object.freeze(' + JSON.stringify(cfg, null, 2) + ');\n';
  return { html, js, pageId };
}

if (process.argv[1] && process.argv[1].endsWith('loudr-optin-build.mjs')) {
  const [site, brand, accent, tenant, domain] = process.argv.slice(2);
  const endpoint = process.env.LOUDR_ENDPOINT || null;
  const GTM = { lfma:'GTM-NWVHNTVK', ma:'GTM-NMVJ33', leadapes:'GTM-M2CL2M7', btl:'GTM-PHC7459M', nil:'GTM-NKLD8KST', dihac:'GTM-WJCZF46W', dma:'GTM-WWD65KF', kg:'GTM-W3CTJQ' };
  const EE = new Set(['ma','btl','kg']);
  const { html, js } = buildPage({ brand, accent, tenant, domain, endpoint, gtm: GTM[tenant] || null, eeClick: EE.has(tenant), site: tenant });
  const out = join(site, 'loudr');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'index.html'), html);
  writeFileSync(join(out, 'config.js'), js);
  console.log('wrote', out);
}
