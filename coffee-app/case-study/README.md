# Ondo case study (PDF)

The 26-page case study of the Ondo app, 1920 × 1080 pages on #F2F2F2, written as one HTML page and printed to PDF.

- `ondo-case-study.pdf`: the full PDF (about 11 MB)
- `ondo-case-study-small.pdf`: the same pages with JPEG images (about 7.5 MB), for upload limits
- `preview/page-NN.png`: every page as an image, for checking

## Build it

```bash
cd coffee-app/case-study
npm i puppeteer-core --no-save     # once per computer (needs Google Chrome installed)
node build.mjs                     # the PDFs and every preview page
node build.mjs 5 9                 # the PDFs, and only the previews of pages 5 and 9
```

The build also prints a spill report: anything that runs past the page's bottom or right margin. Keep it empty.
After changing an image in `assets/`, remake its JPEG copy: `python3 tools/small.py assets small/assets 86`.

## What's where

| File | What |
| --- | --- |
| `index.html` | every page, in order, with a `<!-- N · name -->` marker each, and a `data-s` label (the grey one at the top left) |
| `style.css` | the light system: tokens, type, the iPhone mockup (`.phone`, `--w` = the device's width), diagrams, annotations |
| `diagrams.js` | the business flywheel, the core loop, the app map and the annotations on Home |
| `assets/` | screens (`final/`, round folders `r1`–`r3`), lo-fi frames (`lofi/`), the coffee pictures (`cv/`, `sys/`), the machine |
| `fonts/` | Inter |
| `figma-notes.md` | the notes for the Figma file's stickies |
| `research-competitive-audit.md` | the audit behind page 8 |
| `tools/` | `small.py` (JPEG copies), `shadow.py` (the phone's drop shadow as a PNG: blurred CSS shadows print as soft masks that Preview fills grey, so keep box-shadows unblurred), `grid.py` (contact sheets: `python3 tools/grid.py out.png COLS WIDTH files…`), `render.swift` (render PDF pages with PDFKit), and the crop scripts used to cut assets |
| `v1-dark/` | the first, dark version, kept for reference |

## The rules it follows

- Light: #F2F2F2 ground, white cards, ink #0A0A0A in four strengths. Screens always in the iPhone mockup.
- Headlines: the quiet words dim, the key words in `<b>` at full ink. One short grey label per page says what the page is.
- Narrative, in the first person. No timeline, no counts of flows or frames, no mention of how the prototype was made.
- The user has no name or age: "the user", the connoisseur. The machine holds three coffees.
- Screens lead each page: big, spread across it; the text is short and sits beside them.
