/*!
 * Vikas Bhadoriya — site script (no dependencies)
 * Modules run only when their markup is on the page:
 *   header · megaMenu · drawer · reveal · workFilters · bookTimezone · contactForm
 */
(function () {
  'use strict';

  var doc = document;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  var desktop = window.matchMedia('(min-width: 1080px)');

  /* ───────── Header: shadow once the page scrolls ───────── */
  function header() {
    var hdr = $('#hdr');
    if (!hdr) return;
    var ticking = false;
    function update() { hdr.classList.toggle('is-scrolled', window.scrollY > 8); ticking = false; }
    window.addEventListener('scroll', function () {
      if (!ticking) { window.requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
  }

  /* ───────── Mega menu (desktop) ─────────
     Opens on hover (with intent delays so it never flickers) and on click/Enter/Space/ArrowDown.
     Closes on Escape (focus returns to the trigger), outside click, focus leaving, or link activation. */
  function megaMenu() {
    var trigger = $('[data-mega-trigger]');
    var panel = trigger && doc.getElementById(trigger.getAttribute('aria-controls'));
    if (!panel) return;
    var item = trigger.closest('.pnav__item');
    var hdr = $('#hdr');
    var scrim = $('.mega-scrim');
    var openTimer, closeTimer, hoverOpenedAt = 0;

    function isOpen() { return trigger.getAttribute('aria-expanded') === 'true'; }
    function open() {
      clearTimeout(closeTimer);
      if (isOpen()) return;
      trigger.setAttribute('aria-expanded', 'true');
      panel.classList.add('is-open');
      hdr && hdr.classList.add('is-mega');
      scrim && scrim.classList.add('is-on');
    }
    function close(returnFocus) {
      clearTimeout(openTimer);
      if (!isOpen()) return;
      trigger.setAttribute('aria-expanded', 'false');
      panel.classList.remove('is-open');
      hdr && hdr.classList.remove('is-mega');
      scrim && scrim.classList.remove('is-on');
      if (returnFocus) trigger.focus();
    }

    trigger.addEventListener('click', function (e) {
      e.preventDefault();
      // A click right after hover opened the panel means 'yes, open' — don't toggle it shut.
      if (isOpen() && Date.now() - hoverOpenedAt > 500) close(false); else open();
    });
    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault(); open();
        var first = $('[data-mtab][aria-selected="true"]', panel) || $('a', panel); first && first.focus();
      }
    });

    // Hover intent — the panel is attached to the header's bottom edge, so there is no gap to cross.
    function enter() { if (!canHover.matches) return; clearTimeout(closeTimer); openTimer = setTimeout(function () { if (!isOpen()) hoverOpenedAt = Date.now(); open(); }, 90); }
    function leave() { if (!canHover.matches) return; clearTimeout(openTimer); closeTimer = setTimeout(function () { close(false); }, 220); }
    item.addEventListener('mouseenter', enter);
    item.addEventListener('mouseleave', leave);
    panel.addEventListener('mouseenter', enter);
    panel.addEventListener('mouseleave', leave);

    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) close(panel.contains(doc.activeElement) || doc.activeElement === trigger);
    });
    doc.addEventListener('click', function (e) {
      if (isOpen() && !item.contains(e.target) && !panel.contains(e.target)) close(false);
    });
    // Close when keyboard focus leaves both trigger and panel.
    doc.addEventListener('focusin', function (e) {
      if (isOpen() && !item.contains(e.target) && !panel.contains(e.target)) close(false);
    });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) close(false); });
    scrim && scrim.addEventListener('click', function () { close(false); });
    desktop.addEventListener && desktop.addEventListener('change', function () { close(false); });

    megaTabs(panel);
  }

  /* ───────── Mega menu category tabs (WAI-ARIA vertical tabs) ─────────
     Hover a category (after a short intent delay, so a diagonal pointer path doesn't flip tabs),
     click it, or focus it to show its services. Up/Down/Home/End move between categories;
     Tab moves into the active category's links (roving tabindex). */
  function megaTabs(root) {
    var tabs = $$('[data-mtab]', root);
    if (!tabs.length) return;
    var hoverTimer;

    function activate(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        var p = doc.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      if (focus) tab.focus();
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(tab, false); });
      tab.addEventListener('focus', function () { if (tab.getAttribute('aria-selected') !== 'true') activate(tab, false); });
      tab.addEventListener('mouseenter', function () {
        if (!canHover.matches) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(function () { activate(tab, false); }, 120);
      });
      tab.addEventListener('mouseleave', function () { clearTimeout(hoverTimer); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); activate(next, true); }
      });
    });
  }

  /* ───────── Mobile drawer + accordions ───────── */
  function drawer() {
    var burger = $('#burger');
    var panel = burger && doc.getElementById(burger.getAttribute('aria-controls'));
    if (!panel) return;
    var main = $('#main'), foot = $('.foot');

    function setInert(on) {
      [main, foot].forEach(function (el) { if (!el) return; on ? el.setAttribute('inert', '') : el.removeAttribute('inert'); });
    }
    function open() {
      burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', 'Close menu');
      panel.classList.add('is-open');
      doc.body.classList.add('lock');
      setInert(true);
      var first = $('a,button', panel); first && setTimeout(function () { first.focus(); }, 50);
    }
    function close(returnFocus) {
      if (burger.getAttribute('aria-expanded') !== 'true') return;
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Open menu');
      panel.classList.remove('is-open');
      doc.body.classList.remove('lock');
      setInert(false);
      if (returnFocus) burger.focus();
    }
    burger.addEventListener('click', function () {
      burger.getAttribute('aria-expanded') === 'true' ? close(false) : open();
    });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) close(false); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
    desktop.addEventListener && desktop.addEventListener('change', function (e) { if (e.matches) close(false); });

    // Every [data-acc] button toggles the element named in aria-controls.
    $$('[data-acc]', panel).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = doc.getElementById(btn.getAttribute('aria-controls'));
        var expanded = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!expanded));
        if (target) target.hidden = expanded;
      });
    });
  }

  /* ───────── Scroll reveal ───────── */
  function reveal() {
    var els = $$('.rise');
    if (!els.length) return;
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (x) {
        if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ───────── Work page filters ───────── */
  function workFilters() {
    var cards = $$('.card[data-industry]');
    var count = $('#count');
    if (!cards.length || !count) return;
    var chips = $$('.chip'), sels = $$('.fsel select');
    var live = $('#live'), empty = $('#empty'), clear = $('#clear');
    var state = { industry: 'all', country: 'all', tech: 'all' };

    function match(c) {
      return ['industry', 'country', 'tech'].every(function (k) {
        return state[k] === 'all' || (c.dataset[k] || '').split(' ').indexOf(state[k]) > -1;
      });
    }
    function apply() {
      var n = 0;
      cards.forEach(function (c) { var ok = match(c); c.hidden = !ok; if (ok) { n++; c.classList.add('in'); } });
      count.textContent = n;
      if (live) live.textContent = n + (n === 1 ? ' project' : ' projects') + ' shown';
      if (empty) empty.hidden = n > 0;
      if (clear) clear.hidden = state.industry === 'all' && state.country === 'all' && state.tech === 'all';
    }
    chips.forEach(function (ch) {
      ch.addEventListener('click', function () {
        state.industry = ch.dataset.v;
        chips.forEach(function (o) { o.setAttribute('aria-pressed', String(o === ch)); });
        apply();
      });
    });
    sels.forEach(function (s) { s.addEventListener('change', function () { state[s.dataset.f] = s.value; apply(); }); });
    clear && clear.addEventListener('click', function () {
      state = { industry: 'all', country: 'all', tech: 'all' };
      chips.forEach(function (o) { o.setAttribute('aria-pressed', String(o.dataset.v === 'all')); });
      sels.forEach(function (s) { s.value = 'all'; });
      apply();
    });
  }

  /* ───────── Book page: show the visitor's timezone ───────── */
  function bookTimezone() {
    var tz = $('#tz');
    if (!tz) return;
    try {
      var z = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (z) tz.textContent = 'Times shown in ' + z;
    } catch (e) { /* older browsers: leave default text */ }
  }

  /* ───────── Contact form ─────────
     Client-side protection only; the endpoint must still validate, sanitise and rate-limit on the server.
     - No secrets in the page: the endpoint is public by design and receives plain JSON.
     - Honeypot field + minimum fill time to drop simple bots silently.
     - Length caps, email/URL format checks, and a per-browser cool-down between submissions.
     - credentials:'omit', no referrer, 15s timeout; errors shown inline (aria-live), never via alert(). */
  function contactForm() {
    var form = $('#cform');
    if (!form) return;
    var ENDPOINT = form.getAttribute('data-endpoint');
    var MIN_FILL_MS = 3000;
    var COOLDOWN_MS = 60000;
    var LIMITS = { name: 120, email: 254, company: 160, country: 80, url: 300, brief: 5000 };
    var started = Date.now();
    var status = $('#fstatus');
    var btn = $('button[type="submit"]', form);
    var btnHTML = btn.innerHTML;

    // Prefill enquiry type from ?type=agency (used by the for-agencies CTA)
    try {
      if (new URLSearchParams(location.search).get('type') === 'agency') {
        var r = $('input[name="enquiry_type"][value="agency"]', form);
        if (r) r.checked = true;
      }
    } catch (e) { /* ignore */ }

    function val(name) {
      var el = form.elements[name];
      if (!el) return '';
      if (el.length && el[0] && el[0].type === 'radio') {
        var c = $('input[name="' + name + '"]:checked', form); return c ? c.value : '';
      }
      return String(el.value || '').trim();
    }
    function setError(name, msg) {
      var el = form.elements[name];
      var err = doc.getElementById('err-' + name);
      if (!el || !err) return;
      if (msg) {
        el.setAttribute('aria-invalid', 'true');
        err.textContent = msg; err.hidden = false;
      } else {
        el.removeAttribute('aria-invalid');
        err.textContent = ''; err.hidden = true;
      }
    }
    function showStatus(kind, html) {
      status.className = 'fstatus fstatus--' + kind;
      status.innerHTML = (kind === 'ok'
        ? '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M6 10.5l2.5 2.5L14 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M10 5.5v5.5M10 14v.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>') +
        '<div>' + html + '</div>';
      status.hidden = false;
    }
    function validate(d) {
      var errors = {};
      if (!d.name) errors.name = 'Please enter your name.';
      if (!d.email) errors.email = 'Please enter your email address.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) errors.email = 'That email address doesn’t look right.';
      if (d.url && !/^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(d.url)) errors.url = 'Please enter a full address starting with https://';
      if (!d.brief) errors.brief = 'A couple of lines about what’s going on is enough.';
      Object.keys(LIMITS).forEach(function (k) {
        if (!errors[k] && d[k] && d[k].length > LIMITS[k]) errors[k] = 'Please keep this under ' + LIMITS[k] + ' characters.';
      });
      ['name', 'email', 'url', 'brief', 'company', 'country'].forEach(function (k) { setError(k, errors[k]); });
      return errors;
    }

    // Clear a field's error as soon as it is edited.
    form.addEventListener('input', function (e) {
      if (e.target.name && e.target.getAttribute('aria-invalid')) setError(e.target.name, '');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.hidden = true;

      var d = {
        website: val('website'),
        enquiry_type: val('enquiry_type') || 'direct',
        name: val('name'), email: val('email'), company: val('company'), country: val('country'),
        project_type: val('project_type'), timeline: val('timeline'), budget: val('budget'),
        url: val('url'), brief: val('brief')
      };

      // Bots: filled honeypot or impossibly fast submit → pretend success, send nothing.
      if (d.website || Date.now() - started < MIN_FILL_MS) {
        showStatus('ok', '<b>Thank you.</b> Your enquiry has been sent.');
        form.reset();
        return;
      }

      var errors = validate(d);
      var firstBad = Object.keys(errors)[0];
      if (firstBad) {
        showStatus('err', 'Please check the highlighted field' + (Object.keys(errors).length > 1 ? 's' : '') + '.');
        form.elements[firstBad] && form.elements[firstBad].focus();
        return;
      }

      try {
        var last = +localStorage.getItem('vb_last_submit') || 0;
        if (Date.now() - last < COOLDOWN_MS) {
          showStatus('err', 'You’ve just sent a message — please wait a minute before sending another, or email <a href="mailto:vikas.bh14@gmail.com">vikas.bh14@gmail.com</a>.');
          return;
        }
      } catch (err) { /* storage blocked: skip cool-down */ }

      if (!ENDPOINT || !/^https:\/\//.test(ENDPOINT)) {
        showStatus('err', 'The form is unavailable right now. Please email <a href="mailto:vikas.bh14@gmail.com">vikas.bh14@gmail.com</a>.');
        return;
      }

      btn.disabled = true;
      btn.innerHTML = 'Sending…';
      form.setAttribute('aria-busy', 'true');

      var ctrl = 'AbortController' in window ? new AbortController() : null;
      var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 15000);

      fetch(ENDPOINT, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(d),
        signal: ctrl ? ctrl.signal : undefined
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (json) {
            if (!res.ok || !json.success) throw new Error('rejected');
          });
        })
        .then(function () {
          try { localStorage.setItem('vb_last_submit', String(Date.now())); } catch (err) { /* ignore */ }
          showStatus('ok', '<b>Thank you — your enquiry has been sent.</b> You’ll get a written reply within one business day.');
          form.reset();
          status.focus();
        })
        .catch(function () {
          showStatus('err', 'Sorry, the message didn’t go through. Please try again, or email <a href="mailto:vikas.bh14@gmail.com">vikas.bh14@gmail.com</a> directly.');
          status.focus();
        })
        .then(function () {
          if (timer) clearTimeout(timer);
          btn.disabled = false;
          btn.innerHTML = btnHTML;
          form.removeAttribute('aria-busy');
        });
    });
  }

  function init() {
    header(); megaMenu(); drawer(); reveal(); workFilters(); bookTimezone(); contactForm();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
