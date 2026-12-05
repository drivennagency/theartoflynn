/* ==========================================================================
   The Art of Lynn — contact-form.js
   Formspree (AJAX) met:
   - Botfilter: honeypot (_gotcha) + tijdcheck + interactiecheck
   - Voorinvullen via URL (?service=…&look=…)
   - "Anders"-veld verschijnt bij keuze "Anders"
   - Laad- en verzendanimatie
   ========================================================================== */
(function () {
  'use strict';

  var ENDPOINT = 'https://formspree.io/f/xwlbkvlg';
  var MIN_FILL_MS = 4000;
  var SERVICE_MAP = { bruiloft: 'bruidsmake-up', fotoshoot: 'fotoshoot', evenement: 'evenement', babyshower: 'babyshower' };

  function t(k, v) { return window.TAOL.t(k, v); }

  function init() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var card = form.closest('.form-card');
    var btn = form.querySelector('.submit-btn');
    var status = form.querySelector('.form-status');
    var select = form.querySelector('#f-service');
    var otherWrap = form.querySelector('#f-other-wrap');
    var otherInput = form.querySelector('#f-other');
    var dateInput = form.querySelector('#f-date');
    var started = Date.now();
    var humanSignals = 0;

    ['keydown', 'pointerdown', 'touchstart', 'input'].forEach(function (ev) {
      form.addEventListener(ev, function () { humanSignals++; }, { passive: true });
    });

    // Datum: niet in het verleden
    if (dateInput) {
      var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      dateInput.min = d.toISOString().slice(0, 10);
    }

    // Voorinvullen vanuit de URL
    var params = new URLSearchParams(location.search);
    var svc = params.get('service');
    if (svc && select) {
      var val = SERVICE_MAP[svc] || svc;
      if (select.querySelector('option[value="' + val + '"]')) select.value = val;
    }
    var look = params.get('look');
    if (look) {
      var lookField = form.querySelector('[name="look"]');
      if (lookField) lookField.value = look;
      var notes = form.querySelector('#f-notes');
      if (notes && !notes.value) notes.value = t('ui.form.lookPrefill', { look: t('ui.look.' + look) });
    }

    function toggleOther() {
      var show = select && select.value === 'anders';
      otherWrap.classList.toggle('field--hidden', !show);
      otherWrap.classList.toggle('field--reveal', show);
      otherInput.required = show;
      if (!show) otherInput.value = '';
    }
    if (select) { select.addEventListener('change', toggleOther); toggleOther(); }

    // Validatie met eigen (tweetalige) meldingen
    function fieldError(input) {
      var v = input.validity;
      if (v.valueMissing) return t(input.type === 'checkbox' ? 'ui.form.errConsent' : 'ui.form.errRequired');
      if (v.typeMismatch && input.type === 'email') return t('ui.form.errEmail');
      if (v.patternMismatch && input.type === 'tel') return t('ui.form.errPhone');
      if (v.rangeUnderflow) return t('ui.form.errDate');
      return '';
    }
    function showError(input) {
      var wrap = input.closest('.field') || input.closest('.check');
      var msg = fieldError(input);
      var holder = wrap && wrap.querySelector('.field__error');
      if (wrap) wrap.classList.toggle('is-invalid', !!msg);
      if (holder) holder.textContent = msg;
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      return !msg;
    }
    form.querySelectorAll('input, select, textarea').forEach(function (input) {
      if (input.closest('.hp-field') || input.type === 'hidden') return;
      input.addEventListener('blur', function () { if (input.value || input.type === 'checkbox') showError(input); });
      input.addEventListener('input', function () { if (input.getAttribute('aria-invalid') === 'true') showError(input); });
    });

    function fakeSuccess() { finish(); }

    function finish() {
      var name = (form.querySelector('#f-first') || {}).value || '';
      var title = card.querySelector('[data-success-title]');
      if (title) title.textContent = name ? t('ui.form.thanksName', { name: name }) : t('ui.form.thanks');
      card.classList.add('is-sent');
      btn.classList.remove('is-loading');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      form.reset();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.textContent = '';

      var ok = true, firstBad = null;
      form.querySelectorAll('input, select, textarea').forEach(function (input) {
        if (input.closest('.hp-field') || input.type === 'hidden' || input.closest('.field--hidden')) return;
        if (!showError(input)) { ok = false; if (!firstBad) firstBad = input; }
      });
      if (!ok) { firstBad.focus(); status.textContent = t('ui.form.errCheck'); return; }

      // ---- Botfilter ----
      var hp = form.querySelector('[name="_gotcha"]');
      if (hp && hp.value) return fakeSuccess();                 // honeypot ingevuld
      if (Date.now() - started < MIN_FILL_MS) return fakeSuccess(); // te snel ingevuld
      if (humanSignals < 3) return fakeSuccess();               // geen menselijke interactie

      var fd = new FormData(form);
      var svcLabel = select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : '';
      fd.set('_subject', 'Nieuwe aanvraag via website – ' + svcLabel + ' – ' + fd.get('voornaam') + ' ' + fd.get('achternaam'));
      fd.set('taal', window.TAOL.lang.toUpperCase());
      fd.set('service', svcLabel + (fd.get('service_anders') ? ': ' + fd.get('service_anders') : ''));
      fd.delete('service_anders');
      fd.delete('privacy');
      fd.set('privacy_akkoord', 'Ja');

      btn.classList.add('is-loading');
      btn.setAttribute('aria-busy', 'true');

      fetch(ENDPOINT, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (json) { return { ok: r.ok, json: json }; });
        })
        .then(function (res) {
          btn.removeAttribute('aria-busy');
          if (res.ok) { finish(); return; }
          btn.classList.remove('is-loading');
          var msg = res.json && res.json.errors ? res.json.errors.map(function (er) { return er.message; }).join(' ') : '';
          status.textContent = t('ui.form.errSend') + (msg ? ' (' + msg + ')' : '');
        })
        .catch(function () {
          btn.classList.remove('is-loading');
          btn.removeAttribute('aria-busy');
          status.textContent = t('ui.form.errNetwork');
        });
    });

    var again = card.querySelector('[data-form-again]');
    if (again) again.addEventListener('click', function () {
      card.classList.remove('is-sent');
      started = Date.now(); humanSignals = 0;
      toggleOther();
      form.querySelector('input').focus();
    });
  }

  function start() { window.TAOL.onReady(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
