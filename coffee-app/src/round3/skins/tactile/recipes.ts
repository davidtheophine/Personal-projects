/**
 * Each material's recipe, element by element, in Figma's words (the frames print these small beside each element;
 * NOTES.md has them in full). Shadows read x y blur spread colour opacity. "Inner" is Figma's Inner shadow, "Drop" its
 * Drop shadow, "stroke inside 0.5" a 0.5 px inside stroke.
 */
export type Recipe = {
  primary: string
  alarm: string
  keyBlack: string
  segBlack: string
  card: string
  sheet: string
  small: string
  circle: string
  keySheet: string
  segSheet: string
}

export const RECIPES: Record<string, Recipe> = {
  soft: {
    primary: "Fill 180° #FBFBFB → #E8E8E8 · Inner 0 1 0 #FFF · Inner 0 −2 1 #000 8% · Pressed: 180° #E0E0E0 → #EAEAEA, Inner 0 2 4 #000 22%, y +1 · Disabled: #161616, Inner 0 1 3 #000 70%",
    alarm: "Rubber: 180° #2D2D2D → #202020 · Inner 0 1 0 #FFF 10% · Inner 0 −1 0 #000 50% · Lit: latched, --coffee-pale, Inner 0 2 3 #000 22%, its ink black or white by the coffee",
    keyBlack: "Rubber as the alarm · Pressed: #1A1A1A, Inner 0 2 4 #000 75% · Disabled: #141414, stroke inside 0.5 #FFF 5%, glyph 24% · On (Now): latched, --coffee-pale",
    segBlack: "Track #121212, Inner 0 1 3 #000 80% · Thumb 180° #313131 → #252525, Inner 0 1 0 #FFF 12%, Inner 0 −1 0 #000 50%, Drop 0 1 2 #000 60%",
    card: "Over the art: Inner 0 1 0 #FFF 24%, Inner 0 −1 0 #000 20% · Picked: stroke inside 2 #FFF, then 1 #000 30% · Pressed: scale 98%, Inner 0 2 6 #000 35%",
    sheet: "Fill 180° #F4F4F4 → #EFEFEF · Inner 0 1 0 #FFF · Inner 0 −1 0 #000 7% · Inner 0 −8 12 −8 #000 6%: its lower edge turning from the light",
    small: "Fill 180° #FFF → #F6F6F6 · stroke inside 0.5 #000 6% · Drop 0 1 2 #000 12% · Drop 0 6 14 −8 #000 22% · Pressed: #ECECEC, Inner 0 1 3 #000 14%",
    circle: "Well #E9E9E9 · Inner 0 2 3 #000 9% · Inner 0 8 14 −8 #000 10% · Drop 0 1 0 #FFF 95% · Open: rises, the white key, Drop 0 1 2 #000 14% + 0 12 22 −10 #000 28% · Locked: flush #EDEDED",
    keySheet: "The white key: as the avatar, Drop 0 8 16 −8 #000 24% · Pressed: #EBEBEB, Inner 0 1 3 #000 16% · Disabled: #EBEBEB, Inner 0 1 2 #000 6%, glyph 24% · On: --coffee-pale-light, latched",
    segSheet: "Track #E7E7E7, Inner 0 1 3 #000 10%, Drop 0 1 0 #FFF 95% · Thumb: the white key · the others' ink #000 55%",
  },
  machined: {
    primary: "Bead-blasted aluminium: 180° #E6E7E8 → #C9CACC · Inner 0 1 0 #FFF 85% (the chamfer) · Inner 0 −1 0 #000 22% · Pressed: 180° #C5C6C8 → #D3D4D6, chamfer reversed · Disabled: #1B1B1C",
    alarm: "Graphite anodised: 180° #38383A → #2A2A2C · Inner 0 1 0 #FFF 16% · Inner 0 −1 0 #000 50% · Lit: aluminium set down a step, Inner 0 1 0 #000 20% + 0 1 3 #000 14%",
    keyBlack: "Graphite as the alarm · Pressed: 180° #232325 → #2C2C2E, Inner 0 1 0 #000 55% + 0 1 3 #000 50% · Disabled: #19191A, stroke inside 1 #FFF 5% · On: aluminium, set down",
    segBlack: "Channel #0E0E0F, Inner 0 1 2 #000 90%, Inner 0 −1 0 #FFF 8% · Thumb: the aluminium block, chamfer Inner 0 1 0 #FFF 85%",
    card: "Over the art: Inner 0 1 0 #FFF 30% (chamfer), stroke inside 0.5 #FFF 12% · Picked: an aluminium bezel, strokes inside 1 #8E8F91, 3 #D6D7D9, 4 #000 35%",
    sheet: "Satin panel #F2F2F2 · Inner 0 −1 0 #000 12% · Inner 0 −2 0 #FFF 70%: a turned edge at its foot",
    small: "Satin panel key: 180° #FAFAFA → #ECECEC · stroke outside 1 #000 10% (the seam) · Inner 0 1 0 #FFF · Drop 0 1 1 #000 10% · Pressed: #E7E7E7, Inner 0 1 2 #000 14%",
    circle: "Satin disc 180° #F9F9F9 → #E8E8E8 in its seam (stroke outside 1 #000 10%), Inner 0 1 0 #FFF · Open: anodised --coffee-deep-light, stroke outside 1 #000 32% · Locked: the seat alone",
    keySheet: "The satin panel key · Pressed: #E7E7E7 · Disabled: #EEEEEE, seam #000 6%, glyph 24% · On: graphite 180° #3A3A3C → #262628",
    segSheet: "Channel #E3E3E3, Inner 0 1 2 #000 16%, Inner 0 −1 0 #FFF 80% · Thumb: anodised --coffee-deep-light, chamfer Inner 0 1 0 #FFF 30%",
  },
  moulded: {
    primary: "Moulded in --coffee-gradient (90°), over it 180° #FFF 24% → 0% at 50% · Inner 0 1 0 #FFF 45% · Inner 0 −3 0 #000 16% (the lip) · Pressed: lip gone, Inner 0 2 5 #000 26%, y +2 · Disabled: #1C1C1C",
    alarm: "Dark cap 180° #2E2E2E → #242424 · Inner 0 1 0 #FFF 10% · Inner 0 −3 0 #000 45% · Pressed: Inner 0 2 4 #000 60%, y +2 · Lit: a cap in --coffee-pale, Inner 0 −3 0 #000 20%",
    keyBlack: "The dark cap · Disabled: #161616, stroke inside 0.5 #FFF 5%, glyph 24% · On (Now): a cap in --coffee-pale, its ink black or white by the coffee",
    segBlack: "Track #111, Inner 0 2 4 #000 80% · Thumb: a cap in --coffee-pale, Inner 0 1 0 #FFF 40%, Inner 0 −3 0 #000 20%",
    card: "Over the art: Inner 0 1 0 #FFF 26%, Inner 0 −3 0 #000 18% (the lip) · Picked: stroke inside 2.5 #FFF · Pressed: y +2, lip gone, Inner 0 2 5 #000 30%",
    sheet: "Fill #F2F2F2 · Inner 0 1 0 #FFF · Inner 0 −3 0 #000 6%: the sheet's own moulded lip",
    small: "White cap 180° #FDFDFD → #F1F1F1 · Inner 0 −3 0 #000 7% · stroke inside 0.5 #000 6% · Drop 0 1 1 #000 12% · Drop 0 6 12 −6 #000 20% · Pressed: lip gone, y +2",
    circle: "The white cap · Open: a cap in --coffee-deep-light, Inner 0 −3 0 #000 20%, Inner 0 1 0 #FFF 28%, Drop 0 8 14 −6 #000 26% · Locked: flush #ECECEC",
    keySheet: "The white cap · Pressed: #EDEDED, y +2 · Disabled: #EBEBEB, glyph 24% · On: a cap in --coffee-deep-light",
    segSheet: "Track #E5E5E5, Inner 0 2 4 #000 9%, Drop 0 1 0 #FFF 95% · Thumb: the white cap",
  },
}

