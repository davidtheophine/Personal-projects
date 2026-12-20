// ---- Ondo handoff lib v2: paste this whole block at the top of every use_figma script (defines helpers only) ----
const K2 = {
  Note: "2815:3222", ArrowLabel: "2780:2175", COMPONENTS_PAGE: "2814:6281", BLUE: "0D99FF", GREY: "9A9A9A",
  S: { title: "S:3655dd186227e20da3c8117365878bf5e575f21f,", intro: "S:fb237fede11f5b5871acda60a5a08992a8c0b747,",
    secTitle: "S:f9d0df76fecd63848c59b4414c7122dd53ceed13,", secText: "S:eb20e18e613a804be4110667fa7c2b3f8a9acc03,",
    screen: "S:7fab369699a18763f9070533e1190432f321883f,", note: "S:75d161d389091a55968fc767630cf6b590a25643," },
  PAD: 120, GAP: 200, GAP_STATES: 120, SEC_GAP: 160,
};
const hex = (h) => { h = h.replace("#", ""); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 }; };
const solid = (h, o = 1) => [{ type: "SOLID", color: hex(h), opacity: o }];
const node = (id) => figma.getNodeByIdAsync(id);
const abs = (n) => { const b = n.absoluteBoundingBox; return { x: b.x, y: b.y, w: b.width, h: b.height }; };
function toLocal(parent, p) { if (parent.type === "PAGE") return p; const t = parent.absoluteTransform; return { x: p.x - t[0][2], y: p.y - t[1][2] }; }
function props(inst, map) { const defs = inst.componentProperties, out = {}; for (const [k, v] of Object.entries(map)) { const key = Object.keys(defs).find((d) => d.split("#")[0] === k); if (key) out[key] = v; } inst.setProperties(out); return inst; }
async function fonts() { await Promise.all([["Inter", "Regular"], ["Inter", "Medium"], ["Inter", "Semi Bold"], ["SF Pro", "Semibold"]].map(([family, style]) => figma.loadFontAsync({ family, style }))); }
// a text node with a Handoff style. w = wrap width (omit to hug). color: hex.
async function T(parent, chars, style, x, y, w, color = "111111") {
  const t = figma.createText(); parent.appendChild(t); await t.setTextStyleIdAsync(K2.S[style]); t.characters = chars; t.fills = solid(color);
  if (w) { t.textAutoResize = "HEIGHT"; t.resize(w, t.height); } else t.textAutoResize = "WIDTH_AND_HEIGHT";
  t.x = x; t.y = y; t.name = chars.length > 40 ? chars.slice(0, 40) + "…" : chars; return t;
}
// the page's intro, top left: a title and 1–3 sentences in first person
async function intro(page, title, text) {
  const a = await T(page, title, "title", 0, 0); a.name = "Title";
  const b = await T(page, text, "intro", 0, 96, 880, "4A4A4A"); b.name = "Intro"; return { title: a, text: b, bottom: 96 + b.height };
}
// a white section with a title (and an optional line under it). Returns { s, top } where top = y for screen names.
async function sec(page, name, x, y, text) {
  const s = figma.createSection(); s.name = name; page.appendChild(s); s.x = x; s.y = y; s.resizeWithoutConstraints(1000, 1000); s.fills = solid("FFFFFF");
  const t = await T(s, name, "secTitle", K2.PAD, K2.PAD); t.name = "Section title";
  let top = K2.PAD + 40 + 48;
  if (text) { const d = await T(s, text, "secText", K2.PAD, K2.PAD + 52, 1000, "5A5A5A"); d.name = "Section text"; top = K2.PAD + 52 + d.height + 48; }
  return { s, top };
}
// put screens in a row inside a section: [[frame, "Name"], …]; returns the right edge. Names sit 12 above each screen.
async function row(s, items, x0, y, gap = K2.GAP) {
  let x = x0;
  for (const [f, name] of items) {
    s.appendChild(f); f.x = x; f.y = y + 36;
    const n = await T(s, name, "screen", x, y); n.name = `Name · ${name}`;
    x += f.width + gap;
  }
  return x - gap;
}
// fit a section around its content with PAD on the right and bottom
function fit(s) { let r = 0, b = 0; for (const c of s.children) { r = Math.max(r, c.x + c.width); b = Math.max(b, c.y + c.height); } s.resizeWithoutConstraints(r + K2.PAD, b + K2.PAD); return s; }
// a sticky note (body only, plain words, first person)
async function note(parent, text, x, y, w = 300) {
  const n = (await node(K2.Note)).createInstance(); parent.appendChild(n); props(n, { Text: text }); n.resize(w, n.height); n.primaryAxisSizingMode = "AUTO"; n.x = x; n.y = y; n.name = "Note"; return n;
}
/** arrow(parent, from, to, opts): opts.from/to sides ("right" default → "left") or abs points; opts.via "h"|"v"|"straight";
 *  opts.exit = the screen `from` sits in (line leaves that screen's edge level with `from`); opts.label; opts.auto = grey dashed. */
