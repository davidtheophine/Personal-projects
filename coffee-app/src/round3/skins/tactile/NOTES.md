# Tactile materials: Soft, Machined, Moulded

Three design systems for the surfaces of round 3, picked with the Material pill (`skin=soft|machined|moulded`). Each one restyles the kit's parts by `data-part` under `[data-skin]` (`skin.css`) and leaves his layout alone. Its frames (`frames.tsx`): **The system** (every element in every state, on black and on the sheet, with its recipe), **Depth** (the levels) and **Colour, three coffees** (Geisha, Pink Bourbon Thermal Shock, Gayo Wet-Hulled).

The light comes from above in all three. A raised thing gets a highlight on its top edge and a tight contact shadow under it, plus a faint wide one on the sheet. A pressed thing gets its edge reversed and a shade inside. There is no glow, pool of light or vignette anywhere. On black a drop shadow can't show, so a key on black reads as raised from its top highlight and its lip alone. Presses answer at once: `:active` swaps the surface with a 0 ms transition, and the rest change in 70 ms.

Shadows below read **x y blur spread colour opacity**. *Inner* is Figma's Inner shadow and *Drop* its Drop shadow. Figma's blur equals CSS's blur radius, so the numbers carry across unchanged.

## Soft

**The idea.** Soft white plastic keys raised off the sheet. The three circles are wells pressed into it, and the open one rises out of its well as a white key. On black, the keys are dark soft-touch rubber. Anything switched on (the alarm with a time set, Now) is latched down and moulded in the coffee's palest tone. Brew stays white.

| Element | Figma recipe |
|---|---|
| Sheet | Fill linear 180°: #F4F4F4 → #EFEFEF. Inner 0 1 0 0 #FFF 100%. Inner 0 −1 0 0 #000 7%. Inner 0 −8 12 −8 #000 6% (its lower edge turning away from the light). |
| Avatar, Home's pill | Fill 180°: #FFFFFF → #F6F6F6. Stroke inside 0.5 #000 6%. Drop 0 1 2 0 #000 12%. Drop 0 6 14 −8 #000 22%. **Pressed**: fill #ECECEC, Inner 0 1 3 0 #000 14%, stroke inside 0.5 #000 6%. |
| Circle (rest: a well) | Fill #E9E9E9. Inner 0 2 3 0 #000 9%. Inner 0 8 14 −8 #000 10%. Inner 0 −1 1 0 #FFF 85%. Drop 0 1 0 0 #FFF 95% (light on the well's lower rim). **Pressed**: #E3E3E3, Inner 0 3 6 0 #000 16%, Inner 0 10 16 −8 #000 10%. |
| Circle open | Fill 180°: #FFFFFF → #F7F7F7. Stroke inside 0.5 #000 5%. Drop 0 1 2 0 #000 14%. Drop 0 12 22 −10 #000 28%. Ink #000. |
| Circle locked (brewing) | Fill #EDEDED. Stroke inside 1 #000 5%. No shadows: flush, with nothing to press. |
| Brew | Fill 180°: #FBFBFB → #E8E8E8. Inner 0 1 0 0 #FFF 100%. Inner 0 −2 1 0 #000 8% (the lip). His word fill stays: 180°, #000 90% → #666 90%. **Pressed**: fill 180° #E0E0E0 → #EAEAEA, Inner 0 2 4 0 #000 22%, stroke inside 0.5 #000 10%, y +1. **Disabled**: #161616, Inner 0 1 3 0 #000 70%, stroke inside 0.5 #FFF 6%, word #FFF 30%. |
| Alarm, keys on black (rubber) | Fill 180°: #2D2D2D → #202020. Inner 0 1 0 0 #FFF 10%. Inner 0 −1 0 0 #000 50%. **Pressed**: #1A1A1A, Inner 0 2 4 0 #000 75%. **Disabled**: #141414, stroke inside 0.5 #FFF 5%, glyph #FFF 24%. |
| Alarm lit, Now on | Fill `coffee/pale`. Inner 0 2 3 0 #000 22%. Stroke inside 0.5 #000 12%. Ink `coffee/ink-on-pale`. |
| Keys on the sheet | As the avatar, but Drop 0 8 16 −8 #000 24%. **Pressed**: #EBEBEB, Inner 0 1 3 0 #000 16%. **Disabled**: #EBEBEB, Inner 0 1 2 0 #000 6%, glyph #000 24%. **On**: fill `coffee/pale-light`, Inner 0 2 3 0 #000 16%. |
| Segmented on black | Track #121212, Inner 0 1 3 0 #000 80%, stroke inside 0.5 #FFF 6%. Thumb 180°: #313131 → #252525, Inner 0 1 0 0 #FFF 12%, Inner 0 −1 0 0 #000 50%, Drop 0 1 2 0 #000 60%. Ink #FFF; the unpicked options #FFF 55%. |
| Segmented on the sheet | Track #E7E7E7, Inner 0 1 3 0 #000 10%, stroke inside 0.5 #000 4%, Drop 0 1 0 0 #FFF 95%. Thumb: the white key. The unpicked options #000 55%. **Pressed option**: #000 4%, Inner 0 1 3 0 #000 10%. |
| Coffee card | A layer over the art: Inner 0 1 0 0 #FFF 24%, Inner 0 −1 0 0 #000 20%. **Picked**: stroke inside 2 #FFF, then an inside stroke 1 #000 30% within it. No ✓. **Pressed**: scale 98%, Inner 0 2 6 0 #000 35%. |

