# Waterwal — website

Nederlandstalige site voor Waterwal-zakken (waterabsorberende zakken zonder zand). Een bezoeker vult een
adres in, ziet hoe hoog het water bij extreme regen tegen de gevel komt en krijgt een zakkenadvies.

Live op **https://waterwal.nl**, via Cloudflare. Geen build-stap: elke push naar `main` staat vanzelf live.

```
index.html            startpagina met de adrescheck
waterproducten.html   productoverzicht
zakken.html           productpagina en proefwinkelwagen (nog geen betaling)
contact.html          contactformulier (opent het mailprogramma van de bezoeker)
wachtlijst.html       aanmelden voor de verkoopstart
privacy.html          privacyverklaring
assets/js/config.js   instellingen van de adrescheck en kaart
worker/index.js       verwerkt aanmeldingen voor de wachtlijst
wrangler.jsonc        instellingen voor Cloudflare
.assetsignore         bepaalt welke bestanden online komen
tools/                scripts die de adresdata en kaarttegels maken
```

Bestanden buiten `*.html`, `favicon.ico` en `assets/` komen niet online. Meer techniek staat in `AI_NOTES.md`.

## Waar de data vandaan komt

| Wat | Bron |
|---|---|
| Adres zoeken, gebouwen, achtergrondkaart | PDOK en Kadaster (BAG) |
| Waterdiepte bij 70 mm regen in een uur | Klimaateffectatlas, 2026 (CC BY 4.0) |

## Nog te doen

1. **Wachtlijst aanzetten.** Tot dan ziet een bezoeker "De wachtlijst staat nog niet aan". Maak in Brevo een
   lijst en zet daarna in deze map de gegevens klaar (nooit in een bestand, deze repo is openbaar):
   ```
   npx wrangler secret put BREVO_API_KEY
   npx wrangler secret put BREVO_LIST_ID
   npx wrangler secret put BREVO_DOI_TEMPLATE_ID   # optioneel: bevestigingsmail
   ```
2. **E-mail.** Mailbox `info@waterwal.nl` aanmaken bij Google Workspace.
3. **Bedrijfsgegevens aanvullen.** Btw-id en telefoonnummer. Naam bij de KvK en vestigingsadres staan er op
   verzoek van de eigenaar niet op (30 december 2026).
4. **`CNAME` verwijderen** zodra GitHub Pages uit staat. Cloudflare gebruikt dat bestand niet.

## Aannames in de teksten

- "Ongeveer 300 kilo zand" voor 20 zandzakken gaat uit van 15 kilo per gevulde zandzak.
- "Past op een plank of onder het bed" is afgeleid van de foto van het vacuümpak, niet gemeten.
- Het advies bij zout water (vooraf laten opzwellen met kraanwater) staat niet in de specificaties. Nagaan.
- Er staan geen testimonials op de site. Voeg ze pas toe als ze echt zijn.
