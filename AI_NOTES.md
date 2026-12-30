# AI build notes — read this before editing

`README.md` is the owner-facing doc (Dutch). Cleaned up 2026-12-30: everything the live site did not use was
removed (adjustable bag advice, `?tune` panel, 90 mm storm tiles, LIWO worker). It is in git history before that.

## Settled decisions (don't "fix back")

- Dutch only. Not for sale yet: the cart is a trial, no payment. € 9,99 per bag. Black has handles, white has none.
- Tone: calm and honest. No invented product figures or testimonials.
- Plain HTML/CSS/JS, no build step. Pages must also work when opened from disk (`file://`).
- The repo is public: never write tokens, account IDs or keys to any file.

## Hosting

Cloudflare Worker `waterwal-website` (`wrangler.jsonc`). A push to `main` deploys through Workers Builds.
Static files are served first; only unmatched URLs reach `worker/index.js` (`POST /api/wachtlijst` → Brevo).
`.assetsignore` is an allow-list: a new top-level file or folder is offline until added there.
Cloudflare serves `/contact.html` as `/contact`; relative `.html` links keep working.
Limits: 20,000 files per deploy and 25 MiB per file.

## Address check (`assets/js/main.js`)

1. PDOK Locatieserver `suggest` → `lookup`/`free` gives `adresseerbaarobject_id`, postcode and coordinates.
2. Utrecht area: `assets/data/adressen/<pc4>.js`, loaded as a `<script>` (works from disk), calls
   `WATERWAL_ADRES(pc4, {vboId: "k70,k90,d70,d90,f,kind,wet70,wet90"})`. The site only reads the 70 mm fields.
   k = FCAB class 1..7 (`KLASSEN` in config.js), d = p99 water depth against the facade in cm,
   f = 1 when k70 is FCAB's own value, kind = building type, wet = number of wet facade sides.
3. Elsewhere: BAG WFS for the building id, then the FCAB WMS of the Klimaateffectatlas (building score only).
4. `renderVerdict` / `renderHeadline` show the result. `renderHomeAdvice` estimates the doors, 5 bags per door.
5. Map: Leaflet, loaded after the first check. Own tiles `assets/tiles/regen70-utrecht` (water) and
   `gebouwen70-utrecht` (FCAB colours), z13-16.

Data pipeline: `tools/hevige-regen/`, raw data in Desktop/wateroverlast (outside the repo):
`fetch_bag.py` → `extract_fcab.py` → `pand_stats.py --buffer 0.5` → `build_adressen.py` → `build_profiles.py`.
Tiles: `make_tiles.py` and `make_fcab_tiles.py`. `calibrate_fcab.py` documents the 0.5 m ring.

## CSS

`tokens.css` (design tokens) → `styles.css` (base) → `shop.css`, `store.css`, `watercheck.css`, `service.css`,
`header.css`, `kijktips.css`. Later files override earlier ones, so keep the order. Bump `?v=` after a change.

## Testing

`npx wrangler dev` serves the site as Cloudflare does. `index.html?adres=Domplein 29 Utrecht` runs a check.
