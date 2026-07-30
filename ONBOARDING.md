# Appunite — redesign strony (onboarding)

Prototyp nowej appunite.com. **Statyczna strona wielostronicowa** (18 tras) zbudowana Vite,
z kinowym tłem WebGL. Bez frameworka, bez backendu, bez bazy — build wypluwa czyste pliki.

Treść jest wzięta 1:1 z produkcyjnej appunite.com. Kierunek wizualny: czerń + limonka
`#D0FF6D`, referencja `empowered.house/explore`.

---

## Start

```bash
npm install
npm run dev
```

Otworzy się na `http://localhost:5173`. Build produkcyjny: `npm run build` → `dist/`.
Podgląd builda: `npm run preview`.

> **Windows / PowerShell:** `npm run dev` może polec na
> `npm.ps1 cannot be loaded because running scripts is disabled`. To polityka
> wykonywania skryptów, nie problem projektu. Najszybciej: użyj `npm.cmd run dev`.
> Na stałe: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.

---

## Stack

| Warstwa | Czym |
|---|---|
| Build | **Vite 8** (MPA), własne pluginy w `vite.config.js` |
| JS | **vanilla ES modules** — zero frameworka |
| CSS | jeden `src/styles.css` na custom properties (tokeny Appunite) |
| Tło 3D | **three.js** — Points + własne shadery GLSL, `UnrealBloomPass`, `AfterimagePass` |
| Animacje | **GSAP + ScrollTrigger** |
| Scroll | **Lenis** (smooth, inercyjny) |
| Typografia | Albert Sans + JetBrains Mono (Google Fonts) |
| Hosting | Netlify (statyk) — `netlify.toml`, `public/_headers` |

---

## Struktura

```
index.html              ← homepage
<trasa>/index.html      ← każda podstrona to folder z index.html
src/
  main.js               choreografia: Lenis, ScrollTrigger, wszystkie moduły UI
  scene.js              tło WebGL („film") — 5 choreografii
  beam.js               interaktywne demo supervision tree (canvas 2D)
  waitcalc.js           kalkulator „kosztu czekania"
  interactions.js       custom cursor + magnetyczne przyciski
  styles.css            cały design system i komponenty
  partials/*.html       wspólne fragmenty (nav, footer, form, film, dockbar…)
public/                 kopiowane 1:1 do dist (brand, robots.txt, sitemap.xml, _headers)
```

Dokumentacja towarzysząca: **`DESIGN.md`** (kontrakt wizualny, tokeny),
**`PRODUCT.md`**, **`SEO.md`** (audyt + co zostało do zrobienia).

---

## Dwie rzeczy specyficzne dla tego repo

### 1. Partiale HTML: `<!-- @include nazwa -->`
Własny plugin (`vite.config.js`) podmienia to na treść `src/partials/nazwa.html`
w dev i w buildzie. 18 stron nie znaczy 18 kopii nawigacji.

### 2. Trasy bez rozszerzenia
Kanoniczne URL-e Appunite nie mają końcowego slasha, więc linkujemy `/about-us`.
Middleware w `vite.config.js` mapuje to na `/about-us/index.html` (w dev z drzewa
źródeł, w preview z `dist/`). Hosting statyczny robi to samo w produkcji.

Dochodzi trzeci plugin, `htmlShell()` — strony źródłowe zaczynają się od
`<meta charset>`, a on dokleja `<!DOCTYPE html><html lang="en">`. Bez tego żadna
strona nie miała atrybutu `lang`.

---

## Konwencje

- **Zasady, nie kafelki.** Listy to indeksy z liniami (`.cases`, `.posts`, `.jobs`),
  nie siatki kart. Miniatury siedzą w wierszu, nie zamieniają listy w galerię.
- **Limonka jest jedynym akcentem.** Szarości z 15-stopniowej rampy (`--g900`…`--g150`).
- **Nowa sekcja** = `<section class="act" id="slug" data-nav="Krótka etykieta">`.
  `data-nav` zasila przypięty dolny pasek nawigacji (generowany z sekcji strony).
