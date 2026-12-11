/* Browser-only, fictional campaign walkthrough. No provider calls, telemetry or storage. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var titles = ['Page', 'Ads', 'Sofia', 'Intake', 'Perspective'];
  var state = { firm: 'Your Firm', practice: 'Car and truck accidents', region: 'CA', step: 0, booked: true };
  function el(tag, cls, text) {
    var element = document.createElement(tag);
    if (cls) element.className = cls;
    if (text != null) element.textContent = text;
    return element;
  }
  function pairs(rows) {
    var dl = el('dl', 'receipt');
    rows.forEach(function (entry) {
      dl.appendChild(el('dt', '', entry[0]));
      dl.appendChild(el('dd', '', entry[1]));
    });
    return dl;
  }
  function summary(view, title, copy) {
    view.appendChild(el('h2', '', title));
    view.appendChild(el('p', 'explain', copy));
  }
  var steps = [
    function (view) {
      summary(view, state.practice + ' in ' + state.region, 'Start with a page that makes the next step clear. This is what the person would see.');
      var preview = el('div', 'mock');
      preview.appendChild(el('p', 'kick', state.firm + ' · sample landing page'));
      preview.appendChild(el('h3', '', 'Talk to our team about what happened.'));
      preview.appendChild(el('span', 'fake', 'Request a consultation'));
      view.appendChild(preview);
    },
    function (view) {
      summary(view, 'See the ad before it runs.', 'This sample creative points to the page you just saw. No ad account or budget is connected.');
      var preview = el('div', 'mock ad');
      preview.appendChild(el('p', 'kick', state.firm + ' · sample ad'));
      preview.appendChild(el('h3', '', 'Have questions about ' + state.practice.toLowerCase() + '?'));
      preview.appendChild(el('p', '', 'Tell us what happened. Our team can let you know the next step.'));
      preview.appendChild(el('span', 'fake', 'Learn more'));
      view.appendChild(preview);
    },
    function (view) {
      summary(view, 'Sofia follows up.', 'After the person asks to be contacted, Sofia can confirm the request and offer a time with the firm.');
      view.appendChild(el('blockquote', 'mock', 'Hi, I’m Sofia, the automated scheduling assistant for ' + state.firm + '. You asked us to follow up about a consultation. Would you like me to find a time?'));
      view.appendChild(el('p', 'fine', 'Example conversation only. No call or text was sent.'));
    },
    function (view) {
      summary(view, 'Show what happened at intake.', 'A contact attempt and a booked consultation are different outcomes. Pick either one and see how the record changes.');
      var field = el('fieldset', 'mock choices');
      field.appendChild(el('legend', '', 'Simulate an outcome'));
      [['booked', 'Consult booked', 'The person chose a time.'], ['pending', 'Follow-up needed', 'Contact attempted. No appointment.']].forEach(function (row) {
        var label = el('label', 'choice'), input = el('input'), copy = el('span');
        input.type = 'radio'; input.name = 'sampleOutcome'; input.value = row[0];
        input.checked = state.booked === (row[0] === 'booked');
        input.addEventListener('change', function () { state.booked = this.value === 'booked'; });
        copy.appendChild(el('strong', '', row[1])); copy.appendChild(el('small', '', row[2]));
        label.appendChild(input); label.appendChild(copy); field.appendChild(label);
      });
      view.appendChild(field);
    },
    function (view) {
      summary(view, 'Perspective: ' + state.firm, 'The record ties the original campaign to what happened next. It doesn’t turn an unanswered call into a booking.');
      view.appendChild(el('span', 'outcome ' + (state.booked ? 'booked' : 'pending'), state.booked ? 'Consult booked · sample' : 'Follow-up needed · sample'));
      view.appendChild(pairs([
        ['Inquiry', 'DEMO-001 · Fictional person'],
        ['Campaign', state.practice + ' · ' + state.region],
        ['Source', 'Sample ad → sample landing page'],
        ['Sofia', state.booked ? 'Reached · time selected' : 'Contact attempted · no answer'],
        ['Calendar', state.booked ? 'Sample receipt DEMO-BOOK-001' : 'No appointment recorded'],
        ['Next step', state.booked ? 'Firm conducts the consultation' : 'Review the follow-up queue']
      ]));
    }
  ];
  function go(n) {
    state.step = n;
    Array.from($('demoSteps').children).forEach(function (li, i) {
      li.classList.toggle('done', i < n);
      if (i === n) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    var view = $('screen');
    view.textContent = '';
    steps[n](view);
    $('stageLabel').textContent = titles[n] + ' · Simulation';
    $('scrNo').textContent = (n + 1) + ' / ' + steps.length;
    $('demoBack').disabled = n === 0;
    $('demoNext').textContent = n === 4 ? 'Replay demo' : n === 3 ? 'See Perspective' : 'Next step';
    if (n === 4) $('fitWrap').hidden = false;
  }
  var form = $('setupForm');
  form.addEventListener('submit', function (evt) {
    evt.preventDefault();
    state.firm = $('dFirm').value.trim().slice(0, 80) || 'Your Firm';
    var practice = $('dPractice');
    state.practice = practice.options[practice.selectedIndex].text;
    state.region = $('dState').value.trim().toUpperCase() || 'CA';
    state.booked = true;
    $('fitWrap').hidden = true;
    $('fitNote').hidden = true;
    $('stageWrap').hidden = false;
    go(0);
    var art = $('pressScene'), board = $('engineConsole');
    board.hidden = false;
    art.classList.remove('is-pressing');
    board.classList.remove('is-running');
    // Flush style once so a second Enter press replays both effects.
    void board.offsetWidth;
    art.classList.add('is-pressing');
    board.classList.add('is-running');
    // Hold the scene in view so the viewer sees the key press before the reveal.
    window.clearTimeout(state.revealTimer);
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) board.focus();
    else state.revealTimer = window.setTimeout(function () {
      if (document.activeElement === form.querySelector('button') || form.contains(document.activeElement) ||
          document.activeElement === document.body) board.focus();
    }, 500);
  });
  $('showWorkflow').addEventListener('click', function () { $('stageWrap').focus(); });
  $('demoNext').addEventListener('click', function () {
    if (state.step === 4) {
      state.booked = true;
      $('fitWrap').hidden = true;
      $('fitNote').hidden = true;
      go(0);
    } else go(state.step + 1);
  });
  $('demoBack').addEventListener('click', function () { if (state.step > 0) go(state.step - 1); });
  $('controls').hidden = false;
  $('qualForm').addEventListener('submit', function (evt) {
    evt.preventDefault();
    var f = this.elements;
    var lines = [];
    if (f.speed.value === 'next_day' || f.speed.value === 'unsure') lines.push('Start by measuring time to first contact before spending more.');
    else if (f.speed.value === 'same_day') lines.push('Same-day contact can mean five minutes or five hours. Record the actual time and compare reach rates.');
    else lines.push('You’re already following up within the hour. Check how often that becomes a conversation or a booked intake.');
    lines.push(f.ads.value === 'yes' ? 'Trace an existing campaign to booked consults before increasing spend.' : 'Start with one practice area and one market so you can see where inquiries stop.');
    if (f.budget.value === 'under_1500') lines.push('Use existing traffic to test the intake handoff before committing more media budget.');
    var result = $('fitNote'); result.textContent = '';
    result.appendChild(el('strong', '', 'Your next move'));
    lines.forEach(function (line) { result.appendChild(el('p', '', line)); });
    result.hidden = false;
  });
})();
