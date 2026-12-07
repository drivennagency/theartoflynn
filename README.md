# The Art of Lynn: website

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
├── en/                           Engelse versie (eigen URL's voor SEO): index, about, services/…,
│                                 portfolio, prices, contact, terms, payment-cancellation, privacy, 404
├── components/
│   ├── header.html / header.en.html   Header: desktopnavigatie (vanaf 1100px) + hamburgermenu (mobiel/tablet)
│   └── footer.html / footer.en.html   Afsluitende CTA + footer + WhatsApp-knop
├── assets/
│   ├── css/  base.css · layout.css · components.css · pages.css
│   ├── js/   main.js · scene-3d.js (three.js, gebundeld) · portfolio.js · prices.js · contact-form.js
│   ├── lang/ nl.json · en.json   Teksten die JavaScript maakt (portfolio, formulier, WhatsApp)
│   ├── fonts/                    Zelf gehost: Plus Jakarta Sans (koppen), Inter (tekst), Playfair Display italic (accent)
│   ├── icons/sprite.svg          Alle iconen (lijniconen die zichzelf tekenen: class="draw")
│   └── images/                   Logo's, favicon, og-image, satijn-texturen
├── content/                      ← beheerd via het CMS
│   ├── portfolio.json
│   ├── prijzen.json
│   └── fotos.json
├── uploads/                      ← foto's die via het CMS worden geüpload
├── admin/                        Sveltia CMS (index.html + config.yml)
├── src/                          Bron van de 3D-scènes (scene-3d.js) + bouwscript
├── sitemap.xml · robots.txt · llms.txt · site.webmanifest · favicon.ico
└── netlify.toml
```

## Lokaal bekijken

Header en footer worden met `fetch()` geladen, dus open de site via een lokale server (niet via `file://`):

```bash
python3 -m http.server 8080
```

Ga daarna naar http://localhost:8080.

## Hosting

Alle interne paden zijn relatief (`../assets/...`), dus de site werkt op een eigen domein (Netlify, Vercel)
én in een submap zoals GitHub Pages (`https://drivennagency.github.io/theartoflynn/`).
Header en footer krijgen hun paden in `main.js` aangepast aan de diepte van de pagina (`data-root` op `<html>`).

## Livegang (Netlify)

1. Koppel deze GitHub-repository in Netlify (*Add new site → Import from Git*). Build command: leeg. Publish directory: `.`.
2. Koppel het domein. Is dat **niet** `theartoflynn.nl`? Vervang het dan overal (zoek op `theartoflynn.nl`):
   `*.html` (canonical en og-tags), `sitemap.xml`, `robots.txt`, `llms.txt` en `admin/config.yml`.
3. Het CMS slaat op in de branch `claude/sweet-tesla-uzs47b` (zie `admin/config.yml`), dezelfde branch waar Vercel/GitHub Pages de live site van bouwen.
   Stel in Vercel bij *Settings → Environments → Production* deze branch in als Branch Tracking. Kies je later een andere branch (bijv. `main`), pas dan ook `branch:` in `admin/config.yml` aan.

## Sveltia CMS: zo voegt Lynn content toe

Ga naar `https://<domein>/admin/`.

- **Toegang geven** (eenmalig, door de beheerder van de repository):
  1. Lynn maakt een gratis GitHub-account aan.
  2. Nodig haar uit op GitHub: *drivennagency/theartoflynn → Settings → Collaborators and teams → Add people*, met de rol **Write**. Lynn accepteert de uitnodiging via de e-mail.
- **Inloggen**, kies één van de twee:
  - *Sign in with Token* (direct te gebruiken): Lynn maakt op GitHub een token via *Settings → Developer settings → Personal access tokens → Fine-grained tokens*,
    met als *Resource owner* `drivennagency`, alleen de repository `theartoflynn` en *Contents: Read and write*. Dat token plakt ze één keer op `/admin/`.
    Let op: de organisatie moet fine-grained tokens toestaan (*Organization settings → Personal access tokens*) en het verzoek eventueel goedkeuren.
  - *Sign in with GitHub* (één klik, prettigst voor Lynn): maak een GitHub OAuth App aan en zet de gratis [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth) Cloudflare Worker op.
    Vul daarna de Worker-URL in bij `base_url` in `admin/config.yml`.
- **Portfolio**: per project kiest Lynn een *look* (de rij in het portfolio) en één of meer *services*. Het project verschijnt dan automatisch op het portfolio **én** op die servicepagina('s). Meerdere vierkante foto's lopen automatisch in elkaar over. Verder: tekst in NL en EN, en optioneel een bedrijfslogo en klantnaam. Met "Uitlichten op de homepage" komt het project op de homepage.
- **Foto's van Lynn**: vier vakken (homepage en Over mij). Zolang een vak leeg is, toont de site een stijlvolle placeholder.
- **Prijslijst**: prijzen, duur, toelichting en "op aanvraag" per behandeling. De wijzigingen verschijnen op de prijslijst, de servicepagina's en de homepage.

Geüploade foto's worden automatisch verkleind tot maximaal 2000 px en omgezet naar WebP.

## 3D-scènes (three.js)

- Op de homepage, in de paginakoppen, in de afsluitende call-to-action en op de 404-pagina staan 3D-scènes met make-up:
  een lippenstift in een gouden huls, een poederkwast, een open poederdoos met spiegel, parels en gouden glitter.
  Alles is met code gemodelleerd (geen 3D-bestanden). De objecten zweven rustig, komen met een kleine animatie in beeld
  en reageren op de muis en op scrollen.
- `assets/js/scene-3d.js` wordt pas geladen als de pagina klaar is. Is een scène niet in beeld, dan pauzeert die.
  Bij "minder beweging" (systeeminstelling) staat de scène stil, en zonder WebGL blijft de lichte achtergrond staan.
- Aanpassen? Wijzig `src/scene-3d.js` en bouw opnieuw: `cd src && npm install && npm run build`. De website zelf heeft geen buildstap nodig.

## Tweetalig (NL / EN) en SEO

- Elke pagina bestaat in twee talen, elk met een eigen URL: Nederlands op `/…` en Engels op `/en/…`.
  Zo kan Google beide talen apart vinden.
- Elke pagina heeft `hreflang`-links naar de andere taal, een eigen canonical, Open Graph-tags en
  structured data (JSON-LD: bedrijf, diensten, FAQ, kruimelpad). `sitemap.xml` noemt beide talen.
- De NL/EN-knop in de header gaat naar dezelfde pagina in de andere taal.
- Pas je een tekst aan? Doe dat dan in de Nederlandse én in de Engelse pagina (bijvoorbeeld `over-mij.html` en `en/about.html`).
- Teksten die JavaScript maakt (portfolio, formulier, WhatsApp-berichten) staan in `assets/lang/nl.json` en `en.json`.
- Prijzen staan ook als gewone tekst in de HTML, zodat zoekmachines ze lezen. Na laden haalt de site de actuele prijzen uit `content/prijzen.json` (CMS).
  Wijzig je prijzen in het CMS? Dan staan ze meteen goed voor bezoekers. Bij een volgende update van de site wordt ook de statische tekst bijgewerkt.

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
- [ ] Na livegang: Google Search Console + Google Bedrijfsprofiel aanmaken en de sitemap indienen (beide talen staan erin)
