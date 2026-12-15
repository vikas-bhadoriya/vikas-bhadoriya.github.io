# Site maintenance guide

Static HTML/CSS/JS on GitHub Pages. No build step and no dependencies at runtime.

## Where things live

| What | File | Notes |
|---|---|---|
| All styling | `assets/css/site.css` | One global stylesheet. Colours, type, radii, shadows and spacing are **tokens in section 1 (`:root`)**. Change them there and every page follows. Pages contain no `<style>` blocks and no `style=""` attributes. |
| All behaviour | `assets/js/site.js` | Header, tabbed mega menu, mobile drawer, scroll reveal, work filters, booking timezone, contact form. Each module runs only if its markup is on the page. |
| Header, mega menu, drawer, footer, `<head>` tags | `tools/sync.js` | Generated from the `SITE`, `NAV`, `SERVICES`, `STOCK` and `MEDIA` data at the top of the file. |
| Page content | the `.html` files | Everything inside `<main>` is yours to edit by hand. |
| Images | `assets/img/` | `work/` = portfolio screenshots (WebP, 640 + 1280 wide), `stock/` = Unsplash photos (WebP, 800 + 1600), `og-default.jpg` = social share image. |

## Common tasks

**Change a colour or font:** edit the token in `site.css` section 1. Don't hard-code colours elsewhere.

**Add or rename a service:**
1. Create `services/service-<slug>.html` (copy an existing service page).
2. Add a row to the right category in `SERVICES` in `tools/sync.js` (`[label, 'service-<slug>', 'one-line description']`), and a photo key in `MEDIA` if you want a banner.
3. Run `node tools/sync.js`. The mega menu tab, mobile accordion, footer, canonical URL, Open Graph tags and banner are all generated.

**Add a page:** create the `.html` with a `<title>`, `<meta name="description">` and a `<main id="main">`, then run `node tools/sync.js`. It inserts the shared head, header and footer between `<!-- site:… -->` markers. Don't edit inside those markers by hand, because the next sync overwrites them.

**Check that everything is in sync** (e.g. before pushing): `node tools/sync.js --check`. Exits 1 if any page is stale.

**Spacing utilities** (instead of inline styles): `u-mt-xs/s/m/l/xl`, `u-mb-m`, `u-pt-0`, `u-pl-0`, `u-muted`, `u-mono`, `u-note`, `u-mw-44`. They're listed in `site.css` section 11.

## Contact form

`contact.html` posts JSON to the URL in the form's `data-endpoint` attribute (`https://picksvg.com/wp-json/leads/v1/submit`). The page holds no secrets. Client-side, `site.js` adds:

- a honeypot field and a 3-second minimum fill time (bots are answered with a fake success)
- length caps and email/URL format checks, shown as inline errors
- a 60-second per-browser cool-down
- `credentials: 'omit'`, `referrerPolicy: 'no-referrer'` and a 15-second timeout

These only stop casual abuse. **The WordPress endpoint must also validate, sanitise and rate-limit on the server**, and should send `Access-Control-Allow-Origin: https://vikas-bhadoriya.github.io` rather than `*`.

## Photo credits (Unsplash License, self-hosted)

- `stock/workspace`: Dillon Shook, https://unsplash.com/photos/mY3_bvR74fI
- `stock/code`: Gabriel Heinzer, https://unsplash.com/photos/g5jpH62pwes
- `stock/collaboration`: Marvin Meyer, https://unsplash.com/photos/SYTO3xs06fU
- `stock/analytics`: Luke Chesser, https://unsplash.com/photos/JKUTrJ4vK00
- `stock/ecommerce`: rupixen, https://unsplash.com/photos/Q59HmzK38eQ
- `stock/wireframes`: Compagnons, https://unsplash.com/photos/4UGmm3WRUoQ

Attribution isn't required by the licence. Service-page banners carry a small caption anyway.
