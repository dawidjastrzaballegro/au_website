# Audyt SEO — appunite.com (redesign)

Zakres: 18 stron źródłowych + 11 partiali. Stan: **naprawione w tej rundzie** vs **do zrobienia**.

---

## ⛔ Zanim pójdzie na produkcję — 1 rzecz blokuje wszystko

`public/_headers` wysyła **`X-Robots-Tag: noindex` na `/*`** — czyli cała strona jest wykluczona
z indeksowania. To było celowe (link dla interesariuszy na `*.netlify.app` nie ma się indeksować),
ale **przy przejściu na produkcję trzeba tę linię usunąć**, inaczej nic nie zrankuje.

Plik jest opisany komentarzem w tym miejscu — usuń linię `X-Robots-Tag: noindex`.

---

## ✅ Naprawione

| Co | Szczegóły |
|---|---|
| **Brak `robots.txt`** | dodany (`public/robots.txt`) — allow + wykluczone 2 szablony CMS + wskazanie sitemapy |
| **Brak `sitemap.xml`** | dodany (`public/sitemap.xml`) — 16 tras indeksowalnych, bez szablonów `noindex` |
| **Brak `lang` na całej stronie** | nie było nawet elementu `<html>` (parser go dorabiał). Plugin `htmlShell()` w `vite.config.js` emituje `<!DOCTYPE html><html lang="en">` — **18/18 stron** |
| **`<footer>` wewnątrz `<main>`** | na wszystkich 18 stronach → żadna nie miała landmarku `contentinfo`. `</main>` przeniesione przed stopkę |
| **Nagłówki nawigacji przed `h1`** | megamenu/drawer/stopka dawały `h2 h2 h3 h3` **przed** `h1` na każdej stronie. Zamienione na `<p>` z tą samą klasą (wygląd bez zmian) → `h1` jest teraz pierwszym nagłówkiem |
| **Zepsuty link `/privacy-policy`** | trasa nie istnieje, a link był w formularzu na **wszystkich 18 stronach** → wskazuje na prawdziwy PDF polityki (ten sam co w stopce) |
| **`/get-in-touch` osierocone** | zero linków wewnętrznych (wszystkie CTA to `#contact`) → dodany do stopki jako trasa |
| **4 opisy > 160 znaków** | `results` 186→149, `elixir-development-service` 182→159, `services/design` 168→153, `services/flutter-development` 166→152 |
| **11 słabych tytułów** | za krótkie / nieodróżnialne w SERP (np. `Blog \| Appunite` = 15 zn.). Wzmocnione słowami kluczowymi z istniejącej treści — wszystkie teraz 45–61 zn. |
| **Stopka bez linków do usług** | dodany `Elixir Development` do mapy strony |

Weryfikacja: build czysty, konsola bez błędów, `lang="en"` na 18/18, `h1` jako pierwszy nagłówek,
stopka jako `contentinfo`, animacje działają.

---

## ✅ Naprawione — runda 2 (structured data)

| Co | Szczegóły |
|---|---|
| **`BreadcrumbList`** | dodany na **15 stronach** (wszystkie poza homepage, która go nie potrzebuje, i 2 szablonami `noindex`). Na `services/*` pominięty poziom „Services" — nie ma trasy `/services`, a Google wymaga URL-a dla każdego elementu poza ostatnim, więc lepiej pominąć niż zmyślać |
| **`Service` × 10** | wszystkie strony usługowe: `name`, `serviceType`, `description` (wzięty z meta danej strony — zero wymyślonej treści), `url`, `provider` → referencja do encji firmy, `areaServed` |
| **`Offer`** | tylko tam, gdzie cena jest realnie podana: MCP `$2,500 USD`. Nigdzie indziej nie dodawałem |
| **Encja firmy naprawiona** | homepage: `Organization` → **`ProfessionalService`** (podtyp `LocalBusiness` — daje sygnały lokalne i firmowe w jednej encji) z `@id`, `sameAs` (LinkedIn, GitHub, Clutch, Instagram), `email`, `description`, `areaServed`, `knowsAbout` |
| **Koniec duplikacji encji** | `get-in-touch` duplikował organizację bez `@id` → Google widział dwie niepowiązane firmy. Teraz `mainEntity` to **referencja** `@id` |
| **`CollectionPage` / `Blog` / `AboutPage` / `WebPage`** | `results`, `blog`, `about-us`, `career` — z `publisher`/`isPartOf` wskazującym encję firmy |

