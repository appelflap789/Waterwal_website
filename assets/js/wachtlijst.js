(function () {
  'use strict';
  const C = window.WATERWAL;
  const $ = selector => document.querySelector(selector);
  function fetchJSON(url, opts, timeoutMs) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 15000);
    opts = opts || {};
    opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      clearTimeout(timer);
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) { var e = new Error(body.error || ('HTTP ' + res.status)); e.status = res.status; e.body = body; throw e; }
        return body;
      });
    }, function (err) { clearTimeout(timer); throw err; });
  }
  /* ───────── 8. wachtlijst ───────── */
  var waitForm = $('#waitForm');
  var waitMsg = $('#waitMsg');
  function showWaitDone(title, text) {
    waitForm.hidden = true;
    $('#waitDoneTitle').textContent = title;
    $('#waitDoneText').textContent = text;
    $('#waitDone').hidden = false;
  }

  waitForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('#email');
    var consent = $('#consent');
    var wbtn = $('#waitBtn');
    var okMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
    email.parentNode.classList.toggle('is-error', !okMail);
    consent.parentNode.classList.toggle('is-error', okMail && !consent.checked);
    if (!okMail) { waitMsg.textContent = 'Vul een geldig e-mailadres in.'; email.focus(); return; }
    if (!consent.checked) { waitMsg.textContent = 'Vink aan dat we je mogen mailen.'; consent.focus(); return; }
    waitMsg.textContent = '';

    var payload = { email: email.value.trim(), consent: true, website: waitForm.elements.website.value };
    wbtn.classList.add('is-loading'); wbtn.disabled = true;
    fetchJSON(C.WORKER_URL + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, 15000).then(function (res) {
      if (res.doi) showWaitDone('Bijna klaar.', 'Klik op de link in de mail die we je net stuurden. Daarna sta je op de wachtlijst.');
      else showWaitDone('Je staat erop.', 'We mailen je zodra de verkoop start.');
    }).catch(function (err) {
      if (err && err.body && err.body.error === 'not_configured') waitMsg.textContent = 'De wachtlijst staat nog niet aan. Probeer het later nog eens.';
      else if (err && err.status === 400) waitMsg.textContent = 'Dat e-mailadres lijkt niet te kloppen. Kijk het nog even na.';
      else waitMsg.textContent = 'Inschrijven lukt nu niet. Probeer het zo nog eens.';
    }).then(function () { wbtn.classList.remove('is-loading'); wbtn.disabled = false; });
  });

  if (new URLSearchParams(location.search).get('bevestigd')) {
    showWaitDone('Je inschrijving is bevestigd.', 'We mailen je zodra de verkoop start.');
  }
})();