- **Nagłówki:** `data-split` animuje słowo po słowie, `data-reveal` wjeżdża sekcję.
  Hero podstron jest z tego **wyłączony** (animuje się CSS-em, żeby nie „skakał").
- **Nie zmyślamy faktów handlowych.** Żadnych terminów, cen ani gwarancji, których
  nie ma na produkcyjnej appunite.com.

---

## Pułapki, które nas już ugryzły

Warto przeczytać przed pierwszą zmianą — każda z nich kosztowała debugowanie.

**1. `requestAnimationFrame` zamiera w nieaktywnej karcie.**
GSAP ticker i rAF przestają tykać, gdy karta jest w tle. Wszystko, co *musi* zadziałać,
nie może wisieć na rAF:
- animacje wejścia typu `gsap.from(..., {opacity: 0})` mogą **zostawić element
  niewidocznym na zawsze** → używamy `whenPaintable()` albo `IntersectionObserver`
- stan „uzbrojony" (ukryty) w CSS zawężamy do klasy `html.js-anim`, żeby bez JS
  renderował się stan gotowy (patrz cytaty/testimoniale)
- `IntersectionObserver` **nie** zależy od rAF — to domyślne narzędzie do wyzwalaczy

**2. Lenis przechwytuje scroll globalnie.**
Poziome karuzele nie dostawały zdarzeń. Rozwiązanie w `initSlider()`:
`data-lenis-prevent-touch` + własna obsługa kółka (pionowe → poziome, ale tylko
dopóki jest gdzie przewijać) + drag pointerem. `scroll-snap` trzeba na czas gestu
wyłączyć, inaczej odsnapowuje ruch.

**3. Konteksty nakładania a canvas filmu.**
`#film` to `position: fixed; z-index: 0`. Element pozycjonowany maluje się **nad**
treścią w normalnym przepływie — więc stopka (poza `<main>`, żeby była landmarkiem
`contentinfo`) znikała pod canvasem. Cokolwiek dodajesz poza `<main>`, dawaj mu
własną warstwę (`.foot` ma `position: relative; z-index: 2`).

**4. Strony zawsze otwierają się od góry.**
`history.scrollRestoration = 'manual'` + `toTop()` wołane przy starcie, po
`fonts.ready`, na `load` (+90 ms) i na `pageshow`. **Nie** przywracać pozycji scrolla.

**5. Specyficzność CSS przy custom cursorze.**
`html.has-cursor body *` — `body` w selektorze jest tam po to, żeby przebić
kilkanaście reguł `cursor: pointer` niżej w arkuszu, które remisowały i wygrywały
kolejnością (efekt: natywna strzałka obok custom cursora).

---

## Deploy

Netlify, statyk z `dist/`.

- **Z gita:** podpięte repo → `netlify.toml` ustawia komendę, katalog i Node 20.
- **Ręcznie:** `npm run build`, potem przeciągnij folder `dist/` na app.netlify.com/drop.

`public/_headers` trzyma cache (hashowane assety `immutable`, HTML `must-revalidate`).

> **⚠️ Przed produkcją usuń z `public/_headers` linijkę `X-Robots-Tag: noindex`.**
> Jest tam celowo, żeby wersja robocza nie indeksowała się w Google — ale dopóki
> zostaje, cała strona jest wykluczona z wyszukiwarki.

---

## Stan: co jest placeholderem

Trzy rzeczy **nie są prawdziwe** i czekają na podmianę:

1. **Zespół na `/about-us`** — nazwiska i role inżynierów są **wymyślone**, jako makieta
   układu. Podmienić na realny roster (albo usunąć) przed pokazaniem czegokolwiek poza firmą.
2. **Obrazy** — `public/brand/placeholders/*.svg` to wireframe'y z napisem
   „PLACEHOLDER". Ramki urządzeń są rysowane CSS-em (`.mockup--browser`,
   `.mockup--phone`), więc wystarczy wrzucić surowy zrzut ekranu. Zachowaj
   `width`/`height` na `<img>` — trzymają CLS na zero.
3. **Szablony CMS** — `/blog/article` i `/results/case-study` to po jednym szablonie
   na wszystkie wpisy, oba `noindex` i kanonikalizowane do rodzica. Integracja z CMS
   **musi** nadpisywać canonical i zdejmować `noindex`, inaczej każdy artykuł wypadnie
   z indeksu.

Pełna lista zadań SEO (m.in. brakujący `og:image`) jest w **`SEO.md`**.
