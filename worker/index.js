/* Cloudflare Worker van waterwal.nl. Cloudflare toont eerst de gewone bestanden van de site;
   alleen wat geen bestand is komt hier terecht: POST /api/wachtlijst -> Brevo.

   Zet geheimen nooit in dit bestand (de repo is openbaar), maar met `npx wrangler secret put <NAAM>`:
     BREVO_API_KEY, BREVO_LIST_ID    verplicht; zonder deze staat de wachtlijst uit
     BREVO_DOI_TEMPLATE_ID           optioneel: bevestigingsmail (double opt-in) */

const json = (body, status = 200) => Response.json(body, { status });

async function subscribe(request, env, origin) {
  if (request.headers.get('Origin') !== origin) return json({ error: 'origin niet toegestaan' }, 403);
  if (!env.BREVO_API_KEY || !env.BREVO_LIST_ID) return json({ error: 'not_configured' }, 503);

  const data = await request.json().catch(() => null);
  if (!data) return json({ error: 'ongeldige invoer' }, 400);
  if (data.website) return json({ ok: true }); // honeypot: echte bezoekers laten dit veld leeg

  const email = String(data.email || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'ongeldig e-mailadres' }, 400);
  if (data.consent !== true) return json({ error: 'toestemming ontbreekt' }, 400);

  const list = Number(env.BREVO_LIST_ID);
  const doi = Boolean(env.BREVO_DOI_TEMPLATE_ID);
  try {
    const res = await fetch('https://api.brevo.com/v3/contacts' + (doi ? '/doubleOptinConfirmation' : ''), {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(doi
        ? { email, includeListIds: [list], templateId: Number(env.BREVO_DOI_TEMPLATE_ID), redirectionUrl: origin + '/wachtlijst?bevestigd=1' }
        : { email, listIds: [list], updateEnabled: true }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? json({ ok: true, doi }) : json({ error: 'inschrijven mislukt' }, 502);
  } catch {
    return json({ error: 'mailinglijst niet bereikbaar' }, 502);
  }
}

export default {
  fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    if (pathname === '/api/wachtlijst' && request.method === 'POST') return subscribe(request, env, origin);
    return new Response('Pagina niet gevonden', { status: 404 });
  },
};
