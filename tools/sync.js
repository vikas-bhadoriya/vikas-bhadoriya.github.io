#!/usr/bin/env node
/**
 * tools/sync.js — keeps every page's shared parts identical.
 *
 *   node tools/sync.js          rewrite pages in place
 *   node tools/sync.js --check  report what would change, write nothing (exit 1 if out of date)
 *
 * What it owns (edit HERE, never in the pages):
 *   • SITE / NAV / SERVICES data below  → header, mega menu, mobile drawer, footer
 *   • <head> block between <!-- site:head --> markers (fonts, global CSS/JS, canonical, Open Graph)
 *   • Link hygiene: pretty-URL links that 404 on GitHub Pages, example.com placeholders, rel=noopener
 *   • Inline style="" attributes → global utility classes (see STYLE_TO_CLASS)
 *   • Portfolio <img> → responsive WebP; service-page photo banners (see MEDIA)
 * Page-specific content inside <main> is left alone. Safe to run repeatedly.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');

/* ───────────────────────── DATA ───────────────────────── */
const SITE = {
  url: 'https://vikas-bhadoriya.github.io',
  name: 'Vikas Bhadoriya',
  role: 'WordPress & Elementor',
  email: 'vikas.bh14@gmail.com',
  linkedin: 'https://www.linkedin.com/in/vikasbhadoriya/',
  github: 'https://github.com/vikas-bhadoriya',
  ogImage: '/assets/img/og-default.jpg',
  themeColor: '#FFFFFF',
};

const NAV = [
  { label: 'Services', href: '/services.html', mega: true },
  { label: 'Work', href: '/work.html' },
  { label: 'For agencies', href: '/for-agencies.html' },
  { label: 'About', href: '/about.html' },
  { label: 'Contact', href: '/contact.html' },
];

