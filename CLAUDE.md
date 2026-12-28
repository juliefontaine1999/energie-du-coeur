# CLAUDE.md — Énergie du Cœur (site vitrine)

Site one-page de **Julie Fontaine – Énergie du Cœur** (Villarimboud, CH) : soins énergétiques, soins énergétiques & accompagnement, tirages de cartes, numérologie, soins à distance, bons cadeaux.
Production : https://energie-du-coeur.ch (GitHub Pages, domaine via `CNAME`).
Langue du contenu : **français (Suisse)** — `lang="fr"`, `og:locale` `fr_CH`, prix en `CHF 100.-`.

Objectifs non négociables pour toute modification : **référencement (SEO), sécurité, responsive, légèreté, accessibilité, tests verts.**

## Stack

- HTML unique `src/index.html`, rendu par `html-webpack-plugin` (les assets sont référencés via `<%= require('./assets/...') %>`).
- TypeScript strict (`tsconfig.json`), sans framework. Entrée : `src/js/main.ts`.
- SCSS maison (pas de Bootstrap) : `src/scss/all.scss` → `variables`, `reset`, `mixins`, `utilities`, `grid`, `fonts`, `components/*`, `custom/custom.scss`.
- Webpack 5 : `webpack.common.js` + `webpack.dev.js` / `webpack.prod.js` (CSS extrait et minifié, noms hashés).
- Tests : Vitest + jsdom (`src/**/*.test.ts`). Lint CSS : Stylelint + `stylelint-scss`.
- Backend des formulaires : projet séparé `../serveur-back-2/mail-form-service` (Express, voir son `CLAUDE.md`), exposé sur `https://server.energie-du-coeur.ch`.

## Commandes

```bash
npm ci                 # installer
npm run dev            # serveur de dev webpack (http://localhost:8080)
npm run build          # build de prod dans dist/
npm run test:unit      # tests Vitest
npm run css-lint       # stylelint sur src/scss/
npm test               # css-lint + test:unit (lancé en CI)
```

CI (Node 24) : `.github/workflows/tests.yml` (`npm test` + build) et `deploy.yml` (build → GitHub Pages sur push `main`).
PostCSS/autoprefixer : `postcss.config.js`, identique en dev et en prod ; navigateurs ciblés via `browserslist` dans `package.json`.
`dist/` est généré (par la CI pour le déploiement) et ignoré par git : ne jamais le commiter.

## Organisation du code

| Fichier | Rôle |
|---|---|
| `src/js/main.ts` | Initialise menu, carrousel, formulaires, bannière cookies, modale confidentialité, token CSRF |
| `src/js/forms.ts` | Validation client + envoi JSON vers `/contact` et `/giftCard` avec en-tête `X-CSRF-Token` |
| `src/js/forms.test.ts` | Tests des fonctions de validation exportées |
| `src/js/carousels.ts`, `menu.ts`, `modal.ts`, `privacy.ts`, `cookies.ts` | Composants UI |
| `src/scss/variables.scss` | Breakpoints, espacements, couleurs, typo — **source unique des design tokens** |
| `src/scss/mixins.scss` | `respond-to`, `respond-to-max`, `make-responsive`, utilitaires d'espacement |
| `src/assets/` | Images et polices (licence Roslindale : voir `FONTS.md`, ne pas redistribuer) |

## Règles de travail

1. **Les tests doivent passer** : lancer `npm run test:unit` et `npm run build` avant de considérer une tâche terminée. Toute nouvelle logique TS (validation, calcul, parsing) est exportée en fonction pure et testée dans un `*.test.ts` voisin.
2. Garder le front et le backend **synchronisés** : mêmes noms de champs, mêmes règles de validation (longueurs min/max, email), mêmes clés de prestations.
3. Ne pas ajouter de dépendance runtime sans nécessité forte ; préférer du TS natif. Les outils de build vont dans `devDependencies`.
4. Réutiliser les utilitaires existants (`flex`, `gap-comp`, `gap-block`, `col-*`, `md:`/`lg:` responsive, `px-5`…) et les variables SCSS au lieu de valeurs en dur.
5. Pas de commit/push automatique (l'utilisateur s'en charge).

