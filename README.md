<div align="center">

<img src="public/favicon.svg" width="72" alt="Qalam logo" />

# Qalam

**Turn typed text into realistic handwriting, with Hebrew, English, and both mixed on the same line. You can even use your own handwriting.**

Runs entirely in your browser. No server, no uploads, no sign-up.

[**▶ Live demo**](https://mohamad-mhajna.github.io/qalam/) · [Features](#features) · [Your own handwriting](#your-own-handwriting) · [How it works](#how-it-works) · [Run locally](#getting-started) · [Roadmap](#roadmap)

![Qalam: editor on the left, handwritten page preview on the right](docs/screenshots/desktop-en.png)

</div>

---

## Features

- 🖋️ **Your own handwriting.** Print a template, fill it in, photograph it, and Qalam turns your letters into a font. This runs entirely in the browser; [see below](#your-own-handwriting).
- ✍️ **Looks handwritten, not typeset.** Repeated letters never look stamped: each letter has several drawn forms, with strokes that bend, pen pressure that thickens them and ink that thins out, and every copy also gets its own slant, proportions, rotation, size and spacing. Each line drifts gently off the rule the way a real hand does.
- 🔁 **Reproducible.** Randomness is seeded: the same text and seed always give the same page. Editing one paragraph doesn't reshuffle the others.
- 🔀 **Real bidirectional text.** Uses the full Unicode Bidi Algorithm (UAX #9). Direction is detected per paragraph, so `אני אוהב React (מאוד)` renders correctly, including numbers, punctuation and mirrored brackets.
- 🔤 **Six bundled handwriting fonts.** Three for English, three for Hebrew, all under the SIL Open Font License and self-hosted.
- 📄 **Paper.** Lined, grid or blank sheets. Adjustable line spacing and margins, plus a red margin rule that moves to the right side for RTL documents. Text sits exactly on the rules.
- 📚 **Word wrap and multiple pages.** Long text flows onto as many A4 pages as it needs.
- 🖨️ **Export.** Choose a multi-page A4 **PDF** or **PNG** images (one per page, zipped) at standard or print quality.
- 🌍 **Interface in English, עברית and العربية**, with a full RTL layout.
- 📱 **Responsive.** On phones the preview sits right below the text box.
- 📄 **Open Word and PDF documents.** Load a `.docx`, `.pdf` or `.txt` with the button or by dragging it in, and it's rewritten by hand. From Word files, paragraphs, line breaks, tabs, bullet and numbered lists, and table cells come through. A PDF only stores positioned pieces of text, so Qalam rebuilds the lines and paragraphs itself, including right-to-left Hebrew with English inside it ([`pdfText.ts`](src/import/pdfText.ts)). Scanned PDFs, which are pictures with no text, can't be read. Files are read in the browser and never uploaded.
- 💾 Remembers your text and settings in the browser.

<table>
  <tr>
    <td width="68%"><img src="docs/screenshots/desktop-he.png" alt="Hebrew interface" /></td>
    <td><img src="docs/screenshots/mobile-he.png" alt="Mobile layout" /></td>
  </tr>
</table>

**Close-up, mixed Hebrew + English + numbers:**

![Close-up of mixed Hebrew and English handwriting](docs/screenshots/closeup.png)

## Your own handwriting

<table>
  <tr>
    <td width="34%" valign="top"><img src="docs/screenshots/template.png" alt="Printable template sheet" /><br/><sub><b>1.</b> Print a template. Hebrew, English lowercase, and English capitals with digits are each one A4 page, and letters are collected twice so repeated letters vary.</sub></td>
    <td width="26%" valign="top"><img src="docs/screenshots/template-photo.jpg" alt="Photo of a filled template" /><br/><sub><b>2.</b> Write in the boxes and take a photo. Any angle, any order, even upside down.</sub></td>
    <td valign="top"><img src="docs/screenshots/handwriting-wizard.png" alt="Review step" /><br/><sub><b>3.</b> Review the cut-out letters and save. <i>(These screenshots come from the end-to-end test, which fills the template with a font.)</i></sub></td>
  </tr>
</table>

**Everything stays on your device.** Photos are processed in a Web Worker in your browser and are never uploaded. Saved handwriting lives in IndexedDB. You can export it as a `.qalam` file and import it on another device.

### How a photo becomes a font

The image processing is written from scratch in [`src/handwriting/scan`](src/handwriting/scan) and needs no OpenCV (which would add about 8 MB). Each step is small and unit-tested against synthetic "photos" with perspective, uneven lighting and noise.

1. **Adaptive threshold** using an integral image. A pixel counts as dark relative to its neighbourhood, so shadows across the page don't matter.
2. **Connected components**, then a search for the four solid corner squares: the similar-sized, square, filled blobs that span the largest convex quadrilateral.
3. **Homography** (direct linear transform) from the template's millimetre grid to the photo.
4. **Sheet ID.** A row of squares encodes the page number and template version with an asymmetric frame and a parity bit. The scanner tries all four orientations and keeps the one that decodes, which is how rotated and upside-down photos work.
5. **Ink extraction** for each box. Each box is resampled through the homography and judged against its own paper brightness, so the pale printed guides disappear. Dust and remnants of the box border are dropped, and the ink becomes an anti-aliased alpha mask.
6. **Normalisation.** The letter size is derived from your median letter height, separately for Hebrew and Latin. Baselines come from where your letters actually sit, and descenders are placed using the printed guide.

The result is a `HandwritingGlyphSource`, which plugs into the same `GlyphSource` interface as the bundled fonts:
- Ink colour is applied by tinting the masks.
- Each letter's seeded jitter picks between your two versions of it.
- Characters you didn't write fall back to a bundled font.

## How it works

Rendering is a small pipeline in [`src/engine`](src/engine). It is plain TypeScript with no React, and it is unit-tested in Node.

```
text
 │  split into paragraphs
 ▼
bidi.ts        UAX #9 embedding levels per paragraph (bidi-js); base direction auto-detected
 │
script.ts      script per character; digits/punctuation inherit their word's script
 │
layout.ts      itemize: words → runs (same script + bidi level) → ScriptRenderer.segment()
 │             wrap: greedy, by measured widths (including jitter), long words split
 │             reorder: rule L2 per line → visual order, RTL lines right-aligned
 │             paginate: lines snap to ruled-line baselines, overflow → new A4 page
 ▼
render.ts      paper + each piece drawn with its seeded rotation / wobble / scale / opacity
warp.ts        letter forms: bend, pen pressure and ink fade baked per letter (cached),
               then slant and stretch per copy
```

### The pieces that make it extensible

**`ScriptRenderer`** ([`renderers/types.ts`](src/engine/renderers/types.ts)) is a per-script strategy. The layout engine gives a renderer one *run* (text inside a word with a single script and bidi level). The renderer decides how to cut it into pieces that each get their own jitter.

| Script | Renderer | Why |
|---|---|---|
| Latin, Hebrew | `graphemeRenderer` | One piece per grapheme cluster, so niqqud and accents stay on their letter. Advances are measured as prefix differences, which keeps the font's kerning. |
| Connected scripts | `wholeRunRenderer` | Never splits a word, so joined letters stay joined. This is the basis for Arabic. |

**`GlyphSource`** ([`fonts/types.ts`](src/fonts/types.ts)) is what renderers draw with. There are two implementations: a web font (`FontGlyphSource`) or your scanned letters (`HandwritingGlyphSource`). The `shapesText` flag tells a renderer whether the source shapes text by itself (an OpenType font in the browser does) or whether the renderer must pick contextual letter forms itself. Scanned handwriting reports `false`, and that is exactly what Arabic will need. Template slots already carry an optional `form` (isolated, initial, medial, final).

**Seeded randomness** ([`random.ts`](src/engine/random.ts)): every random value comes from `hash(seed, paragraph, characterOffset)` rather than from one shared stream. That is why typing in paragraph 3 leaves paragraphs 1 and 2 exactly as they were.

## Tech stack

- **React 19 + TypeScript** (strict), built with **Vite**
- **HTML Canvas** for rendering
- [`bidi-js`](https://github.com/lojjic/bidi-js) for the Unicode Bidirectional Algorithm
- `Intl.Segmenter` for grapheme clusters
- [`jsPDF`](https://github.com/parallax/jsPDF) for PDF and [`fflate`](https://github.com/101arrowz/fflate) for zipping PNGs. Both are loaded only when you export.
- Mozilla's [`pdf.js`](https://github.com/mozilla/pdf.js) (Apache-2.0) to read text from PDFs, loaded only when you open one
- [Fontsource](https://fontsource.org) for self-hosted fonts, split into unicode-range subsets
- [IBM Plex Sans](https://github.com/IBM/plex) (Latin, Hebrew and Arabic, OFL 1.1) for the interface, and [Lucide](https://lucide.dev) icons (ISC)
- Interface design pass guided by the [unslop](https://github.com/heydamir/unslop) skill by Damir Sokolovsky (CC BY 4.0): a school-notebook direction with warm paper neutrals, one ink-blue accent, and the notebook's red margin rule as the signature detail
- **Vitest** for unit tests, **oxlint** for linting
- **GitHub Actions → GitHub Pages** for CI and deployment

## Getting started

Requires Node 22+.

```bash
git clone https://github.com/mohamad-mhajna/qalam.git
cd qalam
npm install
npm run dev        # http://localhost:5173/qalam/
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit tests (bidi, wrapping, pagination, seeding, scanner, normalisation, archive, .docx and PDF import, i18n, state) |
| `npm run lint` | oxlint |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run preview` | Serve the production build locally |

### Deploying your own copy

Every push to `main` runs lint, tests and build, then deploys with [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. If your repository isn't named `qalam`, change `base` in [`vite.config.ts`](vite.config.ts).

## Project structure

```
src/
├── app/          App shell, reducer + localStorage persistence, layout hook
├── components/   Controls, live preview, export dialog, handwriting wizard, UI primitives
├── engine/       Rendering pipeline (framework-free, unit-tested)
│   └── renderers/  ScriptRenderer strategies + registry
├── export/       PNG / ZIP / PDF export
├── fonts/        Font catalog (with credits), GlyphSource interface, registry
├── handwriting/  Custom handwriting: template, scanner (worker), glyph source, storage
├── import/       Word (.docx) / PDF / text import: OOXML text extractor, PDF line + paragraph rebuilding
└── i18n/         en / he / ar dictionaries and provider
```

## Fonts & credits

All fonts are licensed under the [SIL Open Font License 1.1](https://openfontlicense.org). Each package's `LICENSE` file was checked before bundling. They are served from this site through [Fontsource](https://fontsource.org), and no requests go to Google.

| Font | Used for | Designer | License |
|---|---|---|---|
| [Caveat](https://fonts.google.com/specimen/Caveat) | English (default) | Pablo Impallari | OFL 1.1 |
| [Kalam](https://fonts.google.com/specimen/Kalam) | English | Indian Type Foundry | OFL 1.1 |
| [Indie Flower](https://fonts.google.com/specimen/Indie+Flower) | English | Kimberly Geswein | OFL 1.1 |
| [Gveret Levin](https://fonts.google.com/specimen/Gveret+Levin) | Hebrew (default) | Alef Alef Alef | OFL 1.1 |
| [Playpen Sans Hebrew](https://fonts.google.com/specimen/Playpen+Sans+Hebrew) | Hebrew | TypeTogether | OFL 1.1 |
| [Amatic SC](https://fonts.google.com/specimen/Amatic+SC) | Hebrew | Vernon Adams, Ben Nathan (Hebrew) | OFL 1.1 |

The same list lives in code in [`src/fonts/catalog.ts`](src/fonts/catalog.ts).

The interface itself is set in [IBM Plex Sans](https://github.com/IBM/plex), [IBM Plex Sans Hebrew](https://github.com/IBM/plex) and [IBM Plex Sans Arabic](https://github.com/IBM/plex) by Mike Abbink and Bold Monday for IBM (OFL 1.1).

## Roadmap

- [x] Hebrew + English, mixed bidi text, auto direction
- [x] Realism controls with seeded randomness
- [x] Lined / grid / blank paper, multi-page, PNG + PDF export
- [x] UI in English, Hebrew and Arabic
- [ ] **Arabic handwriting.** Add an `arabicRenderer` (whole-word pieces, so letters stay connected), bundle Arabic handwriting fonts (e.g. Aref Ruqaa), and register both. Bidi, wrapping and pagination already handle Arabic.
- [x] **Phase 2: your own handwriting.** Template, photo scan, review, and save, with two variants per letter.
- [ ] Arabic handwriting templates: up to **four forms per letter**. The Arabic renderer chooses each letter's form from Unicode joining types, because handwriting sources report `shapesText: false`.
- [ ] Vector tracing of scanned glyphs (smoother edges at very large print sizes)
- [ ] Generate a downloadable `.otf` from your handwriting (e.g. with `opentype.js`)
- [ ] Paper textures and pen-pressure simulation

## License

[MIT](LICENSE) © Mohamad Mahajna. Bundled fonts keep their own OFL 1.1 license.