const ICONS = {
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/>',
  layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',
  bag: '<path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  gauge: '<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 13l4-4"/><circle cx="12" cy="13" r="1.4"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6 8.5-6"/>',
  form: '<path d="M5 4h14v16H5z"/><path d="M8.5 9h7M8.5 13h7M8.5 17h4"/>',
  chev: '<path d="M2 4l3 3 3-3"/>',
};
const icon = (name, vb = 24, sw = 1.7) =>
  `<svg viewBox="0 0 ${vb} ${vb}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

// Service catalogue. `page` is a file in /services or an absolute path.
const SERVICES = [
  { id: 'build', title: 'WordPress development', icon: 'code', desc: 'New builds and custom code — from a business site to a system nothing off the shelf handles.', items: [
    ['WordPress website development', 'service-wordpress-website-development', 'Complete builds your team can edit'],
    ['Custom theme development', 'service-theme-development', 'Written for your site, nothing unused'],
    ['Plugin development', 'service-plugin-development', 'Documented functionality you own'],
    ['Custom PHP development', 'service-custom-php-development', 'Integrations and business logic'],
    ['Gutenberg block development', 'service-gutenberg-block-development', 'Custom blocks for the block editor'],
  ] },
  { id: 'elementor', title: 'Elementor', icon: 'layout', desc: 'My primary build environment. Design files rebuilt to spec, custom widgets in PHP, performance handled properly.', items: [
    ['Figma to Elementor', 'service-figma-to-elementor', 'Your design file rebuilt to spec, not approximated'],
    ['XD, PSD &amp; Sketch to Elementor', 'service-figma-to-elementor', 'The same process from any design file'],
    ['Custom Elementor widgets', 'service-custom-elementor-widgets', 'One PHP widget, not an addon pack'],
  ] },
  { id: 'commerce', title: 'Commerce', icon: 'bag', desc: 'Stores with real requirements — configurable products, verification steps, digital delivery, unusual checkouts.', items: [
    ['WooCommerce store development', 'service-woocommerce-store-development', 'Stores built around how you sell'],
    ['WooCommerce customisation', 'service-woocommerce-store-development', 'Pricing rules, subscriptions, checkout fields'],
    ['Shopify development', '/services.html#shopify', 'Theme customisation and Liquid sections'],
  ] },
  { id: 'care', title: 'Speed, migration & care', icon: 'gauge', desc: 'Work on sites that already exist. Diagnosis first, in writing, before anyone commits to a rebuild.', items: [
    ['Speed optimisation', 'service-speed-optimization', 'Diagnosis first, fixes on staging'],
    ['WordPress migration', 'service-wordpress-migration', 'Host moves without downtime'],
    ['Rescue audit', 'service-rescue-audit', 'Take over an abandoned build'],
    ['Website maintenance', 'service-website-maintenance', 'Tested updates and monitoring'],
  ] },
  { id: 'advanced', title: 'Headless & API', icon: 'layers', desc: 'WordPress as a content backend for a separate frontend, and the custom field and API work that makes it possible.', items: [
    ['Headless WordPress', 'service-headless-wordpress', 'WordPress behind React or Next.js'],
    ['Content modelling &amp; ACF', 'service-headless-wordpress', 'A content model built around your data'],
    ['REST API development', 'service-headless-wordpress', 'Custom endpoints with proper authentication'],
  ] },
];
const svcHref = (p) => (p.startsWith('/') ? p : `/services/${p}.html`);

// Unsplash photos (self-hosted WebP in /assets/img/stock). Free Unsplash License; credit kept in README.
const STOCK = {
  workspace: { alt: 'A tidy desk with a laptop beside a window', by: 'Dillon Shook', w: 1600, h: 2372 },
  code: { alt: 'Source code with syntax highlighting on a dark screen', by: 'Gabriel Heinzer', w: 1600, h: 1200 },
  collaboration: { alt: 'Laptops and notebooks on a shared work table, seen from above', by: 'Marvin Meyer', w: 1600, h: 1067 },
  analytics: { alt: 'Performance analytics charts on a laptop screen', by: 'Luke Chesser', w: 1600, h: 1067 },
  ecommerce: { alt: 'A shopper holding a payment card at a laptop', by: 'rupixen', w: 1600, h: 1067 },
  wireframes: { alt: 'Hand-drawn website wireframes on paper', by: 'Compagnons', w: 1600, h: 1200 },
};
// Banner under each service page hero.
const MEDIA = {
  'service-wordpress-website-development': 'workspace',
  'service-theme-development': 'code',
  'service-plugin-development': 'code',
  'service-custom-php-development': 'code',
  'service-gutenberg-block-development': 'code',
  'service-headless-wordpress': 'code',
  'service-figma-to-elementor': 'wireframes',
  'service-custom-elementor-widgets': 'wireframes',
  'service-woocommerce-store-development': 'ecommerce',
  'service-speed-optimization': 'analytics',
  'service-website-maintenance': 'analytics',
  'service-wordpress-migration': 'analytics',
  'service-rescue-audit': 'analytics',
  'for-agencies': 'collaboration',
};

// Links written for a pretty-URL host. GitHub Pages serves the .html files only.
const LINK_MAP = [
  [/^\/book\.html\/$/, '/book.html'],
  [/^\/index\.html$/, '/'],
  [/^\/\/$/, '/services.html'],
  [/^\/\/([a-z0-9-]+)\/$/, '/services/service-$1.html'],
  [/^\/services\/([a-z0-9-]+)\/$/, '/services/service-$1.html'],
  [/^\/work\/[a-z0-9-]+\/$/, '/work.html'],
  [/^\/(contact|privacy|accessibility|services|for-agencies|book|work|about)\/$/, '/$1.html'],
  [/^\.\/assets\//, '/assets/'],
];

// Inline style="" → global utility classes (defined in site.css §11).
const STYLE_TO_CLASS = {
  'margin-top:22px;font-size:14px;color:var(--text-3);max-width:64ch': 'u-note',
  'margin-top:22px;font-size:14px;color:var(--text-3);max-width:62ch': 'u-note',
  'margin-top:56px': 'u-mt-xl', 'margin-top:28px': 'u-mt-l', 'margin-top:22px': 'u-mt-m', 'margin-top:20px': 'u-mt-m',
  'margin-top:16px': 'u-mt-s', 'margin-top:14px': 'u-mt-s', 'margin-top:11px': 'u-mt-xs', 'margin-top:6px': 'u-mt-xs',
  'margin-bottom:18px': 'u-mb-m', 'padding-left:0': 'u-pl-0', 'padding-top:0': 'u-pt-0', 'padding-top: 0;': 'u-pt-0',
  'font-family:var(--mono);font-size:.9em': 'u-mono', 'max-width:44ch': 'u-mw-44', 'grid-template-columns:none': 'u-grid-1',
  'color:var(--text-3)': 'u-muted', 'color:var(--text-3);margin-top:28px': 'u-muted u-mt-l', 'color:inherit': 'u-inherit',
  'border-top-color:var(--line-2)': 'u-bt-2', 'font-family:inherit;font-size:15px': 'u-plain',
  'padding-block:clamp(48px,8vw,110px)': 'sec--compact', 'min-width:320px;height:750px;': 'u-cal',
  'margin-top:6px;padding-top:0;border-top:0': 'u-mt-xs u-pt-0 u-bt-0',
};

/* ───────────────────────── PARTIALS ───────────────────────── */
function headBlock(page) {
  const canonical = SITE.url + (page.rel === 'index.html' ? '/' : '/' + page.rel);
  return `<!-- site:head (managed by tools/sync.js) -->
