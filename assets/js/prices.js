/* ==========================================================================
   The Art of Lynn — prices.js
   Leest content/prijzen.json (aanpasbaar via Sveltia CMS) en toont:
   - [data-prices="all"]        → volledige prijslijst
   - [data-prices="<categorie>"] → één categorie (bv. op een servicepagina)
   - [data-price-from="<cat>"]  → laagste prijs van een categorie ("€ 55")
   ========================================================================== */
(function () {
  'use strict';

  var data = null;
  function t(k, v) { return window.TAOL.t(k, v); }
  function lang() { return window.TAOL.lang; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function L(obj, key) {
    if (!obj) return '';
    var v = obj[lang()] && obj[lang()][key];
    if (!v && obj.nl) v = obj.nl[key];
    return v || '';
  }

  function money(n) {
    var loc = lang() === 'en' ? 'en-GB' : 'nl-NL';
    var dec = Math.round(n * 100) % 100 !== 0;
    return new Intl.NumberFormat(loc, { style: 'currency', currency: 'EUR', minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: 2 }).format(n);
  }
  function hours(min) {
    var h = Math.round((min / 60) * 100) / 100;
    var s = String(h);
    return lang() === 'en' ? s : s.replace('.', ',');
  }
  function duration(item) {
    var a = Number(item.duration_min) || 0, b = Number(item.duration_max) || 0;
    if (!a) return '';
    var unitH = lang() === 'en' ? (b || a) === 60 ? 'hr' : 'hrs' : 'uur';
    if (b && b !== a) return '± ' + hours(a) + (lang() === 'en' ? ' to ' : ' tot ') + hours(b) + ' ' + unitH;
    if (a < 60) return '± ' + a + ' min';
    return '± ' + hours(a) + ' ' + unitH;
  }
  function priceHtml(item) {
    if (L(item, 'label')) return esc(L(item, 'label'));
    if (item.on_request || item.price == null || item.price === '') return esc(t('ui.price.onRequest'));
    var html = '';
    if (item.from) html += '<small>' + esc(t('ui.price.from')) + '</small>';
    html += money(Number(item.price));
    var suffix = L(item, 'suffix');
    if (suffix) html += ' <small style="display:inline">' + esc(suffix) + '</small>';
    return html;
  }

  function catHtml(cat, dark, withLink) {
    var html = '<article class="price-cat' + (dark ? ' price-cat--dark' : '') + ' reveal" id="prijs-' + esc(cat.id) + '">' +
      '<header class="price-cat__head"><' + (withLink ? 'h2' : 'h3') + '>' + esc(L(cat, 'title')) + '</' + (withLink ? 'h2' : 'h3') + '>' + (L(cat, 'text') ? '<p>' + esc(L(cat, 'text')) + '</p>' : '') + '</header>' +
      '<ul class="price-list" role="list">';
    (cat.items || []).forEach(function (item) {
      var dur = duration(item), note = L(item, 'note');
      html += '<li class="price-item"><span class="price-item__name">' + esc(L(item, 'name')) + '</span>' +
        '<span class="price-item__price">' + priceHtml(item) + '</span>';
      if (dur || note) {
        html += '<span class="price-item__meta">' +
          (dur ? '<span class="dur"><svg aria-hidden="true"><use href="' + window.TAOL.url('/assets/icons/sprite.svg') + '#i-clock"/></svg>' + esc(dur) + '</span>' : '') +
          (note ? '<span>' + esc(note) + '</span>' : '') + '</span>';
      }
      html += '</li>';
    });
    html += '</ul>';
    if (withLink && cat.link) {
      html += '<a class="link-arrow" href="' + esc(window.TAOL.link(cat.link)) + '"><span>' + esc(t('ui.price.more')) + '</span><svg aria-hidden="true"><use href="' + window.TAOL.url('/assets/icons/sprite.svg') + '#i-arrow"/></svg></a>';
    }
    return html + '</article>';
  }

  function render() {
    if (!data) return;
    var cats = data.categories || [];
    document.querySelectorAll('[data-prices]').forEach(function (el) {
      var which = el.getAttribute('data-prices');
      var dark = el.hasAttribute('data-dark');
      if (which === 'all') {
        el.innerHTML = cats.map(function (c) { return catHtml(c, c.id === 'extra', true); }).join('');
      } else {
        var cat = cats.find(function (c) { return c.id === which; });
        el.innerHTML = cat ? catHtml(cat, dark, false) : '';
      }
      window.TAOL.observeReveal(el);
    });
    document.querySelectorAll('[data-price-from]').forEach(function (el) {
      var cat = cats.find(function (c) { return c.id === el.getAttribute('data-price-from'); });
      if (!cat) return;
      var nums = (cat.items || []).filter(function (i) { return !i.on_request && i.price !== '' && i.price != null && !i.extra; }).map(function (i) { return Number(i.price); });
      if (cat.from_price) el.textContent = money(Number(cat.from_price));
      else if (nums.length) el.textContent = money(Math.min.apply(null, nums));
    });
    var foot = document.querySelector('[data-price-footnote]');
    if (foot && data.footnote) foot.textContent = L({ nl: { v: data.footnote.nl }, en: { v: data.footnote.en } }, 'v');
  }

  function init() {
    if (!document.querySelector('[data-prices], [data-price-from]')) return;
    fetch(window.TAOL.url('/content/prijzen.json'), { cache: 'no-cache' })
      .then(function (r) { return r.json(); })
      .then(function (d) { data = d; render(); document.addEventListener('taol:langchange', render); })
      .catch(function () { /* statische fallback-tekst blijft staan */ });
  }

  function start() { window.TAOL.onReady(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