async function arrow(parent, from, to, opts = {}) {
  const side = (n, s) => { if (s && typeof s === "object" && !("type" in s)) return s; const b = abs(n); return s === "left" ? { x: b.x, y: b.y + b.h / 2 } : s === "top" ? { x: b.x + b.w / 2, y: b.y } : s === "bottom" ? { x: b.x + b.w / 2, y: b.y + b.h } : { x: b.x + b.w, y: b.y + b.h / 2 }; };
  let a0 = side(from, opts.from || "right");
  if (opts.exit) { const e = abs(opts.exit), f = abs(from); a0 = { x: e.x + e.w, y: f.y + f.h / 2 }; }
  const A = toLocal(parent, a0), B = toLocal(parent, side(to, opts.to || "left"));
  const gap = 16; let pts;
  if (opts.via === "straight" || Math.abs(A.y - B.y) < 1 || Math.abs(A.x - B.x) < 1) pts = [A, B];
  else if (opts.via === "v") { const my = opts.midY ?? (A.y + B.y) / 2; pts = [A, { x: A.x, y: my }, { x: B.x, y: my }, B]; }
  else { const mx = opts.midX ?? (A.x + B.x) / 2; pts = [A, { x: mx, y: A.y }, { x: mx, y: B.y }, B]; }
  const nudge = (i, j) => { const d = Math.sign(pts[j].x - pts[i].x), e = Math.sign(pts[j].y - pts[i].y); pts[i] = { x: pts[i].x + d * gap, y: pts[i].y + e * gap }; };
  nudge(0, 1); nudge(pts.length - 1, pts.length - 2);
  const minx = Math.min(...pts.map((p) => p.x)), miny = Math.min(...pts.map((p) => p.y));
  const v = figma.createVector(); parent.appendChild(v);
  await v.setVectorNetworkAsync({ vertices: pts.map((p, i) => ({ x: p.x - minx, y: p.y - miny, strokeCap: i === pts.length - 1 ? "ARROW_LINES" : "ROUND", cornerRadius: i > 0 && i < pts.length - 1 ? 20 : 0 })), segments: pts.slice(1).map((_, i) => ({ start: i, end: i + 1 })), regions: [] });
  const col = opts.auto ? K2.GREY : K2.BLUE;
  v.x = minx; v.y = miny; v.strokes = solid(col); v.strokeWeight = 2; v.strokeJoin = "ROUND"; v.fills = []; if (opts.auto) v.dashPattern = [6, 6];
  v.name = `Arrow · ${opts.label || (opts.auto ? "by itself" : "next")}`;
  let lab = null;
  if (opts.label) {
    lab = (await node(K2.ArrowLabel)).createInstance(); parent.appendChild(lab); props(lab, { Label: opts.label });
    let best = 0, bi = 1; for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); if (L > best) { best = L; bi = i; } }
    lab.x = (pts[bi].x + pts[bi - 1].x) / 2 - lab.width / 2; lab.y = (pts[bi].y + pts[bi - 1].y) / 2 - lab.height / 2; lab.name = `Arrow label · ${opts.label}`;
    if (opts.auto) lab.fills = solid(K2.GREY);
  }
  return { vector: v, label: lab };
}
// an exit to another page: an arrow out of the screen's right edge (level with the button), down or up by dy,
// then along to a blue line of text naming where it goes; the gesture's label sits on that last straight part
async function exit(s, button, screen, gesture, dest, dy = 0) {
  const e = abs(screen), b = abs(button); const L = toLocal(s, { x: e.x + e.w + 280, y: b.y + b.h / 2 + dy });
  const t = await T(s, dest, "screen", L.x, L.y - 12, undefined, K2.BLUE); t.name = `Exit · ${dest}`;
  await arrow(s, button, t, { exit: screen, label: gesture, midX: e.x + e.w + 48 - abs(s).x });
  return t;
}
// a prototype link: tapping `hot` (inside a screen) opens the screen `dest`
async function link(hot, dest) { await hot.setReactionsAsync([...(hot.reactions || []), { trigger: { type: "ON_CLICK" }, actions: [{ type: "NODE", destinationId: dest.id, navigation: "NAVIGATE", transition: { type: "SMART_ANIMATE", easing: { type: "EASE_OUT" }, duration: 0.3 }, preserveScrollPosition: false }] }]); }
// ---- end of lib v2 ----
