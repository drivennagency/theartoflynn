# The Art of Lynn – website

Website voor **The Art of Lynn**, make-up artist Lynn van Wijk ('s-Gravenzande).
Puur HTML + CSS + vanilla JavaScript: geen installatie en geen buildstap. Tweetalig (NL/EN), met
Sveltia CMS waarmee Lynn zelf het portfolio, de prijslijst en haar foto's beheert.

## Mappenstructuur

```
├── index.html                    Home
├── over-mij.html                 Over mij
├── services.html                 Overzicht services
├── services/
│   ├── bruidsmake-up.html
│   ├── fotoshoot-make-up.html
│   ├── evenementen-feesten.html
│   └── babyshower-make-up.html
├── portfolio.html                Portfolio (filters per look + gelegenheid, horizontale rijen)
├── prijslijst.html
├── contact.html                  Formspree-formulier met botfilter
├── algemene-voorwaarden.html
├── betaling-annulering.html      Aanbetaling & annuleringsvoorwaarden
├── privacyverklaring.html        (noindex)
├── 404.html
├── components/
│   ├── header.html               Header + hamburgermenu (via fetch() geladen)
│   └── footer.html               Afsluitende CTA + footer + WhatsApp-knop
├── assets/
│   ├── css/  base.css · layout.css · components.css · pages.css
│   ├── js/   main.js · silk-3d.js · portfolio.js · prices.js · contact-form.js
│   ├── lang/ nl.json · en.json   Vertalingen
│   ├── fonts/                    Zelf gehoste lettertypen (geen Google Fonts → AVG-vriendelijk)
│   ├── icons/sprite.svg          Alle iconen
│   └── images/                   Logo's, favicon, og-image, satijn-texturen
├── content/                      ← beheerd via het CMS
│   ├── portfolio.json
│   ├── prijzen.json
│   └── fotos.json
├── uploads/                      ← foto's die via het CMS worden geüpload
├── admin/                        Sveltia CMS (index.html + config.yml)
├── sitemap.xml · robots.txt · llms.txt · site.webmanifest · favicon.ico
└── netlify.toml
```

## Lokaal bekijken

Header en footer worden met `fetch()` geladen, dus open de site via een lokale server (niet via `file://`):

```bash
python3 -m http.server 8080
```

Ga daarna naar http://localhost:8080.

## Livegang (Netlify)

1. Koppel deze GitHub-repository in Netlify (*Add new site → Import from Git*). Build command: leeg. Publish directory: `.`.
2. Koppel het domein. Is dat **niet** `theartoflynn.nl`? Vervang het dan overal (zoek op `theartoflynn.nl`):
   `*.html` (canonical en og-tags), `sitemap.xml`, `robots.txt`, `llms.txt` en `admin/config.yml`.
3. Het CMS werkt met de branch `main` (zie `admin/config.yml`). Merge deze ontwikkelbranch dus naar `main`.

## Sveltia CMS: zo voegt Lynn content toe

Ga naar `https://<domein>/admin/`.

- **Inloggen**: Lynn heeft een GitHub-account nodig met schrijfrechten op deze repository.
  - Snelste optie: *Sign in with Token*, met een GitHub *fine-grained personal access token* (alleen deze repo, met *Contents: Read and write*).
  - Of "Inloggen met GitHub": zet de gratis [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth) Cloudflare Worker op en vul `base_url` in `admin/config.yml` in.
- **Portfolio**: per project kiest Lynn een *look* (de rij in het portfolio) en één of meer *services*. Het project verschijnt dan automatisch op het portfolio **én** op die servicepagina('s). Meerdere vierkante foto's lopen automatisch in elkaar over. Verder: tekst in NL en EN, en optioneel een bedrijfslogo en klantnaam. Met "Uitlichten op de homepage" komt het project op de homepage.
- **Foto's van Lynn**: vier vakken (homepage en Over mij). Zolang een vak leeg is, toont de site een stijlvolle placeholder.
- **Prijslijst**: prijzen, duur, toelichting en "op aanvraag" per behandeling. De wijzigingen verschijnen op de prijslijst, de servicepagina's en de homepage.

Geüploade foto's worden automatisch verkleind tot maximaal 2000 px en omgezet naar WebP.

## Vertalingen (NL / EN)

- De Nederlandse tekst staat in de HTML. Elementen met `data-i18n="sleutel"` krijgen de Engelse tekst uit `assets/lang/en.json`.
- `data-i18n-html` wordt gebruikt voor tekst met opmaak en `data-i18n-attr="aria-label:sleutel"` voor attributen.
- Teksten die door JavaScript worden gemaakt (portfolio, formulier, WhatsApp) staan onder `ui.*` in `nl.json` en `en.json`.
- De taalkeuze wordt onthouden in de browser (localStorage).
- Pas je een Nederlandse tekst aan? Werk dan ook de bijbehorende sleutel in `en.json` bij.

## Contactformulier (Formspree)

- Endpoint: `https://formspree.io/f/xwlbkvlg` (zie `assets/js/contact-form.js`).
- Botfilter: een honeypot (`_gotcha`), een tijdscheck (minimaal 4 seconden), een interactiecheck, en daarnaast de spamfilter van Formspree.
- Controleer in Formspree dat de meldingen naar Lynnvwijk8@gmail.com gaan.

## WhatsApp

Nummer +31 6 28 24 54 10, met een klaargezet bericht per taal. Op servicepagina's noemt het bericht automatisch de dienst, en in het portfolio de gekozen look.

## Nog te doen / te controleren

- [ ] Foto's van Lynn toevoegen via het CMS (Foto's van Lynn)
- [ ] Portfolio vullen via het CMS
- [ ] Instagram-account `@theartoflynn` aanmaken (de link staat al klaar)
- [ ] Prijzen definitief maken (CMS → Prijslijst)
- [ ] Algemene voorwaarden, annuleringsvoorwaarden en privacyverklaring laten nalezen. Dit zijn zorgvuldige voorstellen, geen juridisch advies.
- [ ] Na livegang: Google Search Console + Google Bedrijfsprofiel aanmaken en de sitemap indienen