<meta name="theme-color" content="${SITE.themeColor}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${escAttr(page.ogTitle)}">
<meta property="og:description" content="${escAttr(page.ogDesc)}">
<meta property="og:image" content="${SITE.url}${SITE.ogImage}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@1&display=swap">
<link rel="stylesheet" href="/assets/css/site.css">
<script src="/assets/js/site.js" defer></script>
<!-- /site:head -->`;
}

function megaLink([label, p, desc], current, marked) {
  const href = svcHref(p);
  const cur = href === current && !marked.has(href) ? (marked.add(href), ' aria-current="page"') : '';
  return `<a class="mg__a" href="${href}"${cur}><b>${label}</b><span>${desc}</span></a>`;
}
function groupHead(g) {
  return `<span class="mg__ic mg__ic--${g.id}" aria-hidden="true">${icon(g.icon)}</span><span class="mg__t">${esc(g.title)}</span>`;
}

function header(current) {
  const svcCurrent = current.startsWith('/services');
  const navItems = NAV.map((n) => {
    if (n.mega) {
      return `<li class="pnav__item pnav__item--mega">
          <button class="pnav__link pnav__trigger${svcCurrent ? ' is-current' : ''}" type="button" aria-expanded="false" aria-controls="mega-services" data-mega-trigger>${n.label}${icon('chev', 10, 1.6)}</button>
        </li>`;
    }
    const cur = current === n.href ? ' aria-current="page"' : '';
    return `<li class="pnav__item"><a class="pnav__link" href="${n.href}"${cur}>${n.label}</a></li>`;
  }).join('\n        ');

  // Tabbed mega menu: vertical category tabs, one panel of services per category.
  // The tab shown by default is the current page's category, else the first.
  const active = (SERVICES.find((g) => g.items.some(([, p]) => svcHref(p) === current)) || SERVICES[0]).id;
  const marked = new Set();
  const tabs = SERVICES.map((g) => {
    const on = g.id === active;
    const n = g.items.length;
    return `<button class="mtab" type="button" role="tab" id="mt-${g.id}" aria-controls="mp-${g.id}" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-mtab>
            <span class="mg__ic mg__ic--${g.id}" aria-hidden="true">${icon(g.icon)}</span>
            <span class="mtab__tx"><b>${esc(g.title)}</b><small>${n} service${n > 1 ? 's' : ''}</small></span>
            <svg class="mtab__ar" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3.5 2l3 3-3 3"/></svg>
          </button>`;
  }).join('\n          ');
  const panels = SERVICES.map((g) => `<div class="mpanel" role="tabpanel" id="mp-${g.id}" aria-labelledby="mt-${g.id}"${g.id === active ? '' : ' hidden'}>
          <div class="mpanel__head"><p class="mpanel__t">${esc(g.title)}</p><p>${esc(g.desc)}</p></div>
          <div class="mpanel__grid">${g.items.map((i) => megaLink(i, current, marked)).join('')}</div>
        </div>`).join('\n        ');

  const dMarked = new Set();
  const drawerGroups = SERVICES.map((g) => `<div class="dg">
            <button class="dg__toggle" type="button" aria-expanded="false" aria-controls="dg-${g.id}" data-acc>${groupHead(g)}<span class="pm" aria-hidden="true"></span></button>
            <ul class="dg__list" id="dg-${g.id}" hidden>${g.items.map(([label, p, desc]) => {
              const href = svcHref(p);
              const cur = href === current && !dMarked.has(href) ? (dMarked.add(href), ' aria-current="page"') : '';
              return `<li><a href="${href}"${cur}><b>${label}</b><span>${desc}</span></a></li>`;
            }).join('')}</ul>
          </div>`).join('\n          ');

  const drawerLinks = NAV.filter((n) => !n.mega).map((n) =>
    `<li class="dn__item"><a class="dn__link" href="${n.href}"${current === n.href ? ' aria-current="page"' : ''}>${n.label}<span aria-hidden="true">→</span></a></li>`).join('\n        ');

  return `<!-- site:header (managed by tools/sync.js) -->
