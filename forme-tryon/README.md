# FORME Try-on

Swipe real Zara pieces onto a person: hoodies, knits, blazers, overshirts, different jeans,
boots and sneakers, caps and beanies. An AI try-on model dresses the person in each
one. Iteration 3, after the 3D spike in `../forme-3d/iterations/`.

```sh
npm install --legacy-peer-deps
npm run catalog      # pull a varied set of Zara men's products into public/catalog.json
npm run dev          # http://localhost:5190
```

The stand-in model (`public/person/standin.png`) is a render of Ten24's free scan (credit:
Ten24). Copy it from `../forme-3d/pipeline/raw/tryon-person.png`, or use any full-length
photo at 3:4. "Use my photo" swaps in your own; it is kept in the browser.

## How it works

- **Rows.**
  - On desktop, the hats, tops, bottoms and shoes rows run across the person at the height of
    the body part they dress, and pass behind the person's silhouette. The person's
    background is removed in the browser with a border flood-fill (`src/keyer.js`).
  - "As shown" (the person's own item) sits in the middle of each row.
  - On a narrow portrait screen, the rows stack under the person instead.
- **Try-on.** Calls go straight from the visitor's browser to free public demos on Hugging
  Face, so each visitor uses their own free GPU quota and there is nothing to host or pay for:
  - **tops and bottoms:** FASHN VTON 1.5 (`fashn-ai/fashn-vton-1.5`), a dedicated try-on
    model (Apache-2.0)
  - **shoes and hats:** Qwen-Image-Edit-2509, told to put the product from image 2 onto the
    person in image 1
- **Order and caching.** Pieces go on in a fixed order (bottoms, top, shoes, hat). Every step
  is cached in IndexedDB under the chain that made it, so outfits you've seen come back
  instantly, and changing only the hat re-uses everything beneath it. The latest swipe
  always wins.
- **Motion.**
  - While a piece is being made, light runs over that part of the body.
  - The new look then wipes in from the side the product came from.
  - The total counts up to its new value.
  - Reduced-motion preference: the wipe becomes a quick cross-fade.

| Param | Effect |
|---|---|
| `?engine=stub` | fake try-on: draws the product over the body part, uploads nothing. Used by the scripts. |

Scripts:
- `node scripts/shot.mjs <url> <out.png> [waitMs] [w] [h]`: a still, plus page errors.
- `node scripts/drive.mjs <outDir>`: wheels each row with real input on the stub engine, and
  prints the picks, the total, the status and the Shop sheet.
- `node scripts/connect-check.mjs`: confirms the real engine connects to the free Space,
  reading its config only.

## Try-on needs a free Hugging Face account

The free GPUs behind the try-on (ZeroGPU) give each tier a daily allowance:

| Tier | Daily GPU time |
|---|---|
| Anonymous, per network | 2 min |
| Free account | 5 min |
| PRO | 40 min |

On an office network the anonymous allowance is already spent, so the server refuses with
"ZeroGPU runs limit". **Turn on try-on** takes a free Read token from
https://huggingface.co/settings/tokens, keeps it in this browser, and sends it only to
Hugging Face. The client must connect with `events: ['data', 'status']`; otherwise a
refused job just ends silently and the real reason never shows
(`scripts/diag/fashn-own-examples.mjs` reproduces this using FASHN's own example photos,
passed by link).

## Known limits

- The first try-on of each piece waits in the free GPU queue, roughly 20–60 s for clothes
  and longer for shoes and hats. After that it's instant (cached).
- About 5 GPU minutes a day per free account: roughly a dozen or more clothing try-ons. For a public demo, either every visitor brings a Hugging Face account, or the stand-in's looks are pre-generated once and served as images.
- Shoes and hats go through a general image editor, so they're less exact than the clothes.
- Zara's product images load from Zara's CDN at runtime and aren't stored here. A public
  deployment would still show Zara's products and photos, so it should be labelled as an
  unofficial concept.