## Machined

**The idea.** The machine's own materials. Brew is bead-blasted aluminium, like the knob on the machine's side. The keys on black are graphite anodised aluminium. On the sheet, the keys and circles are satin white panels seated in a hairline seam, like the machine's own panel gaps. Every edge has one fine chamfer that catches the light. Picking turns a thing to the other metal: on black, a key turns aluminium and sits a step down; on the sheet, the open circle and the picked level are anodised in the coffee's deep tone. Anodising is the one way this material takes colour.

| Element | Figma recipe |
|---|---|
| Sheet | Fill #F2F2F2. Inner 0 −1 0 0 #000 12%. Inner 0 −2 0 0 #FFF 70% (a turned edge at its foot). |
| Avatar, pill, keys on the sheet (satin panel) | Fill 180°: #FAFAFA → #ECECEC. Stroke **outside** 1 #000 10% (the seam). Inner 0 1 0 0 #FFF 100%. Inner 0 −1 0 0 #000 6%. Drop 0 1 1 0 #000 10%. **Pressed**: #E7E7E7, seam #000 12%, Inner 0 1 2 0 #000 14%. **Disabled**: #EEEEEE, seam #000 6%, glyph #000 24%. **On**: graphite 180° #3A3A3C → #262628, seam #000 45%, Inner 0 1 0 0 #FFF 16%, ink #FFF. |
| Circle | Fill 180°: #F9F9F9 → #E8E8E8. Stroke outside 1 #000 10%. Inner 0 1 0 0 #FFF. Inner 0 −1 0 0 #000 6%. Drop 0 1 2 0 #000 8%. **Pressed**: #E6E6E6, seam #000 12%, Inner 0 1 2 0 #000 14%. |
| Circle open (anodised) | Fill `coffee/deep-light`, with a layer above it of 180° #FFF 12% → #000 10%. Stroke outside 1 #000 32%. Inner 0 1 0 0 #FFF 30%. Inner 0 −1 0 0 #000 20%. Drop 0 1 2 0 #000 18%. Ink `coffee/ink-on-deep-light`. |
| Circle locked | Its seat alone: fill #F2F2F2, stroke outside 1 #000 12%, Inner 0 1 1 0 #000 5%. |
| Brew (aluminium) | Fill 180°: #E6E7E8 → #C9CACC. Inner 0 1 0 0 #FFF 85% (the chamfer). Inner 0 −1 0 0 #000 22%. His word fill. **Pressed**: 180° #C5C6C8 → #D3D4D6, Inner 0 1 0 0 #000 20%, Inner 0 1 3 0 #000 18%, Inner 0 −1 0 0 #FFF 45%, y +0.5. **Disabled**: #1B1B1C, stroke inside 1 #FFF 7%, word #FFF 30%. |
| Alarm, keys on black (graphite) | Fill 180°: #38383A → #2A2A2C. Inner 0 1 0 0 #FFF 16%. Inner 0 −1 0 0 #000 50%. **Pressed**: 180° #232325 → #2C2C2E, Inner 0 1 0 0 #000 55%, Inner 0 1 3 0 #000 50%, Inner 0 −1 0 0 #FFF 7%. **Disabled**: #19191A, stroke inside 1 #FFF 5%, glyph 24%. |
| Alarm lit, Now on | Aluminium set a step down: 180° #CFD0D2 → #DADBDC, Inner 0 1 0 0 #000 20%, Inner 0 1 3 0 #000 14%, Inner 0 −1 0 0 #FFF 50%. Ink #000, and the clock inverted. |
| Segmented on black | Channel #0E0E0F, Inner 0 1 2 0 #000 90%, Inner 0 −1 0 0 #FFF 8%. Thumb: the aluminium of Brew. |
| Segmented on the sheet | Channel #E3E3E3, Inner 0 1 2 0 #000 16%, Inner 0 −1 0 0 #FFF 80%, stroke outside 1 #000 6%. Thumb: anodised like the open circle. |
| Coffee card | A layer over the art: Inner 0 1 0 0 #FFF 30% (the chamfer), stroke inside 0.5 #FFF 12%. **Picked**: an aluminium bezel made of inside strokes, 1 #8E8F91 then 3 #D6D7D9, with Inner 0 1 0 3 #F0F0F1 and an inside stroke 4 #000 35%. In Figma, three nested inside strokes or one 3 px stroke with a 180° #F0F0F1 → #C9CACC gradient. **Pressed**: Inner 0 1 0 0 #000 45%, Inner 0 1 4 0 #000 35%. |