<a class="skip" href="#main">Skip to content</a>
<header class="hdr" id="hdr">
  <div class="hdr__in">
    <a class="brand" href="/" aria-label="${SITE.name} — home">
      <span class="brand__mk" aria-hidden="true">VB</span>
      <span class="brand__tx">${SITE.name}<small>${SITE.role}</small></span>
    </a>
    <nav class="pnav" aria-label="Primary">
      <ul class="pnav__list">
        ${navItems}
      </ul>
    </nav>
    <a class="btn btn--primary hdr__cta" href="/book.html">Book a review <span class="ar" aria-hidden="true">→</span></a>
    <button class="burger" id="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><span></span><span></span><span></span></button>
  </div>

  <div class="mega" id="mega-services">
    <div class="mega__in">
      <div class="mtabs">
        <p class="mtabs__k" id="mtabs-label">Services</p>
        <div role="tablist" aria-orientation="vertical" aria-labelledby="mtabs-label">
          ${tabs}
        </div>
      </div>
      <div class="mpanels">
        ${panels}
        <a class="mega__all" href="/services.html">All services &amp; pricing <span aria-hidden="true">→</span></a>
      </div>
      <aside class="mega__cta" aria-label="Start a project">
        <p class="eyebrow">Start here</p>
        <h3>Let's find the right fit for your project.</h3>
        <p>Tell me what you need. I'll tell you what it would take, roughly what it would cost — and whether I'm the right person for it.</p>
        <a class="btn btn--primary" href="/book.html">Book a review <span class="ar" aria-hidden="true">→</span></a>
        <div class="mega__contact">
          <a href="mailto:${SITE.email}">${icon('mail')}${SITE.email}</a>
          <a href="/contact.html">${icon('form')}Send a project brief</a>
        </div>
        <p class="mega__note">Replies within one business day</p>
      </aside>
    </div>
  </div>
</header>
<div class="mega-scrim" aria-hidden="true"></div>

<div class="drawer" id="drawer">
  <nav aria-label="Mobile">
    <ul>
      <li class="dn__item">
        <button class="dn__toggle" type="button" aria-expanded="false" aria-controls="dn-services" data-acc>Services<span class="pm" aria-hidden="true"></span></button>
        <div class="dn__panel" id="dn-services" hidden>
          ${drawerGroups}
          <a class="dn__all" href="/services.html">All services and pricing <span aria-hidden="true">→</span></a>
        </div>
      </li>
        ${drawerLinks}
    </ul>
  </nav>
  <div class="drawer__cta">
    <a class="btn btn--primary" href="/book.html">Book a review <span class="ar" aria-hidden="true">→</span></a>
    <a class="btn btn--ghost" href="mailto:${SITE.email}">Email me</a>
  </div>
  <p class="drawer__foot"><a href="mailto:${SITE.email}">${SITE.email}</a><br>Indore, India · CET · GST · ET overlap</p>