## SEO

- Une seule `<h1>`, hiérarchie `h2`/`h3` cohérente, balises sémantiques (`header`, `nav`, `main`, `section[aria-labelledby]`, `article`, `footer`).
- `<title>` ≤ ~60 caractères et `meta description` ≤ ~155 caractères, contenant prestations + localité.
- Garder **synchronisés** : `title`, `meta description`, Open Graph, Twitter Card, `canonical` et le **JSON-LD `LocalBusiness`** (nom, adresse, prestations, prix). Toute modification de prestation/prix se reporte aussi dans le JSON-LD.
- Chaque image a un `alt` descriptif en français (ou `alt=""` + `aria-hidden="true"` si décorative).
- `robots.txt` et `sitemap.xml` vivent dans `src/public/` (copiés à la racine de `dist/` par `copy-webpack-plugin`) ; mettre à jour `<lastmod>` du sitemap lors d'un changement de contenu notable.
- URL canonique unique : `https://energie-du-coeur.ch/` (**sans `www`**, avec `/` final) pour `canonical`, `og:url`, `twitter:url`, JSON-LD, sitemap et `robots.txt`. Elle doit correspondre au domaine de `CNAME` : GitHub Pages redirige (301) le `www` vers celui-ci.
- **Aucun numéro de téléphone** sur le site ni dans le JSON-LD (choix de la cliente : éviter le spam). Adresse publique : 1691 Villarimboud.
- `og:image` : URL absolue + `og:image:width/height/alt` à jour.
- Ne pas réintroduire de balises obsolètes (`meta keywords`, `X-UA-Compatible`).
- `src/seo.test.ts` vérifie ces règles (JSON-LD valide, prix identiques aux cartes, URL canonique, adresse, meta) : le garder vert.

## Sécurité

