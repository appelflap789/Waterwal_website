/* Waterwal — instellingen. Alles wat je zonder programmeren wilt aanpassen staat hier. */
window.WATERWAL = {
  // ── Data: alleen de Klimaateffectatlas "waterdiepte bij hevige neerslag" ─────
  // Gemaakt met tools/hevige-regen/ (zie AI_NOTES.md). Per postcodegebied één .js-bestand,
  // zodat de site ook werkt als je index.html direct van je schijf opent.
  ADRES_URL: 'assets/data/adressen/{pc4}.js',

  // FCAB-klassen (omgevingsscore wateroverlast): waterdiepte tegen de gevel, kleuren uit de .sld.
  KLASSEN: {
    1: { name: 'Onbekend',   range: 'geen gegevens',   color: '#b2b2b2', level: 'onbekend' },
    2: { name: 'Geen',       range: '0 tot 2 cm',      color: '#ffffff', level: 'geen' },
    3: { name: 'Zeer laag',  range: '2 tot 10 cm',     color: '#ffbebe', level: 'zeerlaag' },
    4: { name: 'Laag',       range: '10 tot 15 cm',    color: '#ff7f7f', level: 'laag' },
    5: { name: 'Middel',     range: '15 tot 20 cm',    color: '#ff0000', level: 'middel' },
    6: { name: 'Hoog',       range: '20 tot 30 cm',    color: '#700000', level: 'hoog' },
    7: { name: 'Zeer hoog',  range: 'meer dan 30 cm',  color: '#280000', level: 'zeerhoog' },
  },
  // Waterdiepte op straat (kaartlaag), kleuren uit de .sld van de waterdieptekaart.
  WATER_LEGEND: [
    { label: '2–10 cm', color: '#b6edf0' }, { label: '10–15 cm', color: '#74b4e8' },
    { label: '15–20 cm', color: '#1f83e0' }, { label: '20–30 cm', color: '#1d44b8' },
    { label: 'meer dan 30 cm', color: '#002673' },
  ],
  // Eigen kaarttegels voor een bui van 70 mm in een uur.
  TILES: { water: 'assets/tiles/regen70-utrecht/{z}/{x}/{y}.png', gebouwen: 'assets/tiles/gebouwen70-utrecht/{z}/{x}/{y}.png',
    minNative: 13, maxNative: 16, bounds: [[51.98265, 4.93942], [52.18179, 5.24656]] },

  // Kaart en adres zoeken (PDOK). Deze bepalen niets aan de uitkomst, alleen waar je adres ligt.
  BASEMAP: 'https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/grijs/EPSG:3857/{z}/{x}/{y}.png',
  PDOK_SEARCH: 'https://api.pdok.nl/bzk/locatieserver/search/v3_1',
};