</div>
<!-- /site:header -->`;
}

function footer() {
  const pick = [
    ['Figma to Elementor', 'service-figma-to-elementor'], ['WooCommerce development', 'service-woocommerce-store-development'],
    ['Speed optimisation', 'service-speed-optimization'], ['Website maintenance', 'service-website-maintenance'],
    ['Headless WordPress', 'service-headless-wordpress'], ['All services', '/services.html'],
  ];
  return `<!-- site:footer (managed by tools/sync.js) -->
<footer class="foot">
  <div class="wrap">
    <div class="foot__top">
      <div class="foot__brand">
        <a class="brand" href="/" aria-label="${SITE.name} — home"><span class="brand__mk" aria-hidden="true">VB</span><span class="brand__tx">${SITE.name}<small>${SITE.role}</small></span></a>
        <p class="foot__blurb">Independent WordPress and Elementor developer. Building for businesses across Europe, the Middle East and North America.</p>
        <div class="foot__actions">
          <a class="btn btn--primary" href="/book.html">Book a review <span class="ar" aria-hidden="true">→</span></a>
          <a class="btn btn--ghost" href="mailto:${SITE.email}">${SITE.email}</a>
        </div>
      </div>
      <div>
        <p class="foot__h">Services</p>
        <ul>${pick.map(([l, p]) => `<li><a href="${svcHref(p)}">${l}</a></li>`).join('')}</ul>
      </div>
      <div>
        <p class="foot__h">Company</p>
        <ul><li><a href="/work.html">Work</a></li><li><a href="/about.html">About</a></li><li><a href="/for-agencies.html">For agencies</a></li><li><a href="/contact.html">Contact</a></li><li><a href="/book.html">Book a review</a></li></ul>
      </div>
      <div>
        <p class="foot__h">Legal &amp; elsewhere</p>
        <ul><li><a href="/privacy.html">Privacy</a></li><li><a href="/accessibility.html">Accessibility</a></li></ul>
        <div class="foot__social">
          <a href="${SITE.linkedin}" target="_blank" rel="noopener" aria-label="LinkedIn (opens in a new tab)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3v-11zm6.5 0h3.8v1.5h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1v5.45h-4v-4.83c0-1.15-.02-2.63-1.6-2.63-1.6 0-1.85 1.25-1.85 2.55v4.91h-3.95v-11z"/></svg></a>
          <a href="${SITE.github}" target="_blank" rel="noopener" aria-label="GitHub (opens in a new tab)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg></a>
        </div>
      </div>
    </div>
    <div class="foot__base">
      <span>© <time datetime="2026">2026</time> ${SITE.name} · Indore, Madhya Pradesh, India</span>
      <span>9 countries · 4 regulatory environments · 8 years</span>
    </div>
  </div>
