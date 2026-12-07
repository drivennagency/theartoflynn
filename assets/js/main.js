/* ==========================================================================
   The Art of Lynn — main.js
   - Laadt header & footer (components/) via fetch()
   - Taal volgt de URL (/en/… = Engels); teksten voor JS uit assets/lang/*.json
   - Header wit → bruin bij scrollen, desktopnavigatie met dropdown,
     hamburgermenu op mobiel/tablet (Escape sluit)
   - Iconen die zichzelf tekenen zodra ze in beeld komen (svg.draw)
   - WhatsApp-links met klaargezet bericht, scroll-animaties, 3D-tilt
   - Foto's van Lynn uit content/fotos.json (beheerd via Sveltia CMS)
   ========================================================================== */
(function () {
  'use strict';

  var LANG_KEY = 'taol-lang';
  var WA_NUMBER = '31628245410';
  var dicts = {};
  var readyCallbacks = [];
  var isReady = false;

  // De taal volgt de URL: /en/… is Engels, al het andere Nederlands (SEO: elke taal een eigen pagina)
  var lang = document.documentElement.lang === 'en' ? 'en' : 'nl';
  var SUFFIX = lang === 'en' ? '.en' : '';

  // NL-pad → EN-pad (zelfde tabel als de generator)
  var PATHS = {
    '/': '/en/', '/index.html': '/en/',
    '/over-mij.html': '/en/about.html',
    '/services.html': '/en/services.html',
    '/services/bruidsmake-up.html': '/en/services/bridal-makeup.html',
    '/services/fotoshoot-make-up.html': '/en/services/photoshoot-makeup.html',
    '/services/evenementen-feesten.html': '/en/services/events-parties.html',
    '/services/babyshower-make-up.html': '/en/services/baby-shower-makeup.html',
    '/portfolio.html': '/en/portfolio.html',
    '/prijslijst.html': '/en/prices.html',
    '/contact.html': '/en/contact.html',
    '/algemene-voorwaarden.html': '/en/terms.html',
    '/betaling-annulering.html': '/en/payment-cancellation.html',
    '/privacyverklaring.html': '/en/privacy.html'
  };

  // Relatief pad naar de hoofdmap van de site ('', '../' of '../../'), gezet door de generator.
  // Zo werkt de site ook in een submap, zoals op GitHub Pages.
  var ROOT = document.documentElement.getAttribute('data-root') || '';

  /** Pad vanaf de hoofdmap van de site: '/assets/x' → '../assets/x' (afhankelijk van de pagina). */
  function url(p) {
    if (!p || p.charAt(0) !== '/' || p.charAt(1) === '/') return p;
    return (ROOT + p.slice(1)) || './';
  }
  /** Header/footer bevatten paden vanaf de hoofdmap: maak ze relatief voor deze pagina. */
  function rootify(html) {
    if (!ROOT) return html;
    return html.replace(/(href|src)="(?!https?:|mailto:|tel:|#|\/|data:|\.\/)/g, '$1="' + ROOT)
      .replace(/(href|src)="\.\/"/g, '$1="' + ROOT + '"');
  }

  /** Interne link in de huidige taal: TAOL.link('/contact.html?x=1') → 'en/contact.html?x=1' */
  function link(href) {
    if (!href || href.charAt(0) !== '/') return href;
    var m = href.match(/^([^?#]*)(.*)$/);
    return url((lang === 'en' ? (PATHS[m[1]] || m[1]) : m[1]) + m[2]);
  }

  function loadDict(l) {
    if (dicts[l]) return Promise.resolve(dicts[l]);
    return fetch(url('/assets/lang/' + l + '.json'), { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (d) { dicts[l] = d; return d; });
  }

  /** Vertaal een sleutel voor door JS gegenereerde tekst (ui.*). */
  function t(key, vars) {
    var s = (dicts[lang] && dicts[lang][key]) || (dicts.nl && dicts.nl[key]) || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  /** Taal wisselen = naar de vertaalde versie van deze pagina gaan. */
  function alternateUrl(l) {
    var alt = document.querySelector('link[rel="alternate"][hreflang="' + l + '"]');
    var path = alt ? alt.getAttribute('href') : (l === 'en' ? '/en/' : '/');
    try { path = new URL(path, location.href).pathname; } catch (e) { /* oude browser */ }
    return url(path) + location.search + location.hash;
  }
  function setLang(l) {
    try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* privémodus */ }
    if (l !== lang) location.href = alternateUrl(l);
  }

  /* ---------------------------------------------------------------- includes */
  function include(id, url) {
    var el = document.getElementById(id);
    if (!el) return Promise.resolve();
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) { el.innerHTML = rootify(html); })
      .catch(function () { /* offline: placeholder blijft staan */ });
  }

  /* ------------------------------------------------------------------ header */
  function initHeader() {
    var header = document.querySelector('.site-header');
    if (!header) return;
    var ticking = false;
    function update() {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    update();
  }

  /* -------------------------------------------------------------------- menu */
  function initMenu() {
    var toggle = document.querySelector('.menu-toggle');
    var mobileMenu = document.querySelector('.mobile-menu');
    if (!toggle || !mobileMenu) return;
    var whatsappFloat = document.querySelector('.whatsapp-float');

    function openMenu() {
      mobileMenu.classList.add('open');
      mobileMenu.removeAttribute('inert');
      document.body.classList.add('menu-open');
      document.body.style.overflow = 'hidden';
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', t('ui.menu.close'));
      if (whatsappFloat) whatsappFloat.style.display = 'none';
      var first = mobileMenu.querySelector('a');
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 350);
    }
    function closeMenu() {
      if (!mobileMenu.classList.contains('open')) return;
      mobileMenu.classList.remove('open');
      mobileMenu.setAttribute('inert', '');
      document.body.classList.remove('menu-open');
      document.body.style.overflow = '';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', t('ui.menu.open'));
      if (whatsappFloat) whatsappFloat.style.display = 'flex';
    }
    mobileMenu.setAttribute('inert', '');

    toggle.addEventListener('click', function () {
      mobileMenu.classList.contains('open') ? closeMenu() : openMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mobileMenu.classList.contains('open')) { closeMenu(); toggle.focus(); }
    });
    mobileMenu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', closeMenu); });
    var desktopMq = window.matchMedia('(min-width: 1100px)');
    var onMq = function () { if (desktopMq.matches) closeMenu(); };
    if (desktopMq.addEventListener) desktopMq.addEventListener('change', onMq); else desktopMq.addListener(onMq);

    // Services-submenu (uitklapbaar)
    mobileMenu.querySelectorAll('.menu-sub-toggle').forEach(function (btn) {
      var sub = document.getElementById(btn.getAttribute('aria-controls'));
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!open));
        if (sub) sub.classList.toggle('is-open', !open);
      });
      // Open automatisch wanneer je je op een servicepagina bevindt
      var page = document.body.getAttribute('data-page') || '';
      if (page.indexOf('services') === 0 && sub) { btn.setAttribute('aria-expanded', 'true'); sub.classList.add('is-open'); }
    });
  }

  /* ----------------------------------------------------------- taal dropdown */
  function updateLangUi() {
    document.querySelectorAll('[data-lang-current]').forEach(function (el) { el.textContent = lang.toUpperCase(); });
    document.querySelectorAll('.lang-option').forEach(function (b) {
      b.setAttribute('aria-current', String(b.getAttribute('data-lang') === lang));
    });
  }
  function initLangSwitch() {
    document.querySelectorAll('.lang-switch').forEach(function (wrap) {
      var btn = wrap.querySelector('.lang-toggle');
      function close() { wrap.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); }
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = !wrap.classList.contains('is-open');
        wrap.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
      wrap.querySelectorAll('.lang-option').forEach(function (opt) {
        var l = opt.getAttribute('data-lang');
        opt.setAttribute('href', alternateUrl(l));
        opt.addEventListener('click', function () {
          try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* privémodus */ }
          close();
        });
      });
      document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    });
    updateLangUi();
  }

  /* --------------------------------------------------------- actieve pagina */
  function markActiveNav() {
    var page = document.body.getAttribute('data-page') || '';
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === page) a.setAttribute('aria-current', 'page');
    });
    if (page.indexOf('services') === 0) {
      document.querySelectorAll('.desktop-nav .has-dropdown').forEach(function (li) { li.classList.add('is-current'); });
    }
  }

  /* -------------------------------------------- desktopnavigatie (dropdown) */
  function initDesktopNav() {
    document.querySelectorAll('.desktop-nav .has-dropdown').forEach(function (li) {
      var btn = li.querySelector('.dropdown-toggle');
      if (!btn) return;
      function set(open) { li.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); }
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        // Met de muis is het menu al open door hover: dan open laten
        if (e.detail > 0 && li.matches(':hover')) { set(true); return; }
        set(!li.classList.contains('is-open'));
      });
      li.addEventListener('mouseenter', function () { set(true); });
      li.addEventListener('mouseleave', function () { set(false); });
      li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) set(false); });
      document.addEventListener('click', function (e) { if (!li.contains(e.target)) set(false); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && li.classList.contains('is-open')) { set(false); btn.focus(); }
      });
    });
  }

  /* ------------------------------------- iconen die zichzelf tekenen in beeld */
  var drawObserver = null;
  function observeDraw(root) {
    var icons = (root || document).querySelectorAll('svg.draw:not(.is-drawn)');
    if (!icons.length) return;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      icons.forEach(function (el) { el.classList.add('is-drawn'); });
      return;
    }
    if (!drawObserver) {
      drawObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-drawn'); drawObserver.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.4 });
    }
    icons.forEach(function (el) {
      el.addEventListener('animationend', function () { el.classList.add('is-done'); }, { once: true });
      drawObserver.observe(el);
    });
  }

  /* ---------------------------------------------------------------- WhatsApp */
  function buildWhatsAppLinks() {
    var topic = document.body.getAttribute('data-wa-topic');
    var msg = t('ui.wa.default');
    if (topic) msg = t('ui.wa.topic', { topic: t('ui.watopic.' + topic) });
    var href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
    document.querySelectorAll('[data-wa]').forEach(function (a) {
      a.setAttribute('href', href);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    });
  }

  /* ------------------------------------------------------- scroll-animaties */
  var revealObserver = null;
  function observeReveal(root) {
    var items = (root || document).querySelectorAll('.reveal:not(.is-visible)');
    if (!('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('is-visible'); }); return; }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-visible'); revealObserver.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }
    items.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ------------------------------------------------------------ 3D tilt-hover */
  function initTilt(root) {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    (root || document).querySelectorAll('[data-tilt]:not([data-tilt-ready])').forEach(function (el) {
      el.setAttribute('data-tilt-ready', '');
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(1100px) rotateY(' + (x * 7).toFixed(2) + 'deg) rotateX(' + (-y * 7).toFixed(2) + 'deg) translateY(-6px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* -------------------------------------------- Foto's van Lynn (via CMS) */
  function loadLynnPhotos() {
    var slots = document.querySelectorAll('[data-lynn-photo]');
    if (!slots.length) return;
    fetch(url('/content/fotos.json'), { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (data) {
        function render() {
          slots.forEach(function (slot) {
            var item = data[slot.getAttribute('data-lynn-photo')];
            if (!item || !item.image) return;
            var img = slot.querySelector('img');
            if (!img) {
              img = document.createElement('img');
              img.decoding = 'async';
              img.loading = slot.hasAttribute('data-eager') ? 'eager' : 'lazy';
              img.width = 800; img.height = 1000;
              img.src = url(item.image);
              slot.appendChild(img);
              slot.classList.add('has-photo');
            }
            img.alt = (lang === 'en' ? item.alt_en : item.alt_nl) || t('ui.photo.alt');
          });
        }
        render();
        document.addEventListener('taol:langchange', render);
      })
      .catch(function () { /* geen foto's: elegante placeholder blijft zichtbaar */ });
  }

  /* ------------------------------------------- 3D-scènes (three.js, lazy) */
  function load3D() {
    if (!document.querySelector('canvas.scene-3d')) return;
    var go = function () {
      if (window.TAOL3D) { window.TAOL3D.init(document); return; }
      var s = document.createElement('script');
      s.src = url('/assets/js/scene-3d.js');
      s.async = true;
      document.head.appendChild(s);
    };
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1200 }); else setTimeout(go, 300);
  }

  /* ------------------------------------------- WhatsApp-knop: altijd contrast */
  // Ligt de knop op een donker (bruin) vlak, dan wordt hij wit; op een licht vlak bruin.
  function initWhatsAppContrast() {
    var float = document.querySelector('.whatsapp-float');
    var btn = float && float.querySelector('.whatsapp-btn');
    if (!btn) return;
    function bgOf(el) {
      while (el && el !== document.documentElement) {
        var c = getComputedStyle(el).backgroundColor;
        var m = c && c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
        if (m && (m[4] === undefined || Number(m[4]) > 0.5)) return [Number(m[1]), Number(m[2]), Number(m[3])];
        el = el.parentElement;
      }
      return [250, 248, 245];
    }
    var ticking = false;
    function check() {
      ticking = false;
      var r = btn.getBoundingClientRect();
      if (!r.width) return;
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      var stack = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
      var under = null;
      for (var i = 0; i < stack.length; i++) { if (!float.contains(stack[i])) { under = stack[i]; break; } }
      var rgb = bgOf(under);
      var lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
      float.classList.toggle('is-on-dark', lum < 0.45);
    }
    function queue() { if (!ticking) { ticking = true; requestAnimationFrame(check); } }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    check();
    setTimeout(check, 600);
  }

  /* -------------------------------------------------------------- overige */
  function setYear() {
    document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }

  function onReady(fn) { if (isReady) fn(); else readyCallbacks.push(fn); }

  window.TAOL = {
    t: t,
    get lang() { return lang; },
    setLang: setLang,
    link: link,
    url: url,
    observeReveal: observeReveal,
    observeDraw: observeDraw,
    initTilt: initTilt,
    onReady: onReady
  };

  /* -------------------------------------------------------------------- init */
  function init() {
    var jobs = [
      include('header-placeholder', url('/components/header' + SUFFIX + '.html')),
      include('footer-placeholder', url('/components/footer' + SUFFIX + '.html')),
      loadDict('nl')
    ];
    if (lang === 'en') jobs.push(loadDict('en'));

    Promise.all(jobs).then(function () {
      initHeader();
      initMenu();
      initDesktopNav();
      initLangSwitch();
      markActiveNav();
      buildWhatsAppLinks();
      initWhatsAppContrast();
      setYear();
      observeReveal(document);
      observeDraw(document);
      initTilt(document);
      loadLynnPhotos();
      load3D();
      isReady = true;
      readyCallbacks.splice(0).forEach(function (fn) { fn(); });
      document.dispatchEvent(new CustomEvent('taol:ready', { detail: { lang: lang } }));
      // Na laden: spring naar #anker (header/footer waren nog niet geladen)
      if (location.hash) {
        var target = document.getElementById(location.hash.slice(1));
        if (target) setTimeout(function () { target.scrollIntoView(); }, 60);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init(); // defer-scripts draaien NA DOMContentLoaded
  }
})();
