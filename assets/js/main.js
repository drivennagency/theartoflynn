/* ==========================================================================
   The Art of Lynn — main.js
   - Laadt header & footer (components/) via fetch()
   - Taalwissel NL/EN (assets/lang/*.json), onthouden in localStorage
   - Header wit → bruin bij scrollen, hamburgermenu (Escape sluit)
   - WhatsApp-links met klaargezet bericht, scroll-animaties, 3D-tilt
   - Foto's van Lynn uit content/fotos.json (beheerd via Sveltia CMS)
   ========================================================================== */
(function () {
  'use strict';

  var LANG_KEY = 'taol-lang';
  var WA_NUMBER = '31628245410';
  var dicts = {};
  var origText = new WeakMap();
  var origHtml = new WeakMap();
  var origAttr = new WeakMap();
  var readyCallbacks = [];
  var isReady = false;
  var origTitle = document.title;
  var metaDesc = document.querySelector('meta[name="description"]');
  var origDesc = metaDesc ? metaDesc.getAttribute('content') : '';

  function getStoredLang() {
    try { return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'nl'; } catch (e) { return 'nl'; }
  }
  var lang = getStoredLang();

  function loadDict(l) {
    if (dicts[l]) return Promise.resolve(dicts[l]);
    return fetch('/assets/lang/' + l + '.json', { cache: 'no-cache' })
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

  /** Pas vertalingen toe op alle elementen met data-i18n / data-i18n-html / data-i18n-attr. */
  function applyI18n(root) {
    root = root || document;
    var en = lang === 'en' ? (dicts.en || {}) : null;

    root.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (!origText.has(el)) origText.set(el, el.textContent);
      var k = el.getAttribute('data-i18n');
      el.textContent = en && en[k] != null ? en[k] : origText.get(el);
    });
    root.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      if (!origHtml.has(el)) origHtml.set(el, el.innerHTML);
      var k = el.getAttribute('data-i18n-html');
      el.innerHTML = en && en[k] != null ? en[k] : origHtml.get(el);
    });
    root.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      if (!origAttr.has(el)) origAttr.set(el, {});
      var store = origAttr.get(el);
      el.getAttribute('data-i18n-attr').split('|').forEach(function (pair) {
        var parts = pair.split(':');
        var attr = parts[0], k = parts[1];
        if (!(attr in store)) store[attr] = el.getAttribute(attr);
        el.setAttribute(attr, en && en[k] != null ? en[k] : store[attr]);
      });
    });

    if (root === document) {
      var page = document.body.getAttribute('data-page');
      document.documentElement.lang = lang;
      if (en && en['meta.' + page + '.title']) document.title = en['meta.' + page + '.title'];
      else document.title = origTitle;
      if (metaDesc) metaDesc.setAttribute('content', en && en['meta.' + page + '.description'] ? en['meta.' + page + '.description'] : origDesc);
    }
  }

  function setLang(l) {
    if (l === lang) return;
    lang = l;
    try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* privémodus */ }
    loadDict(l).then(function () {
      applyI18n(document);
      updateLangUi();
      buildWhatsAppLinks();
      document.dispatchEvent(new CustomEvent('taol:langchange', { detail: { lang: l } }));
    });
  }

  /* ---------------------------------------------------------------- includes */
  function include(id, url) {
    var el = document.getElementById(id);
    if (!el) return Promise.resolve();
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) { el.innerHTML = html; })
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
      if (window.TAOLSilk) window.TAOLSilk.init();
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
    mobileMenu.querySelectorAll('a').forEach(function (link) { link.addEventListener('click', closeMenu); });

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
        opt.addEventListener('click', function () { setLang(opt.getAttribute('data-lang')); close(); btn.focus(); });
      });
      document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    });
    updateLangUi();
  }

  /* --------------------------------------------------------- actieve pagina */
  function markActiveNav() {
    var page = document.body.getAttribute('data-page');
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === page) a.setAttribute('aria-current', 'page');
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
    fetch('/content/fotos.json', { cache: 'no-cache' })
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
              img.src = item.image;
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

  /* -------------------------------------------------------------- overige */
  function setYear() {
    document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }

  function onReady(fn) { if (isReady) fn(); else readyCallbacks.push(fn); }

  window.TAOL = {
    t: t,
    get lang() { return lang; },
    setLang: setLang,
    applyI18n: applyI18n,
    observeReveal: observeReveal,
    initTilt: initTilt,
    onReady: onReady
  };

  /* -------------------------------------------------------------------- init */
  function init() {
    var jobs = [
      include('header-placeholder', '/components/header.html'),
      include('footer-placeholder', '/components/footer.html'),
      loadDict('nl')
    ];
    if (lang === 'en') jobs.push(loadDict('en'));

    Promise.all(jobs).then(function () {
      if (lang === 'en') applyI18n(document);
      initHeader();
      initMenu();
      initLangSwitch();
      markActiveNav();
      buildWhatsAppLinks();
      setYear();
      observeReveal(document);
      initTilt(document);
      loadLynnPhotos();
      if (window.TAOLSilk) window.TAOLSilk.init();
      document.documentElement.classList.remove('lang-pending');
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