</footer>
<!-- /site:footer -->`;
}

function mediaBanner(key) {
  const m = STOCK[key];
  return `<!-- site:media -->
    <figure class="media rise">
      <img src="/assets/img/stock/${key}-1600.webp" srcset="/assets/img/stock/${key}-800.webp 800w, /assets/img/stock/${key}-1600.webp 1600w" sizes="(min-width:1360px) 1272px, calc(100vw - 2 * var(--gut))" alt="${escAttr(m.alt)}" width="${m.w}" height="${m.h}" loading="lazy" decoding="async">
      <figcaption>Photo: ${esc(m.by)} / Unsplash</figcaption>
    </figure>
    <!-- /site:media -->`;
}

/* ───────────────────────── HELPERS ───────────────────────── */
function esc(s) { return String(s).replace(/&(?!amp;|lt;|gt;|quot;|#)/g, '&amp;').replace(/</g, '&lt;'); }
function escAttr(s) { return esc(s).replace(/"/g, '&quot;'); }
function decode(s) { return String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); }
function replaceManaged(html, name, block) {
  const re = new RegExp(`<!-- site:${name}[^>]*-->[\\s\\S]*?<!-- /site:${name} -->`);
  return re.test(html) ? html.replace(re, block) : null;
}

/* ───────────────────────── PAGE TRANSFORM ───────────────────────── */
function transform(rel, html) {
  const notes = [];
  const current = rel === 'index.html' ? '/' : '/' + rel;
  const meta = (re) => decode((html.match(re) || [])[1]);
  const page = {
    rel,
    ogTitle: meta(/property="og:title" content="([^"]*)"/) || meta(/<title>([^<]*)<\/title>/),
    ogDesc: meta(/property="og:description" content="([^"]*)"/) || meta(/name="description" content="([^"]*)"/),
  };

  // 1 ─ <head>: drop legacy per-page CSS, fonts and duplicate meta; insert managed block.
  const head = headBlock(page);
  const managed = replaceManaged(html, 'head', head);
  if (managed) html = managed;
  else {
    html = html
      .replace(/<style>[\s\S]*?<\/style>\s*/g, () => { notes.push('removed inline <style>'); return ''; })
      .replace(/^[ \t]*<(meta name="theme-color"|link rel="canonical"|meta property="og:[^"]*"|meta name="twitter:[^"]*"|link rel="preconnect"[^>]*|link href="https:\/\/fonts\.googleapis[^"]*"|link rel="icon")[^>]*>\s*\n/gm, '');
    html = html.replace(/(<meta name="description"[^>]*>\s*\n)/, `$1${head}\n`);
    if (!html.includes('<!-- site:head')) html = html.replace('</head>', head + '\n</head>');
  }

  // 2 ─ Header + drawer (legacy: from skip link up to <main>).
  const hdr = header(current);
  const h2 = replaceManaged(html, 'header', hdr);
  if (h2) html = h2;
  else html = html.replace(/<a class="skip"[\s\S]*?(?=<main)/, hdr + '\n\n');

  // 3 ─ Footer.
  const ft = footer();
  const f2 = replaceManaged(html, 'footer', ft);
  html = f2 || html.replace(/<footer class="foot">[\s\S]*?<\/footer>/, ft);

  // 4 ─ Legacy inline scripts (nav, reveal, filters, form) now live in /assets/js/site.js.
  html = html.replace(/<script>\s*\(function\(\)\{[\s\S]*?<\/script>\s*/g, () => { notes.push('removed inline script'); return ''; });
  html = html.replace(/<script>document\.documentElement\.className\+=" js"<\/script>/, '<script>document.documentElement.classList.add("js")</script>');

  // 5 ─ Links.
  html = html.replace(/(href|src)="([^"]*)"/g, (m, attr, url) => {
    let out = url;
    for (const [re, to] of LINK_MAP) if (re.test(out)) { out = out.replace(re, to); break; }
    if (out === '#elementor' && rel !== 'index.html') out = '/#elementor';
    return `${attr}="${out}"`;
  });
  html = html.replace(/<a href="\/services\.html"><\/a>/g, '<a href="/services.html">Services</a>'); // empty breadcrumb
  html = html.replace(/target="_blank"(\s+target="_blank")+/g, 'target="_blank"');
  html = html.replace(/<a ([^>]*?)target="_blank"(?![^>]*rel=)([^>]*)>/g, '<a $1target="_blank" rel="noopener"$2>');

  // 6 ─ Structured data + any stray URLs: example.com placeholders and the old un-hyphenated domain.
  html = html
    .replace(/https:\/\/vikasbhadoriya\.github\.io/g, SITE.url)
    .replace(/https:\/\/example\.com\/\/([a-z0-9-]+)\//g, `${SITE.url}/services/service-$1.html`)
    .replace(/https:\/\/example\.com\/services\/([a-z0-9-]+)\//g, `${SITE.url}/services/service-$1.html`)
    .replace(/https:\/\/example\.com\/\/(?=")/g, `${SITE.url}/services.html`)
    .replace(/https:\/\/example\.com\/(services|about|accessibility|book|privacy|contact|work|for-agencies)\//g, `${SITE.url}/$1.html`)
    .replace(/https:\/\/example\.com\//g, `${SITE.url}/`)
    .replace(/(vikas-bhadoriya\.github\.io\/[a-z-]+\.html)\//g, '$1');

  // 7 ─ Inline style="" → utility classes.
  html = html.replace(/<([a-z0-9]+)([^>]*?)\sstyle="([^"]*)"([^>]*)>/gi, (m, tag, a, style, b) => {
    const cls = STYLE_TO_CLASS[style.trim()];
    if (!cls) { notes.push(`unmapped style: ${style}`); return m; }
    const attrs = a + b;
    if (/\sclass="/.test(attrs)) return `<${tag}${(a + b).replace(/\sclass="([^"]*)"/, (x, c) => ` class="${c} ${cls}"`)}>`;
    return `<${tag} class="${cls}"${a}${b}>`;
  });

  // 8 ─ Portfolio screenshots → responsive WebP.
  html = html.replace(/<img src="\/assets\/img\/([a-z0-9-]+)\.(png|webp)"([^>]*)>/g, (m, name, ext, rest) => {
    if (name.startsWith('Vikas') || name.startsWith('og-')) return m;
    if (!fs.existsSync(path.join(ROOT, 'assets/img/work', `${name}-1280.webp`))) return m;
    const alt = (rest.match(/alt="([^"]*)"/) || [, ''])[1];
    return `<img src="/assets/img/work/${name}-1280.webp" srcset="/assets/img/work/${name}-640.webp 640w, /assets/img/work/${name}-1280.webp 1280w" sizes="(min-width:1080px) 420px, (min-width:620px) 50vw, 100vw" alt="${alt}" width="1280" height="800" loading="lazy" decoding="async">`;
  });

  // 9 ─ Service pages: photo banner at the end of the hero.
  const key = MEDIA[path.basename(rel, '.html')];
  if (key) {
    const m2 = replaceManaged(html, 'media', mediaBanner(key).trim());
    html = m2 || html
      .replace(/(<section class="shd">[\s\S]*?<\/aside>\s*<\/div>)(\s*<\/div>\s*<\/section>)/, `$1\n    ${mediaBanner(key)}$2`)
      .replace(/(<section class="ahero">[\s\S]*?<div class="cap">[\s\S]*?\n\s*<\/div>)(\s*<\/div>\s*<\/section>)/, `$1\n    ${mediaBanner(key)}$2`);
    if (!html.includes('site:media')) notes.push('could not place media banner');
  }

  // 10 ─ Headings hide <br> on small screens; keep a space before it so words don't run together.
  html = html.replace(/<(h[1-6])\b([^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, attrs, inner) =>
    `<${tag}${attrs}>${inner.replace(/([^\s>])<br>/g, '$1 <br>')}</${tag}>`);

  return { html, notes };
}

/* ───────────────────────── RUN ───────────────────────── */
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'))
  .concat(fs.readdirSync(path.join(ROOT, 'services')).filter((f) => f.endsWith('.html')).map((f) => 'services/' + f));
let changed = 0;
for (const rel of pages) {
  const file = path.join(ROOT, rel);
  const before = fs.readFileSync(file, 'utf8');
  const { html, notes } = transform(rel, before);
  const uniq = [...new Set(notes)];
  if (html !== before) {
    changed++;
    if (!CHECK) fs.writeFileSync(file, html);
  }
  console.log(`${html !== before ? (CHECK ? 'STALE' : 'wrote') : 'ok   '}  ${rel}${uniq.length ? '  — ' + uniq.join('; ') : ''}`);
}
console.log(`\n${changed} of ${pages.length} pages ${CHECK ? 'out of date' : 'updated'}.`);
if (CHECK && changed) process.exit(1);
