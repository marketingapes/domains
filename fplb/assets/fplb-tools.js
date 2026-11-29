/* For Pets Like Blue: tap-quiz engine + offer catalog (Claude, Nov 2026).
   Each page sets window.FPLB_QUIZ = { id, questions:[{id, q, help, options:[{v,label,icon,sub}]}], result(answers) -> {html} }.
   Answers can be pre-filled from the URL (?<question id>=<value>), which is how the emails deep-link. */
(function () {
  'use strict';

  // ---- Offers. MaxBounty hrefs are the brands' own sites until Tracking Link Builder URLs are pasted in MB below. ----
  var MB = { // MaxBounty tracking links (Kyle, Nov 28 2026). s1=fplb; s2=placement and s3=email sid are added at click time.
    '30643': 'https://afflat3e1.com/trk/lnk/0959E374-9D4D-4F5C-9039-DE082231EFA4/?o=30643&c=918277&a=768694&k=EFE6C57198AB006477B290E45754887F&l=35185&s1=fplb',
    '28240': 'https://afflat3e3.com/trk/lnk/0959E374-9D4D-4F5C-9039-DE082231EFA4/?o=28240&c=918277&a=768694&k=172980A06F365D22E056F679A0045C85&l=31930&s1=fplb',
    '14913': 'https://afflat3e3.com/trk/lnk/0959E374-9D4D-4F5C-9039-DE082231EFA4/?o=14913&c=918277&a=768694&k=8A3C9890E6B8A22E48C0DC0483141B92&l=15833&s1=fplb',
    '22648': 'https://afflat3e3.com/trk/lnk/0959E374-9D4D-4F5C-9039-DE082231EFA4/?o=22648&c=918277&a=768694&k=42747AC2CC244E1A16DE9856D29DE23F&l=23508&s1=fplb',
    '31293': 'https://afflat3e1.com/trk/lnk/0959E374-9D4D-4F5C-9039-DE082231EFA4/?o=31293&c=918277&a=768694&k=DAB11E0B452E7D02BC092C277DA7328C&l=36466&s1=fplb',
    '32812': 'https://afflat3e1.com/trk/lnk/0959E374-9D4D-4F5C-9039-DE082231EFA4/?o=32812&c=918277&a=768694&k=846234BA718BC77CD98720FE6BCFC487&l=38857&s1=fplb' };
  var mb = function (id, fallback) { return MB[id] || fallback; };
  var CJ = { bestvetcare: 'https://www.jdoqocy.com/click-101890425-11830319', rawpaws: 'https://www.kqzyfj.com/click-101890425-17234724', budgetpetcare: 'https://www.dpbolvw.net/click-101890425-11761410' };
  var aw = function (mid, ref) { return 'https://www.awin1.com/awclick.php?mid=' + mid + '&id=2572337&clickref=' + ref; };
  var amz = function (asin) { return 'https://www.amazon.com/dp/' + asin + '?tag=tonedntastyne-20'; };
  var OFFERS = {
    ollie: { name: 'Ollie fresh dog food', tag: 'Fresh food', badge: '80% off first box', img: '/images/deals/ollie.jpg', href: mb('30643', 'https://www.myollie.com/'), mb: '30643', cta: 'Get 80% off Ollie',
      why: 'Fresh, human-grade food cooked in small batches and portioned to your dog. Black Friday: 80% off the first box plus free jerky, as shown on Ollie\u2019s site.' },
    bullymake: { name: 'Bullymake Box', tag: 'Power chewers', badge: 'Built tough', img: '/images/deals/bullymake.jpg', href: mb('28240', 'https://www.bullymake.com/'), mb: '28240', cta: 'Get the Bullymake Box',
      why: 'A monthly box of durable toys and treats made for dogs who destroy normal toys.' },
    kingkanine: { name: 'King Kanine', tag: 'Calm & comfort', badge: 'Holiday travel', img: '/images/deals/kingkanine.jpg', href: mb('14913', 'https://kingkanine.com/'), mb: '14913', cta: 'Shop King Kanine',
      why: 'Pet CBD oils and treats, popular for travel, fireworks and busy houses. Ask your vet before starting anything new.' },
    nextrition: { name: 'Nextrition', tag: 'Cold-pressed food', img: '/images/photos/first-week-with-a-new-dog-600.jpg', href: aw(113600, 'fplb-tool-nex'), cta: 'Compare Nextrition',
      why: 'Cold-pressed dog food. Compare recipes and feeding terms on their site.' },
    rawwild: { name: 'Raw Wild', tag: 'Frozen raw', img: '/images/photos/loose-leash-walking-600.jpg', href: 'https://www.awin1.com/cread.php?awinmid=89689&awinaffid=2572337&clickref=fplb-tool-raw&ued=https%3A%2F%2Fwww.rawwild.com%2F', cta: 'See Raw Wild',
      why: 'Wild deer and elk, made in the USA. Continental US shipping.' },
    nativepet: { name: 'Native Pet', tag: 'Joint & wellness chews', img: '/images/photos/caring-for-a-senior-dog-600.jpg', href: aw(93325, 'fplb-tool-native'), cta: 'See Native Pet',
      why: 'Supplements for dogs. Talk to your vet first, especially for seniors or dogs on medication.' },
    petcube: { name: 'Petcube', tag: 'Pet camera', img: '/images/photos/indoor-cat-play-and-enrichment-600.jpg', href: aw(33889, 'fplb-tool-petcube'), cta: 'See Petcube',
      why: 'See, talk to and check on your dog while you are out.' },
    petplay: { name: 'PetPlay', tag: 'Beds & toys', img: '/images/photos/crate-training-step-by-step-600.jpg', href: aw(46441, 'fplb-tool-petplay'), cta: 'See PetPlay',
      why: 'Durable beds and toys for dogs who play hard and nap harder.' },
    portrait: { name: 'Purr & Mutt pet portraits', tag: 'Gift', img: '/offers/hero.jpg', href: 'https://www.awin1.com/cread.php?awinmid=31868&awinaffid=2572337&clickref=fplb-tool-portrait&ued=https%3A%2F%2Fwww.purrandmutt.com%2Fen-us%2Fcollections%2Fpet-portraits', cta: 'Start a portrait',
      why: 'Send a photo, pick a style, they print it. Free worldwide shipping.' },
    askavet: { name: 'Ask a Veterinarian online', tag: 'Talk to a vet now', badge: '24/7', img: '/images/photos/pet-first-aid-kit-checklist-600.jpg', href: mb('22648', 'https://www.askaveterinarianonline.com/'), mb: '22648', cta: 'Ask a vet now',
      why: 'Chat with a licensed vet online, any time, about symptoms, food, behaviour or meds. Not for emergencies: call your local emergency vet.' },
    baileys: { name: 'Bailey\u2019s CBD', tag: 'CBD for pets', img: '/images/photos/caring-for-a-senior-dog-600.jpg', href: mb('31293', 'https://baileyscbd.com/'), mb: '31293', cta: 'See Bailey\u2019s CBD',
      why: 'CBD oils and treats made for dogs and cats. Ask your vet before starting, especially if your pet takes other medication.' },
    petlibro: { name: 'PETLIBRO', tag: 'Smart feeders & fountains', img: '/images/photos/bringing-home-a-new-cat-600.jpg', href: mb('32812', 'https://petlibro.com/'), mb: '32812', cta: 'See PETLIBRO',
      why: 'Automatic feeders and water fountains: meals on schedule and fresh water, even when you\u2019re out.' },
    bestvetcare: { name: 'Best Vet Care', tag: 'Pet pharmacy & supplies', img: '/images/photos/brushing-your-dogs-teeth-600.jpg', href: CJ.bestvetcare, cj: 1, cta: 'Shop Best Vet Care',
      why: 'Online pet pharmacy and supplies: flea and tick, heartworm, supplements and everyday care.' },
    rawpaws: { name: 'Raw Paws Pet Food', tag: 'Raw food & toppers', img: '/images/photos/road-trips-with-pets-600.jpg', href: CJ.rawpaws, cj: 1, cta: 'See Raw Paws',
      why: 'Raw and freeze-dried food toppers: an easy way to make the bowl more exciting for picky eaters.' },
    budgetpetcare: { name: 'Budget Pet Care', tag: 'Discount pet meds', img: '/images/photos/flea-tick-prevention-does-it-work-600.jpg', href: CJ.budgetpetcare, cj: 1, cta: 'Shop Budget Pet Care',
      why: 'Discount flea, tick and heartworm prevention and pet supplies. Use what your vet recommends for your pet.' },
    amazonbest: { name: 'Amazon best sellers: dog supplies', tag: 'Amazon', href: 'https://www.amazon.com/Best-Sellers-Dog-Supplies/zgbs/pet-supplies/2975312011?&linkCode=ll2&tag=tonedntastyne-20&linkId=1fed14fb4cd520421605b968d9d38a40&language=en_US&ref_=as_li_ss_tl', cta: 'See best sellers', why: 'What dog owners are buying most on Amazon right now.' },
    kong: { name: 'KONG Classic', tag: 'Amazon', href: amz('B0002AR0I8'), cta: 'See on Amazon', why: 'The classic stuffable rubber toy. Pick the size up from your dog’s weight if they chew hard.' },
    benebone: { name: 'Benebone Wishbone', tag: 'Amazon', href: amz('B00CPDWT2M'), cta: 'See on Amazon', why: 'A tough nylon chew shaped so dogs can hold it.' },
    chuckit: { name: 'Chuckit! Ultra Ball (2-pack)', tag: 'Amazon', href: amz('B000F4AVPA'), cta: 'See on Amazon', why: 'High-bounce rubber balls for fetch addicts.' },
    squirrel: { name: 'Outward Hound Hide-A-Squirrel', tag: 'Amazon', href: amz('B0002I0O60'), cta: 'See on Amazon', why: 'A puzzle plush for gentle chewers who like to dig things out.' },
    brick: { name: 'Nina Ottosson Dog Brick puzzle', tag: 'Amazon', href: amz('B0711Y9XTF'), cta: 'See on Amazon', why: 'A treat puzzle that works the brain, good for bored or alone-at-home dogs.' },
    liftharness: { name: 'Help ’Em Up lift harness', tag: 'Amazon', href: amz('B0DK81SCG5'), cta: 'See on Amazon', why: 'Full-body harness with handles to help a dog stand, climb and get in the car.' },
    rearharness: { name: 'Walkin’ Buddy Up rear harness', tag: 'Amazon', href: amz('B0BVBV1LB9'), cta: 'See on Amazon', why: 'Rear-end support for weak back legs.' },
    ruffwear: { name: 'Ruffwear Front Range harness', tag: 'Amazon', href: amz('B0CLB563DB'), cta: 'See on Amazon', why: 'A padded everyday harness with a handle for quick help.' },
    toegrips: { name: 'Dr. Buzby’s ToeGrips', tag: 'Amazon', href: amz('B00GWHISI6'), cta: 'See on Amazon', why: 'Grips that slip over the nails for traction on slippery floors.' },
    ramp: { name: 'PetSafe Happy Ride telescoping ramp', tag: 'Amazon', href: amz('B00YYL14FG'), cta: 'See on Amazon', why: 'A compact ramp for getting in and out of the car.' },
    stairs: { name: 'PetSafe CozyUp folding stairs', tag: 'Amazon', href: amz('B084SXF9Y8'), cta: 'See on Amazon', why: 'Folding steps up to the bed or couch.' },
    foamstairs: { name: 'EHEYCIGA 4-step foam stairs', tag: 'Amazon', href: amz('B0BDLND6ZB'), cta: 'See on Amazon', why: 'Soft foam steps for small and senior dogs.' },
    orthobed: { name: 'EHEYCIGA orthopedic bed, XL', tag: 'Amazon', href: amz('B0BP1J88BM'), cta: 'See on Amazon', why: 'Supportive foam bed for big or achy dogs.' },
    furhaven: { name: 'Furhaven orthopedic cushion bed', tag: 'Amazon', href: amz('B0F9H9433S'), cta: 'See on Amazon', why: 'Orthopedic cushion bed, jumbo size.' }
  };
  window.FPLB_OFFERS = OFFERS;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function track(o) { try { (window.dataLayer = window.dataLayer || []).push(o); } catch (e) {} }
  var Q = new URLSearchParams(location.search);
  var SID = Q.get('sid') || '';
  function withSid(href, placement) {
    var pl = encodeURIComponent((placement || 'site') + '-' + (location.pathname.replace(/\//g, '') || 'home'));
    if (href.indexOf('afflat') > -1) return href + '&s2=' + pl + (SID ? '&s3=' + encodeURIComponent(SID) : '');
    if (/jdoqocy|kqzyfj|dpbolvw|anrdoezrs|tkqlhce/.test(href)) return href + (href.indexOf('?') > -1 ? '&' : '?') + 'sid=' + pl + (SID ? '-' + encodeURIComponent(SID) : '');
    if (SID && href.indexOf('awin1.com') > -1) return href.replace(/clickref=([^&]*)/, function (_, r) { return 'clickref=' + r + '-' + encodeURIComponent(SID); });
    return href;
  }

  // Big offer card (hero pick) and small product row
  window.FPLB_offerCard = function (id, reason, placement) {
    var o = OFFERS[id]; if (!o) return '';
    return '<article class="t-offer">' + (o.img ? '<img src="' + o.img + '" alt="" loading="lazy">' : '') +
      '<div class="t-offer-body"><p class="t-tag">' + esc(o.tag) + (o.badge ? ' <span class="t-badge">' + esc(o.badge) + '</span>' : '') + '</p>' +
      '<h3>' + esc(o.name) + '</h3>' + (reason ? '<p class="t-reason">' + reason + '</p>' : '') + '<p>' + esc(o.why) + '</p>' +
      '<a class="btn btn-gold t-go" href="' + esc(withSid(o.href, placement || 'result')) + '" target="_blank" rel="sponsored noopener" data-offer="' + id + '"' + (o.mb ? ' data-mb-offer="' + o.mb + '"' : '') + ' data-placement="' + (placement || 'result') + '">' + esc(o.cta) + ' →</a></div></article>';
  };
  window.FPLB_productRow = function (ids, title) {
    return '<div class="t-products">' + (title ? '<h4>' + esc(title) + '</h4>' : '') + '<ul>' + ids.map(function (id) {
      var o = OFFERS[id]; return '<li><a href="' + esc(withSid(o.href, 'row')) + '" target="_blank" rel="sponsored noopener" data-offer="' + id + '" data-placement="row"><strong>' + esc(o.name) + '</strong><span>' + esc(o.why) + '</span><em>' + esc(o.tag === 'Amazon' ? 'Amazon' : o.cta) + ' →</em></a></li>';
    }).join('') + '</ul></div>';
  };

  // ---- Quiz engine ----
  function run(cfg) {
    var root = document.getElementById('quiz'); if (!root) return;
    var answers = {}, step = 0, started = false;
    cfg.questions.forEach(function (q) { var v = Q.get(q.id); if (v && q.options.some(function (o) { return String(o.v) === v; })) answers[q.id] = v; });
    var pre = Object.keys(answers).length;
    if (pre) track({ event: 'quiz_deeplink', quiz: cfg.id, answers: JSON.stringify(answers) });

    function next() { while (step < cfg.questions.length && answers[cfg.questions[step].id] != null) step++; }
    function render() {
      next();
      if (step >= cfg.questions.length) return result();
      var q = cfg.questions[step], n = cfg.questions.length;
      root.innerHTML = '<div class="t-progress" aria-hidden="true"><span style="width:' + Math.round(step / n * 100) + '%"></span></div>' +
        '<p class="t-step">Question ' + (step + 1) + ' of ' + n + '</p><h3 class="t-q">' + esc(q.q) + '</h3>' + (q.help ? '<p class="t-help">' + esc(q.help) + '</p>' : '') +
        '<div class="t-opts t-cols-' + (q.cols || (q.options.length > 4 ? 3 : 2)) + '">' + q.options.map(function (o) {
          return '<button type="button" class="t-opt" data-v="' + esc(o.v) + '"><span class="t-ic" aria-hidden="true">' + (o.icon || '') + '</span><span class="t-l">' + esc(o.label) + '</span>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</button>';
        }).join('') + '</div>' + (step > 0 ? '<button type="button" class="t-back">← Back</button>' : '');
      Array.prototype.forEach.call(root.querySelectorAll('.t-opt'), function (b) {
        b.addEventListener('click', function () {
          if (!started) { started = true; track({ event: 'quiz_start', quiz: cfg.id }); }
          answers[q.id] = b.getAttribute('data-v'); track({ event: 'quiz_answer', quiz: cfg.id, question: q.id, answer: answers[q.id] });
          step++; render(); root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
      var back = root.querySelector('.t-back');
      if (back) back.addEventListener('click', function () { step--; delete answers[cfg.questions[step].id]; render(); });
    }
    function result() {
      var r = cfg.result(answers);
      track({ event: 'quiz_result', quiz: cfg.id, answers: JSON.stringify(answers), pick: r.pick || '' });
      root.innerHTML = '<div class="t-progress" aria-hidden="true"><span style="width:100%"></span></div>' + r.html +
        '<p class="t-again"><button type="button" class="t-restart">↻ Start over</button> · <button type="button" class="t-share">Share this quiz</button></p>';
      root.querySelector('.t-restart').addEventListener('click', function () { answers = {}; step = 0; history.replaceState(null, '', location.pathname + location.hash); render(); });
      root.querySelector('.t-share').addEventListener('click', function () {
        var url = location.origin + location.pathname;
        if (navigator.share) { navigator.share({ title: document.title, url: url }).catch(function () {}); }
        else if (navigator.clipboard) { navigator.clipboard.writeText(url); this.textContent = 'Link copied'; }
        track({ event: 'quiz_share', quiz: cfg.id });
      });
      Array.prototype.forEach.call(root.querySelectorAll('[data-offer]'), function (a) {
        a.addEventListener('click', function () { track({ event: 'affiliate_click', offer: a.getAttribute('data-offer'), quiz: cfg.id, placement: a.getAttribute('data-placement'), href: a.href }); });
      });
      if (r.after) r.after(root);
    }
    render();
  }

  // Count every affiliate click on the page (static links too) and pass email sid into Awin clickrefs
  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('a[href*="awin1.com"], a[href*="afflat"], a[href*="jdoqocy"], a[href*="kqzyfj"], a[href*="dpbolvw"]'), function (a) {
      if (!a.closest('#quiz')) a.href = withSid(a.getAttribute('href'), a.getAttribute('data-placement') || 'static'); });
    Array.prototype.forEach.call(document.querySelectorAll('a[rel~="sponsored"]:not([data-offer])'), function (a) {
      a.addEventListener('click', function () { track({ event: 'affiliate_click', offer: a.getAttribute('data-mb-offer') || (a.textContent || '').trim().slice(0, 60), placement: 'static', href: a.href }); });
    });
    if (window.FPLB_QUIZ) run(window.FPLB_QUIZ);
    // Cyber Monday countdown, if present
    var cd = document.getElementById('cd'); if (cd) {
      var end = Date.parse('2026-12-01T07:59:59Z');
      var tick = function () { var s = Math.max(0, Math.floor((end - Date.now()) / 1000)); if (!s) { cd.textContent = 'Holiday deals have ended'; return; }
        var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); cd.textContent = (d ? d + 'd ' : '') + h + 'h ' + m + 'm left'; };
      tick(); setInterval(tick, 30000);
    }
    // Deal filter deep link (?deal=food|toys|calm)
    var d = Q.get('deal'); if (d) { var card = document.querySelector('.deal[data-cat="' + d + '"]'); if (card) { card.classList.add('is-pick'); if (!location.hash) card.scrollIntoView(); } }
  });
})();