Pokrycie: **16 z 18 stron** ma structured data (31 bloków, wszystkie zwalidowane jako poprawny JSON,
wszystkie w `<head>`). Dwa szablony CMS zostają bez schemy — celowo, są `noindex`.

**Świadomie NIE dodane:**
- **`JobPosting`** na `career` — Google wymaga `datePosted`, którego na stronie nie ma, a prawdziwe ogłoszenia żyją na `jobs.appunite.com` (tam powinna być kanoniczna schema). Dodanie tutaj groziłoby duplikatami ogłoszeń.
- **`ItemList`** na `blog`/`results` — wszystkie 14 wpisów i 13 case studies linkują dziś do **jednego** szablonu. `ItemList` z 14 pozycjami wskazującymi ten sam URL to sygnał spamowy. Do zrobienia razem z CMS.
- **`Article`/`BlogPosting`** — wymaga `datePublished`, którego nie ma nigdzie w źródłach. Do CMS.

---

## 🔴 Do zrobienia — wysoki priorytet

### 1. `og:image` — brak na **wszystkich** stronach
Żadna strona nie ma `og:image` ani `twitter:image`. Każdy link wrzucony na LinkedIna/Slacka
wyświetli się bez obrazka — dla agencji B2B to realna strata CTR.

Potrzebny asset **1200×630 px PNG/JPG** (SVG nie działa na LinkedIn). Potem na każdą stronę:
```html
<meta property="og:image" content="https://www.appunite.com/brand/og-default.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:image" content="https://www.appunite.com/brand/og-default.png" />
```
`twitter:card` jest dziś tylko na stronie głównej — dodać razem z obrazkiem (17 stron).

### 2. Cienka treść na stronach usługowych
| Strona | Słów | |
|---|---|---|
| `get-in-touch` | **53** | krytycznie cienka — a to ona nosi `ContactPage` |
| `services/ios-development` | 177 | |
| `services/android-development` | 179 | |
| `services/flutter-development` | 179 | |
| `services/design` | 199 | |

Wzorzec: `services/*` mają płaskie `h1 + h2×4` bez podsekcji, podczas gdy `main-services/*`
mają 387–668 słów z pełną strukturą. Cztery najcieńsze mają też najmniej linków wewnętrznych
(1–3) — to profil ryzyka „doorway pages".

**Materiał już istnieje** — konkretne dowody siedzą w meta description, ale nie ma ich w treści:
iOS „300k MAU, 1M+ wizyt tygodniowo, 1M+ linii legacy", Android „używane w Bundestagu".
Przenieść do widocznej treści.

---

## 🟡 Do zrobienia — średni priorytet

- **20 logo klientów z `alt=""`** (`src/partials/trusted.html`) + kontener bez `aria-label`. Cała ściana zaufania jest niewidoczna dla wyszukiwarek — 20 rozpoznawalnych marek daje zero sygnału E-E-A-T. Dodać nazwy klientów jako `alt`.
- **Szablony CMS**: `/blog/article` i `/results/case-study` kanonikalizują do `/blog` i `/results` oraz mają `noindex`. Dziś to bezpieczne, ale **integracja z CMS musi nadpisywać kanoniczny URL i zdejmować `noindex`** — inaczej każdy artykuł i case study wypadnie z indeksu.
- **Brak linkowania poziomego** między stronami usług (iOS ↔ Android itd.).
- `services-index` nie jest dołączony na `blog`, `blog/article`, `career`, `results/case-study` — tam jedyna droga do usług to megamenu (`hidden` domyślnie).
- Bundle JS **693 KB** (three.js + GSAP). Core Web Vitals to czynnik rankingowy — rozważyć lazy-load `three.js` (film nie jest potrzebny do pierwszego paintu) albo code splitting.
- Google Fonts jako zewnętrzny `<link>` blokuje render — rozważyć self-hosting.

---

## 🟢 Co jest dobrze zrobione

- **Treść w statycznym HTML** (~1262 słów na homepage) — zero zależności od JS renderowania. Duży plus.
- **Dokładnie jeden `h1`** na każdej z 18 stron, żadnych przeskoków poziomów w treści.
- **Zero duplikatów** tytułów i opisów.
- Wszystkie 18 stron mają title, description i canonical.
- Wszystkie 23 `<img>` mają `alt` **i** `width`/`height` (brak ryzyka CLS z obrazów).
- Poprawna semantyka: skip link, `aria-label` na nawigacjach, `<address>`, `role="status"`, `aria-expanded`/`aria-controls`, `prefers-reduced-motion` respektowane.
- Kanoniczne URL-e spójne z produkcją (bez trailing slash, `www`).
