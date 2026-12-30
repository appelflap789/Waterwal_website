/* Contactformulier: opent het mailprogramma van de bezoeker met het bericht erin. */
(function () {
  const form = document.getElementById('contactForm');
  const msg = document.getElementById('contactMsg');
  const f = form.elements;

  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = f.name.value.trim(), email = f.email.value.trim(), message = f.message.value.trim();
    const checks = [
      [f.name, !name, 'Vul je naam in.'],
      [f.email, !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'Vul een geldig e-mailadres in.'],
      [f.message, !message, 'Schrijf een bericht.'],
    ];
    checks.forEach(([field, bad]) => {
      field.parentNode.classList.toggle('is-error', bad);
      field.setAttribute('aria-invalid', bad);
    });
    const wrong = checks.find(check => check[1]);
    if (wrong) { msg.textContent = wrong[2]; wrong[0].focus(); return; }

    msg.textContent = 'Klik in je mailprogramma op ‘Verzenden’. Opent er niets? Mail ons via info@waterwal.nl.';
    const body = (message + '\n\n' + name + '\n' + email).replace(/\r?\n/g, '\r\n');
    location.href = 'mailto:info@waterwal.nl?subject=' + encodeURIComponent('Bericht via waterwal.nl') + '&body=' + encodeURIComponent(body);
  });
})();