No brushing, grain, screws, engravings or wordmarks: bead-blasted metal is matte, so a shallow gradient is all it needs. If he wants grain, Figma's Noise (mono, 2 %, size 0.5) on Brew would be the one place for it. I left it out.

## Moulded

**The idea.** Coloured appliance plastic. Every key is a thick moulded cap with a 3 px lip along its foot (an inner shadow). Pressed, the lip collapses and the cap drops 2 px. Brew is moulded in the coffee's whole gradient. Whatever's on or open is moulded in the coffee's tones: the lit alarm and Now in its palest, the open circle and an on key on the sheet in its deep tone. Everything else is a white or dark cap.

| Element | Figma recipe |
|---|---|
| Sheet | Fill #F2F2F2. Inner 0 1 0 0 #FFF. Inner 0 −3 0 0 #000 6% (the sheet's own lip). |
| Avatar, pill, circles, keys on the sheet (white cap) | Fill 180°: #FDFDFD → #F1F1F1. Inner 0 −3 0 0 #000 7% (the lip). Stroke inside 0.5 #000 6%. Drop 0 1 1 0 #000 12%. Drop 0 6 12 −6 #000 20%. **Pressed**: #EDEDED, Inner 0 1 2 0 #000 10%, Drop 0 0.5 0.5 0 #000 10%, y +2. **Disabled**: #EBEBEB, stroke inside 0.5 #000 5%, glyph 24%. |
| Circle open, key on (sheet) | Fill `coffee/deep-light`. Inner 0 −3 0 0 #000 20%. Inner 0 1 0 0 #FFF 28%. Drop 0 1 1 0 #000 14%. Drop 0 8 14 −6 #000 26%. Ink `coffee/ink-on-deep-light`. |
| Circle locked | #ECECEC, stroke inside 1 #000 5%, no lip. |
| Brew | Fill 1: `coffee/gradient` (linear 90°, the coffee's stops, lightest to deepest). Fill 2, above it: 180°, #FFF 24% → #FFF 0% at 50%. Inner 0 1 0 0 #FFF 45%. Inner 0 −3 0 0 #000 16% (the lip). Word ink `coffee/ink-on-mid`. **Pressed**: fill 2 off, Inner 0 2 5 0 #000 26%, y +2. **Disabled**: #1C1C1C, stroke inside 0.5 #FFF 6%, word #FFF 30%: the colour leaves when it can't brew. |
| Alarm, keys on black (dark cap) | Fill 180°: #2E2E2E → #242424. Inner 0 1 0 0 #FFF 10%. Inner 0 −3 0 0 #000 45%. **Pressed**: #222, Inner 0 2 4 0 #000 60%, y +2. **Disabled**: #161616, stroke inside 0.5 #FFF 5%, glyph 24%. |
| Alarm lit, Now on, segment on black | A cap in `coffee/pale`. Inner 0 1 0 0 #FFF 40%. Inner 0 −3 0 0 #000 20%. Ink `coffee/ink-on-pale`. |
| Segmented on the sheet | Track #E5E5E5, Inner 0 2 4 0 #000 9%, Drop 0 1 0 0 #FFF 95%. Thumb: the white cap. It stays white because the open circle beside it already wears the coffee. |
| Coffee card | A layer over the art: Inner 0 1 0 0 #FFF 26%, Inner 0 −3 0 0 #000 18%. **Picked**: stroke inside 2.5 #FFF. **Pressed**: y +2, lip gone, Inner 0 2 5 0 #000 30%. |

## The coffee as Figma variables

These are a **coffee** collection with one mode per coffee, from `src/coffee/data.ts`. The ink variables are black or white, picked by the colour's own lightness: OKLCH L under 0.6 gives white. In CSS that's `oklch(from <colour> clamp(0, (0.6 - l) * 1000, 1) 0 0)`; in Figma, set each mode's value by hand.

| Variable | Geisha | Pink Bourbon | Gayo |
|---|---|---|---|
| `coffee/pale` (on black) | #FCF5B2 | #F5DCFF | #AD357A |
| `coffee/mid` | #E7C2FD | #FF93A9 | #4B5DAB |
| `coffee/pale-light` | #FCF5B2 | #F5DAFF | #8F1F6E |
| `coffee/deep-light` | #E85071 | #8D1E6D | #10173C |
| `coffee/ink-on-pale` | #000 | #000 | #FFF |
| `coffee/ink-on-mid` | #000 | #000 | #FFF |
| `coffee/ink-on-deep-light` | #000 | #FFF | #FFF |
| `coffee/gradient` | the coffee's stops, as `coffeeStops(c, true)` gives them | | |

Figma can't bind a gradient to a variable. Make the gradient a paint style per coffee ("Coffee/Geisha gradient"…), and bind its stops to colour variables if it's needed per mode.

## Where CSS and Figma differ

- **A lit clock in the coffee's ink.** The clock is an `<img>`, so it can't take a CSS colour. A lit one hides it and draws `/r3/clock.svg` as a mask filled with the ink. In Figma, set the icon's stroke to `coffee/ink-on-pale`.
- **Rims on the cards.** The card art covers a card's own inner shadows, so the rims and the picked stroke are drawn on a `::after` layer above the art. In Figma, put a rectangle with those inner shadows and strokes above the art, with no fill.
- **The press.** It's `:active` here and a variant ("Pressed") in Figma. The y +1 or +2 is a 1–2 px nudge of the layer in that variant.
- **The ✓ on Field's picked card is hidden** in these materials, because the brief rules it out. The stroke says "picked" instead.

## Asks

1. **Tag the circles' states.** Please put `data-open` on the open circle and `data-locked` on locked ones (in the kit's `Circle`, or in the sheet part). Today I read them from the parts' CSS-module class names (`[class*="_open_"]`, `[class*="_isLocked_"]`). That works in dev and build, but it's fragile.
2. **`data-ground="sheet"` on the sheet's own − and +** (in the `asDrawn` stepper). I find them as "a key inside the top sheet". The `named` bar's keys carry no `data-ground`, and I treat them as on black, which is right.
3. **Field cards should set `data-on` when picked**, as `DrawnCard` does. I read `aria-pressed="true"`, and hide Field's ✓ by its path.
4. **A role on the bar's main action** (`data-action="stop"`) would let a material set Stop apart from Brew. Moulded's coffee-gradient Stop is fine, but a material may want Stop quieter.
5. **A press-held state in the shoot tool** (mouse down, shoot, mouse up) would let the live click-throughs show `:active`. For now the frames show every pressed state with `data-press`.
