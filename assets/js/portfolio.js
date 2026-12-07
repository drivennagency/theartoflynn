/* ==========================================================================
   The Art of Lynn — portfolio.js
   Leest content/portfolio.json (beheerd door Lynn via het CMS) en toont:
   - [data-portfolio="full"]     → portfoliopagina: filters + horizontale rijen per look
   - [data-portfolio="service"]  → servicepagina: projecten van één service (data-service)
   - [data-portfolio="featured"] → homepage: uitgelichte / nieuwste projecten
   - img[data-service-cover]     → servicekaart krijgt eerste foto van die service
   Elke kaart heeft een slider die automatisch soepel doorloopt
   (na de laatste foto weer terug naar de eerste).
   ========================================================================== */
(function () {
  'use strict';

  var LOOKS = ['flawless', 'full-glam', 'zwart-wit', 'smokey-eye', 'bridal', 'night-out'];
  var SERVICES = ['bruiloft', 'fotoshoot', 'evenement', 'babyshower'];
  var SLIDE_MS = 4200;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SPRITE = null; // gezet in init: pad hangt af van de pagina
  var projects = [];

  function T() { return window.TAOL; }
  function t(k, v) { return T().t(k, v); }
  function lang() { return T().lang; }
  function icon(id) { return '<svg aria-hidden="true"><use href="' + SPRITE + id + '"/></svg>'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function field(p, key) {
    var l = lang();
    var v = p[l] && p[l][key];
    if (!v && p.nl) v = p.nl[key];  // val terug op Nederlands
    return v || '';
  }
  function images(p) {
    var list = Array.isArray(p.images) ? p.images : (p.images ? [p.images] : []);
    return list.map(function (i) { return window.TAOL.url(typeof i === 'string' ? i : (i && (i.image || i.src))); }).filter(Boolean);
  }
  function servicesOf(p) { return Array.isArray(p.services) ? p.services : (p.services ? [p.services] : []); }

  /* --------------------------------------------------------------- slider */
  var sliderObserver = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { var s = en.target._slider; if (s) s.setVisible(en.isIntersecting); });
  }, { threshold: 0.25 }) : null;

  function FadeSlider(el, opts) {
    this.el = el;
    this.slides = el.querySelectorAll('.fade-slider__slide');
    this.dots = el.querySelectorAll('.fade-slider__dots span');
    this.counter = el.querySelector('.fade-slider__count');
    this.i = 0;
    this.visible = !sliderObserver;
    this.paused = false;
    this.timer = null;
    this.auto = !reduce && this.slides.length > 1;
    el.style.setProperty('--slide-ms', SLIDE_MS + 'ms');
    el._slider = this;
    var self = this;
    if (opts && opts.offset) this.offset = opts.offset;
    if (this.slides.length > 1) {
      if (sliderObserver) sliderObserver.observe(el);
      el.addEventListener('pointerenter', function () { self.paused = true; self.stop(); });
      el.addEventListener('pointerleave', function () { self.paused = false; self.play(); });
      var prev = el.querySelector('[data-prev]'), next = el.querySelector('[data-next]');
      if (prev) prev.addEventListener('click', function (e) { e.stopPropagation(); self.go(self.i - 1); });
      if (next) next.addEventListener('click', function (e) { e.stopPropagation(); self.go(self.i + 1); });
      // Swipe op touch
      var sx = null;
      el.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
      el.addEventListener('touchend', function (e) {
        if (sx == null) return;
        var dx = e.changedTouches[0].clientX - sx;
        if (Math.abs(dx) > 40) self.go(self.i + (dx < 0 ? 1 : -1));
        sx = null;
      });
    }
    this.render();
  }
  FadeSlider.prototype.render = function () {
    var i = this.i;
    this.slides.forEach(function (s, n) { s.classList.toggle('is-active', n === i); });
    this.dots.forEach(function (d, n) {
      d.classList.remove('is-active'); void d.offsetWidth; // herstart animatie
      d.classList.toggle('is-active', n === i);
    });
    if (this.counter) this.counter.textContent = (i + 1) + ' / ' + this.slides.length;
  };
  FadeSlider.prototype.go = function (n) {
    var len = this.slides.length;
    this.i = (n + len) % len; // na de laatste weer naar de eerste
    this.render();
    this.play();
  };
  FadeSlider.prototype.stop = function () { clearTimeout(this.timer); this.timer = null; };
  FadeSlider.prototype.play = function () {
    this.stop();
    if (!this.auto || !this.visible || this.paused || document.hidden) return;
    var self = this;
    this.timer = setTimeout(function () { self.go(self.i + 1); }, SLIDE_MS + (this.offset || 0));
    this.offset = 0;
  };
  FadeSlider.prototype.setVisible = function (v) { this.visible = v; if (v) this.play(); else this.stop(); };
  document.addEventListener('visibilitychange', function () {
    document.querySelectorAll('.fade-slider').forEach(function (el) { if (el._slider) el._slider.play(); });
  });

  function sliderHtml(p, withNav, eager) {
    var imgs = images(p);
    var title = field(p, 'title');
    var lookLabel = p.look ? t('ui.look.' + p.look) : '';
    var html = '<div class="fade-slider" data-slider>';
    imgs.forEach(function (src, n) {
      html += '<img class="fade-slider__slide' + (n === 0 ? ' is-active' : '') + '" src="' + esc(src) + '" alt="' +
        esc(title + (lookLabel ? ', ' + lookLabel : '') + (imgs.length > 1 ? ' (' + (n + 1) + '/' + imgs.length + ')' : '')) +
        '" width="1200" height="1500" loading="' + (eager && n === 0 ? 'eager' : 'lazy') + '" decoding="async">';
    });
    if (imgs.length > 1) {
      html += '<span class="fade-slider__count">1 / ' + imgs.length + '</span><div class="fade-slider__dots" aria-hidden="true">';
      imgs.forEach(function () { html += '<span></span>'; });
      html += '</div>';
      if (withNav) {
        html += '<div class="fade-slider__nav"><button class="round-btn" type="button" data-prev aria-label="' + esc(t('ui.pf.prevPhoto')) + '">' + icon('i-arrow-left') +
          '</button><button class="round-btn" type="button" data-next aria-label="' + esc(t('ui.pf.nextPhoto')) + '">' + icon('i-arrow-right') + '</button></div>';
      }
    }
    return html + '</div>';
  }

  /* compact = kaartje: look + hoogstens één service (+N), zodat alle kaarten even rustig blijven */
  function tagsHtml(p, compact) {
    var html = '';
    if (p.look) html += '<span class="tag tag--gold">' + esc(t('ui.look.' + p.look)) + '</span>';
    var svcs = servicesOf(p);
    var max = compact ? (p.look ? 1 : 2) : svcs.length;
    svcs.slice(0, max).forEach(function (s) { html += '<span class="tag">' + esc(t('ui.service.' + s)) + '</span>'; });
    if (svcs.length > max) html += '<span class="tag">+' + (svcs.length - max) + '</span>';
    return html;
  }

  /* ----------------------------------------------------------------- card */
  function cardHtml(p, idx) {
    var title = field(p, 'title');
    var text = field(p, 'text');
    return '<article class="project-card" data-project="' + idx + '">' +
      sliderHtml(p, false, false) +
      '<div class="project-card__body">' +
      '<div class="project-card__meta">' + tagsHtml(p, true) + '</div>' +
      '<h3>' + esc(title) + '</h3>' +
      (text ? '<p>' + esc(text) + '</p>' : '') +
      '<div class="project-card__foot">' +
      (p.logo ? '<img class="project-card__logo" src="' + esc(window.TAOL.url(p.logo)) + '" alt="' + esc(p.client || t('ui.pf.logo')) + '" width="110" height="34" loading="lazy">' : '<span></span>') +
      '<button class="project-card__open" type="button" data-open="' + idx + '">' + esc(t('ui.pf.view')) + icon('i-arrow') + '</button>' +
      '</div></div></article>';
  }

  function mountSliders(root) {
    var n = 0;
    root.querySelectorAll('.fade-slider:not([data-ready])').forEach(function (el) {
      el.setAttribute('data-ready', '');
      // Kleine vertraging per kaart zodat niet alle sliders tegelijk wisselen
      new FadeSlider(el, { offset: (n++ % 4) * 650 });
    });
  }

  /* ------------------------------------------------------------------ row */
  function rowHtml(id, title, list, headingTag) {
    var h = headingTag || 'h2';
    var html = '<section class="pf-row reveal" aria-labelledby="pf-' + id + '">' +
      '<div class="pf-row__head"><div><' + h + ' id="pf-' + id + '">' + title + '</' + h + '>' +
      '<p class="pf-row__count">' + esc(t(list.length === 1 ? 'ui.pf.count1' : 'ui.pf.count', { n: list.length })) + '</p></div>' +
      '<div class="pf-row__nav"><button class="round-btn" type="button" data-scroll="-1" aria-label="' + esc(t('ui.pf.prev')) + '">' + icon('i-arrow-left') +
      '</button><button class="round-btn" type="button" data-scroll="1" aria-label="' + esc(t('ui.pf.next')) + '">' + icon('i-arrow-right') + '</button></div></div>' +
      '<div class="pf-track" tabindex="0" role="list">';
    list.forEach(function (p) { html += '<div role="listitem">' + cardHtml(p, projects.indexOf(p)) + '</div>'; });
    return html + '</div></section>';
  }

  function wireRows(root) {
    root.querySelectorAll('.pf-row').forEach(function (row) {
      var track = row.querySelector('.pf-track');
      var prev = row.querySelector('[data-scroll="-1"]');
      var next = row.querySelector('[data-scroll="1"]');
      function update() {
        var max = track.scrollWidth - track.clientWidth - 4;
        prev.disabled = track.scrollLeft <= 4;
        next.disabled = track.scrollLeft >= max;
        row.querySelector('.pf-row__nav').style.visibility = max <= 0 ? 'hidden' : '';
      }
      [prev, next].forEach(function (b) {
        b.addEventListener('click', function () {
          track.scrollBy({ left: Number(b.getAttribute('data-scroll')) * track.clientWidth * 0.85, behavior: reduce ? 'auto' : 'smooth' });
        });
      });
      track.addEventListener('scroll', function () { requestAnimationFrame(update); }, { passive: true });
      window.addEventListener('resize', update, { passive: true });
      update();
    });
    root.querySelectorAll('[data-open]').forEach(function (b) {
      b.addEventListener('click', function () { openDialog(projects[Number(b.getAttribute('data-open'))]); });
    });
    root.querySelectorAll('.project-card .fade-slider').forEach(function (s) {
      s.style.cursor = 'pointer';
      s.addEventListener('click', function () {
        var card = s.closest('.project-card');
        openDialog(projects[Number(card.getAttribute('data-project'))]);
      });
    });
    mountSliders(root);
    T().observeReveal(root);
  }

  /* --------------------------------------------------------------- dialog */
  var dialog = null;
  function openDialog(p) {
    if (!p) return;
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'project-dialog';
      document.body.appendChild(dialog);
      dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
      dialog.addEventListener('close', function () { document.body.classList.remove('dialog-open'); });
    }
    var svc = servicesOf(p)[0] || '';
    var contactHref = window.TAOL.link('/contact.html') + '?service=' + encodeURIComponent(svc) + (p.look ? '&look=' + encodeURIComponent(p.look) : '');
    var date = p.date ? new Date(p.date) : null;
    var dateStr = date && !isNaN(date) ? date.toLocaleDateString(lang() === 'en' ? 'en-GB' : 'nl-NL', { month: 'long', year: 'numeric' }) : '';
    dialog.innerHTML =
      '<button class="project-dialog__close" type="button" aria-label="' + esc(t('ui.pf.close')) + '">' + icon('i-close') + '</button>' +
      '<div class="project-dialog__grid">' + sliderHtml(p, true, true) +
      '<div class="project-dialog__body">' +
      '<div class="project-card__meta">' + tagsHtml(p) + '</div>' +
      '<h2>' + esc(field(p, 'title')) + '</h2>' +
      (dateStr || p.client ? '<p class="muted" style="margin:0;font-size:.85rem;letter-spacing:.08em">' + esc([p.client, dateStr].filter(Boolean).join(' · ')) + '</p>' : '') +
      (field(p, 'text') ? '<div class="project-dialog__text">' + esc(field(p, 'text')) + '</div>' : '') +
      (p.logo ? '<img class="project-dialog__logo" src="' + esc(window.TAOL.url(p.logo)) + '" alt="' + esc(p.client || t('ui.pf.logo')) + '" loading="lazy" width="180" height="56">' : '') +
      '<div class="btn-row" style="margin-top:auto;padding-top:1rem">' +
      '<a class="btn" href="' + contactHref + '">' + esc(t('ui.pf.want')) + '</a>' +
      '<a class="btn btn--outline" data-wa-dialog href="#">' + icon('i-whatsapp') + 'WhatsApp</a>' +
      '</div></div></div>';
    var waMsg = t('ui.wa.look', { look: p.look ? t('ui.look.' + p.look) : field(p, 'title') });
    dialog.querySelector('[data-wa-dialog]').setAttribute('href', 'https://wa.me/31628245410?text=' + encodeURIComponent(waMsg));
    dialog.querySelector('[data-wa-dialog]').setAttribute('target', '_blank');
    dialog.querySelector('[data-wa-dialog]').setAttribute('rel', 'noopener');
    dialog.querySelector('.project-dialog__close').addEventListener('click', function () { dialog.close(); });
    var s = dialog.querySelector('.fade-slider');
    new FadeSlider(s, {}).setVisible(true);
    document.body.classList.add('dialog-open');
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  }

  /* -------------------------------------------------------- full portfolio */
  function renderFull(mount) {
    var params = new URLSearchParams(location.search);
    var state = {
      look: LOOKS.indexOf(params.get('look')) > -1 ? params.get('look') : 'all',
      service: SERVICES.indexOf(params.get('service')) > -1 ? params.get('service') : 'all'
    };
    var filtersEl = mount.querySelector('[data-pf-filters]');
    var rowsEl = mount.querySelector('[data-pf-rows]');

    function chips(kind, values, current, pool) {
      var html = '<button class="chip" type="button" data-' + kind + '="all" aria-pressed="' + (current === 'all') + '">' + esc(t('ui.pf.all')) + '</button>';
      values.forEach(function (v) {
        var n = pool.filter(function (p) { return kind === 'look' ? p.look === v : servicesOf(p).indexOf(v) > -1; }).length;
        html += '<button class="chip" type="button" data-' + kind + '="' + v + '" aria-pressed="' + (current === v) + '">' +
          esc(t('ui.' + (kind === 'look' ? 'look.' : 'service.') + v)) + ' <span class="count">' + n + '</span></button>';
      });
      return html;
    }

    function draw() {
      var bySvc = projects.filter(function (p) { return state.service === 'all' || servicesOf(p).indexOf(state.service) > -1; });
      var byLook = projects.filter(function (p) { return state.look === 'all' || p.look === state.look; });
      filtersEl.innerHTML =
        '<span class="pf-filters__label">' + esc(t('ui.pf.byLook')) + '</span><div class="chip-row" role="group" aria-label="' + esc(t('ui.pf.byLook')) + '">' + chips('look', LOOKS, state.look, bySvc) + '</div>' +
        '<span class="pf-filters__label">' + esc(t('ui.pf.byOccasion')) + '</span><div class="chip-row" role="group" aria-label="' + esc(t('ui.pf.byOccasion')) + '">' + chips('service', SERVICES, state.service, byLook) + '</div>';

      var looks = state.look === 'all' ? LOOKS : [state.look];
      var html = '';
      looks.forEach(function (look) {
        var list = bySvc.filter(function (p) { return p.look === look; });
        if (!list.length) return;
        var parts = t('ui.look.' + look);
        html += rowHtml(look, esc(parts) + ' <span class="script">' + esc(t('ui.pf.makeup')) + '</span>', list, 'h2');
      });
      // Projecten zonder (geldige) look
      var other = bySvc.filter(function (p) { return LOOKS.indexOf(p.look) === -1; });
      if (state.look === 'all' && other.length) html += rowHtml('overig', esc(t('ui.pf.other')), other, 'h2');

      if (!html) {
        html = '<div class="empty-state reveal"><svg class="usp__icon" aria-hidden="true"><use href="' + SPRITE + 'i-sparkle"/></svg>' +
          '<h3>' + esc(t(projects.length ? 'ui.pf.emptyFilter' : 'ui.pf.empty')) + '</h3><p>' + esc(t(projects.length ? 'ui.pf.emptyFilterText' : 'ui.pf.emptyText')) + '</p>' +
          '<div class="btn-row btn-row--center"><a class="btn" href="' + window.TAOL.link('/contact.html') + '">' + esc(t('ui.cta.book')) + '</a>' +
          (projects.length ? '<button class="btn btn--outline" type="button" data-reset>' + esc(t('ui.pf.reset')) + '</button>' : '') + '</div></div>';
      }
      rowsEl.innerHTML = html;
      wireRows(rowsEl);
      var reset = rowsEl.querySelector('[data-reset]');
      if (reset) reset.addEventListener('click', function () { state.look = 'all'; state.service = 'all'; sync(); });

      filtersEl.querySelectorAll('[data-look]').forEach(function (b) {
        b.addEventListener('click', function () { state.look = b.getAttribute('data-look'); sync(); });
      });
      filtersEl.querySelectorAll('[data-service]').forEach(function (b) {
        b.addEventListener('click', function () { state.service = b.getAttribute('data-service'); sync(); });
      });
    }
    function sync() {
      var q = new URLSearchParams();
      if (state.look !== 'all') q.set('look', state.look);
      if (state.service !== 'all') q.set('service', state.service);
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
      draw();
    }
    draw();
    document.addEventListener('taol:langchange', draw);
  }

  /* --------------------------------------------------- service / featured */
  function renderSubset(mount, list, titleKey) {
    var section = mount.closest('[data-pf-section]');
    if (!list.length) { if (section) section.hidden = true; return; }
    if (section) section.hidden = false;
    function draw() {
      mount.innerHTML = rowHtml(mount.getAttribute('data-row-id') || 'sel', esc(t(titleKey)), list, 'h3');
      wireRows(mount);
    }
    draw();
    document.addEventListener('taol:langchange', draw);
  }

  function setCovers() {
    document.querySelectorAll('img[data-service-cover]').forEach(function (img) {
      var svc = img.getAttribute('data-service-cover');
      var p = projects.find(function (x) { return servicesOf(x).indexOf(svc) > -1 && images(x).length; });
      if (p) img.src = images(p)[0];
    });
  }

  /* ---------------------------------------------------------------- init */
  function init() {
    SPRITE = window.TAOL.url('/assets/icons/sprite.svg') + '#';
    var mounts = document.querySelectorAll('[data-portfolio]');
    var covers = document.querySelectorAll('img[data-service-cover]');
    if (!mounts.length && !covers.length) return;
    fetch(window.TAOL.url('/content/portfolio.json'), { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : { projects: [] }; })
      .catch(function () { return { projects: [] }; })
      .then(function (data) {
        projects = (data.projects || [])
          .filter(function (p) { return p && p.published !== false && images(p).length; })
          .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
        setCovers();
        mounts.forEach(function (m) {
          var kind = m.getAttribute('data-portfolio');
          if (kind === 'full') renderFull(m);
          if (kind === 'service') {
            var svc = m.getAttribute('data-service');
            renderSubset(m, projects.filter(function (p) { return servicesOf(p).indexOf(svc) > -1; }).slice(0, 12), 'ui.pf.serviceRow');
          }
          if (kind === 'featured') {
            var featured = projects.filter(function (p) { return p.featured; });
            renderSubset(m, (featured.length ? featured : projects).slice(0, 12), 'ui.pf.featuredRow');
          }
        });
      });
  }

  function start() { if (window.TAOL) window.TAOL.onReady(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
