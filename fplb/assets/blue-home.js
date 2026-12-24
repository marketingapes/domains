/* Blue's homepage: full-screen button and one event when someone taps to write to us. */
(function () {
  var d = document, root = d.documentElement, full = d.getElementById('full');
  if (full && root.requestFullscreen && d.fullscreenEnabled) {
    full.hidden = false;
    full.addEventListener('click', function () { d.fullscreenElement ? d.exitFullscreen() : root.requestFullscreen(); });
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-ask]');
    if (!a) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'blue_leg_contact_tap', placement: a.getAttribute('data-ask') });
  });
})();
