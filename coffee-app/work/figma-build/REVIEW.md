# Fresh-eyes review of the Ondo Figma file

You are opening a Figma file for the first time. You know nothing about this app beyond what the file shows you. Don't read any other file in this folder, and don't look at the app's code. Judge only what's on the canvas.

## The file

- fileKey `JjYZ36KumcZZpcTq4FxorT`
- sessionId `ec349dbc-c68d-4c2f-a653-8206a5b1c63c`: pass it on every Figma call.
- Pages, in order. The pages before them belong to other projects, so ignore those.
  - `2779:2136` ↳ Ondo · 00 Cover
  - `2779:2137` ↳ Ondo · 01 Start here
  - `2779:2138` ↳ Ondo · 02 Design system
  - `2779:2139` 03 First run
  - `2779:2140` 04 Home & the menu
  - `2779:2141` 05 Make me…
  - `2779:2142` 06 Brewing
  - `2779:2143` 07 Taste check
  - `2779:2144` 08 Schedule & your brews
  - `2779:2145` 09 Coffees
  - `2779:2146` 10 A new bag
  - `2779:2147` 11 Settings & care
  - `2779:2148` 12 Lock screen
  - `2814:6281` Components

## How to look

**This is read-only. Never change anything in the file.**

Look the way a person would. First take `get_screenshot` of a whole page at maxDimension 2400 to see its layout and spacing. Then screenshot its sections (the white panels) at 1600–2400 so you can read the words. Save the PNGs and open them with Read.

To find a page's sections, run a read-only `use_figma`. Load the `figma:figma-use` skill first and pass skillNames "figma-use". For example:

```js
const p = await figma.getNodeByIdAsync('2779:2141');
await figma.setCurrentPageAsync(p);
return p.children.map(n => `${n.id} ${n.type} ${n.name}`);
```

## What the designer wants to know

The designer is handing this file to someone with very little context. That person should understand quickly:

- what the app is,
- what the screens are,
- how it works as a whole.

They want it simple, calm and uncluttered. The notes should give broad intentions, not every decision or technical detail. Lean towards removing things rather than adding them. Only ask for a new note when something can't be understood without one.

## Report (keep it short, under 450 words)

1. **In two sentences:** what you think the app is and how it works, from the file alone. If you got it wrong, that's a finding.
2. **Your path:** which page you got lost on or skimmed past, if any.
3. **Up to 8 findings, most important first.** Give each one:
   - the page and the section name,
   - what confused you or felt cluttered,
   - the smallest fix.

   Look for:
   - jargon,
   - a note that over-explains,
   - text too small or cramped,
   - spacing that's too tight or uneven,
   - arrows you couldn't follow,
   - a section you couldn't tell the point of,
   - inconsistency between pages,
   - anything that reads as machine-written rather than a designer talking.
4. **What you'd delete.**

Name the exact words you'd cut when you can.