- La **CSP** est définie en `<meta http-equiv>` dans `src/index.html` (GitHub Pages ne permet pas d'en-têtes HTTP). Toute nouvelle ressource externe (script, font, image, endpoint) impose de mettre à jour la CSP **au plus juste** (domaine précis, jamais `*` ni `'unsafe-inline'`/`'unsafe-eval'`).
- La CSP contient `object-src 'none'; base-uri 'self'; form-action 'self'` : les conserver (les directives `frame-ancestors`/`report-uri` ne fonctionnent pas en meta). Ne **pas** ajouter `upgrade-insecure-requests` : cela casse le serveur de dev ouvert via une IP du réseau local (CSS/JS réécrits en https), et GitHub Pages force déjà le HTTPS en prod.
- **Aucun JS ni CSS inline** : pas d'attribut `style=`, pas de `onclick=`, pas de `<script>` inline (sauf JSON-LD, non exécuté), pas de `innerHTML` avec du contenu dynamique → utiliser `textContent` / création de nœuds.
- Liens `target="_blank"` : toujours `rel="noopener noreferrer"`.
- Formulaires : validation client (UX) **et** serveur (sécurité) ; garder le champ honeypot `energy` (classe `unreachable`, `tabindex="-1"`, `autocomplete="off"`, `aria-hidden="true"`) et l'en-tête `X-CSRF-Token`.
- Aucun secret dans le dépôt front (tout ce qui est ici est public). Les identifiants d'analytics sont publics par nature.
- Analytics (Google Analytics 4, `src/js/cookies.ts`) **uniquement après consentement** explicite ; refus = aucun script tiers chargé. `gtag` est défini dans le module TS (aucun script inline) ; la CSP n'autorise que `www.googletagmanager.com` (script) et `*.google-analytics.com` / `*.analytics.google.com` / `*.googletagmanager.com` (img/connect). Le lien « Gérer les cookies » du footer rouvre la bannière ; un refus après acceptation révoque le consentement et supprime les cookies `_ga*`.

## Responsive & accessibilité

- Mobile-first : styles de base pour mobile, puis `@include respond-to(md|lg|…)` ou classes `md:`/`lg:`. Breakpoints : xs 0, sm 576, md 768, lg 992, xl 1200, xxl 1400.
- Tester à 320 px, 375 px, 768 px, 1024 px, 1440 px : pas de scroll horizontal, cibles tactiles ≥ 44 px.
- Inputs : `type` adapté (`email`, `inputmode="decimal"` pour le montant), `autocomplete` (`given-name`, `family-name`, `email`), `maxlength` aligné sur le backend, `label` associé, erreurs avec `aria-invalid` + `role="alert"` (`forms.ts`). Les formulaires sont en `novalidate` : la validation est faite par `forms.ts` (messages en français), avec la même règle e-mail que le backend.
- Étiquettes flottantes (`.input-float-label`) : chaque champ doit avoir `placeholder=" "` ; le CSS s'appuie sur `:not(:placeholder-shown)`, jamais sur `:valid`.
- Contraste WCAG AA, focus visible, navigation clavier (menu, carrousel, modales : `Escape`, piège de focus, retour du focus).
- `prefers-reduced-motion` est géré globalement dans `reset.scss` (animations, transitions et défilement doux désactivés) : ne pas le contourner dans les composants.

## Performance (site léger)

- Budget indicatif : JS < 30 kB gzip, CSS < 20 kB gzip, poids total page < 1 MB au premier chargement.
- Images : les photos sont affichées en **WebP** (supporté par tous les navigateurs ciblés). Le JPG original reste dans `src/assets/images/` comme source ; `npm run images` (`scripts/optimize-images.mjs`, sharp, qualité 80) génère le `.webp` à côté — à relancer après tout ajout/remplacement de photo. Chaque `<img>` photo a `width`/`height` = dimensions réelles (évite le CLS, CSS en `height: auto`), `loading="lazy"` + `decoding="async"` sauf la photo de profil (LCP) en `fetchpriority="high"`. Le logo JPG reste utilisé pour `og:image` (meilleure compatibilité des réseaux sociaux). `src/seo.test.ts` vérifie ces règles.
- Polices : WOFF2 seulement, `font-display: swap`, déclarées dans `src/scss/fonts.scss` avec `url(...)` (jamais `local(...)` pour un fichier du projet) et préchargées dans `src/index.html` (`<link rel="preload" as="font" crossorigin>`) ; toute nouvelle police suit le même schéma. Limiter les graisses.
- Pas de bibliothèque lourde pour des besoins simples (carrousel, modale, menu sont faits maison).
- Vérifier avec Lighthouse (objectif ≥ 95 sur Performance, Accessibilité, Bonnes pratiques, SEO).

## Checklist : ajouter/modifier une prestation ou un prix

1. Carte `article.prestation-card` dans `src/index.html` (image + `alt`, titre, texte, prix `CHF xx.-/durée`).
2. Entrée dans le JSON-LD `hasOfferCatalog` (nom, description, `price`, `priceCurrency`).
3. Case à cocher dans `#services` du formulaire de rendez-vous + champ dans `AppointmentFormPayload` et `submitAppointmentRequestForm` (`src/js/forms.ts`).
4. Backend : `ContactFormData`, `validateContactForm` (au moins une prestation), `sendOwnerEmail` (`mail-form-service/src/validation.ts`, `email.ts`) + tests.
5. Photo JPG dans `src/assets/images/`, puis `npm run images` pour générer le WebP ; l'`<img>` pointe vers le `.webp` avec `width`/`height` et `loading="lazy"`.
6. `npm test && npm run build` dans les deux projets (`src/seo.test.ts` vérifie que le JSON-LD suit les cartes).

## Dette connue (à corriger en priorité)

- Hanken Grotesk n'existe qu'en Regular : les textes `.bold` / `font-weight: 600` sont en faux gras (synthétisé par le navigateur) → ajouter le fichier WOFF2 de la graisse utilisée (licence OFL) si le rendu ne convient pas.
- `og:image` = logo carré 788×788 (carte Twitter `summary`) : créer une image de partage 1200×630 pour un meilleur aperçu sur les réseaux.
- `<title>` (~83 caractères) tronqué par Google vers 60 ; `<h1>` « Bienvenue » sans mot-clé : à retravailler avec la cliente.
- Failles `npm audit` dans l'outillage de dev/build uniquement (webpack-dev-server, svgo, html-webpack-plugin) : non livrées sur le site, à résorber via les montées de version majeures.