/** the depth frame's levels, a short recipe each: on black (flush, resting, pressed, on, main), on the sheet (well, flush, resting, pressed, open) */
export const DEPTH: Record<string, { black: string[]; sheet: string[] }> = {
  soft: {
    black: ["#141414 · stroke inside 0.5 #FFF 5%", "Inner 0 1 0 #FFF 10% · Inner 0 −1 0 #000 50%", "#1A1A1A · Inner 0 2 4 #000 75%", "--coffee-pale · Inner 0 2 3 #000 22%", "180° #FBFBFB → #E8E8E8 · Inner 0 1 0 #FFF · Inner 0 −2 1 #000 8%"],
    sheet: ["#E9E9E9 · Inner 0 2 3 #000 9% · Inner 0 8 14 −8 #000 10% · Drop 0 1 0 #FFF", "#EDEDED · stroke inside 1 #000 5%", "Drop 0 1 2 #000 14% · Drop 0 8 16 −8 #000 24%", "#EBEBEB · Inner 0 1 3 #000 16%", "Drop 0 1 2 #000 14% · Drop 0 12 22 −10 #000 28%"],
  },
  machined: {
    black: ["#19191A · stroke inside 1 #FFF 5%", "Inner 0 1 0 #FFF 16% · Inner 0 −1 0 #000 50%", "Inner 0 1 0 #000 55% · Inner 0 1 3 #000 50%", "aluminium · Inner 0 1 0 #000 20% · Inner 0 1 3 #000 14%", "180° #E6E7E8 → #C9CACC · Inner 0 1 0 #FFF 85% · Inner 0 −1 0 #000 22%"],
    sheet: ["Seated: stroke outside 1 #000 10% · Inner 0 1 0 #FFF · Drop 0 1 2 #000 8%", "The seat alone: stroke outside 1 #000 12%", "Seam 1 #000 10% · Inner 0 1 0 #FFF · Drop 0 1 1 #000 10%", "#E7E7E7 · Inner 0 1 2 #000 14%", "--coffee-deep-light · stroke outside 1 #000 32% · Inner 0 1 0 #FFF 30%"],
  },
  moulded: {
    black: ["#161616 · stroke inside 0.5 #FFF 5%", "Inner 0 1 0 #FFF 10% · Inner 0 −3 0 #000 45% (the lip)", "lip gone · Inner 0 2 4 #000 60% · y +2", "--coffee-pale · Inner 0 −3 0 #000 20%", "--coffee-gradient · Inner 0 1 0 #FFF 45% · Inner 0 −3 0 #000 16%"],
    sheet: ["The white cap · Inner 0 −3 0 #000 7% · Drop 0 1 1 12% · Drop 0 6 12 −6 20%", "#ECECEC · stroke inside 1 #000 5%", "The white cap", "lip gone · Inner 0 1 2 #000 10% · y +2", "--coffee-deep-light · Inner 0 −3 0 #000 20% · Drop 0 8 14 −6 #000 26%"],
  },
}
