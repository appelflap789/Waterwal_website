/* Wachtlijst: stuurt het e-mailadres naar /api/wachtlijst (zie worker/index.js). */
(function () {
  const $ = id => document.getElementById(id);
  const form = $('waitForm'), msg = $('waitMsg'), email = $('email'), consent = $('consent'), btn = $('waitBtn');

  function showDone(title, text) {
    form.hidden = true;
    $('waitDoneTitle').textContent = title;
    $('waitDoneText').textContent = text;
    $('waitDone').hidden = false;
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const address = email.value.trim();
    const okMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address);
    email.parentNode.classList.toggle('is-error', !okMail);
    consent.parentNode.classList.toggle('is-error', okMail && !consent.checked);
    if (!okMail) { msg.textContent = 'Vul een geldig e-mailadres in.'; email.focus(); return; }
    if (!consent.checked) { msg.textContent = 'Vink aan dat we je mogen mailen.'; consent.focus(); return; }
    msg.textContent = '';
    btn.classList.add('is-loading'); btn.disabled = true;
    try {
      const res = await fetch('/api/wachtlijst', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ email: address, consent: true, website: form.elements.website.value }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.doi) showDone('Bijna klaar.', 'Klik op de link in de mail die we je net stuurden. Daarna sta je op de wachtlijst.');
      else if (res.ok && data.ok) showDone('Je staat erop.', 'We mailen je zodra de verkoop start.');
      else if (data.error === 'not_configured') msg.textContent = 'De wachtlijst staat nog niet aan. Probeer het later nog eens.';
      else if (res.status === 400) msg.textContent = 'Dat e-mailadres lijkt niet te kloppen. Kijk het nog even na.';
      else msg.textContent = 'Inschrijven lukt nu niet. Probeer het zo nog eens.';
    } catch {
      msg.textContent = 'Inschrijven lukt nu niet. Probeer het zo nog eens.';
    }
    btn.classList.remove('is-loading'); btn.disabled = false;
  });

  if (new URLSearchParams(location.search).has('bevestigd')) {
    showDone('Je inschrijving is bevestigd.', 'We mailen je zodra de verkoop start.');
  }
})();
