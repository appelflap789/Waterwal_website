/* Contactformulier. Zie CONTACT_DIRECT in config.js. */
(function () {
  var C = window.WATERWAL;
  var form = document.getElementById('contactForm');
  var msg = document.getElementById('contactMsg');
  var btn = document.getElementById('contactBtn');
  var done = document.getElementById('contactDone');
  var f = form.elements;
  var label = btn.querySelector('.btn__label');
  if (!C.CONTACT_DIRECT) label.textContent = 'Open in je mailprogramma';

  function mailUrl(d) {
    return 'mailto:info@waterwal.nl?subject=' + encodeURIComponent(d.subject) +
      '&body=' + encodeURIComponent((d.message + '\n\n' + d.name + '\n' + d.email).replace(/\r?\n/g, '\r\n'));
  }

  function invalid(field, bad) {
    field.parentNode.classList.toggle('is-error', bad);
    field.setAttribute('aria-invalid', bad ? 'true' : 'false');
    return bad;
  }

  function say(text, link) {
    msg.textContent = text;
    if (!link) return;
    var a = document.createElement('a');
    a.href = link;
    a.textContent = 'Mail je bericht';
    msg.append(' ', a);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = {
      name: f.name.value.trim(), email: f.email.value.trim(), subject: f.subject.value,
      message: f.message.value.trim(), website: f.website.value
    };
    var checks = [
      [f.name, !d.name, 'Vul je naam in.'],
      [f.email, !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email), 'Vul een geldig e-mailadres in.'],
      [f.message, !d.message, 'Schrijf een bericht.']
    ];
    var wrong = checks.filter(function (c) { return invalid(c[0], c[1]); });
    if (wrong.length) { say(wrong[0][2]); wrong[0][0].focus(); return; }

    if (!C.CONTACT_DIRECT) {
      say('Je mailprogramma opent met je bericht. Verstuur het daar. Opent er niets? Mail dan zelf naar info@waterwal.nl.');
      location.href = mailUrl(d);
      return;
    }

    say('');
    btn.classList.add('is-loading'); btn.disabled = true;
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 15000);
    fetch(C.WORKER_URL + '/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), signal: ctrl.signal
    }).then(function (res) {
      if (!res.ok) throw new Error(res.status);
      form.hidden = true; done.hidden = false; done.focus();
    }).catch(function () {
      say('Versturen is niet gelukt. Je tekst staat er nog.', mailUrl(d));
    }).then(function () {
      clearTimeout(timer); btn.classList.remove('is-loading'); btn.disabled = false;
    });
  });
})();
