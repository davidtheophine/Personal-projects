// ---- Ondo Figma lib: paste this whole block at the top of every use_figma script (it defines helpers only) ----
const K = {
  Note: "2780:2162", Tag: "2780:2171", ScreenLabel: "2780:2172", ArrowLabel: "2780:2175",
  PageHeader: "2780:2177", SectionHeader: "2780:2181", Machine: "2780:2185",
  MACHINE_HASH: "13d61ff649a02af2d627e1b12c7e8544e3b42200", BLUE: { r: 13 / 255, g: 153 / 255, b: 1 },
};
const hex = (h) => { h = h.replace("#", ""); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 }; };
const solid = (h, o = 1) => [{ type: "SOLID", color: hex(h), opacity: o }];
const rgba = (r, g, b, a = 1) => ({ r: r / 255, g: g / 255, b: b / 255, a });
async function fonts() {
  await Promise.all([["Inter", "Regular"], ["Inter", "Medium"], ["Inter", "Semi Bold"], ["SF Pro", "Semibold"]].map(([family, style]) => figma.loadFontAsync({ family, style })));
}
const node = (id) => figma.getNodeByIdAsync(id);
// absolute box of a node → { x, y, w, h }
const abs = (n) => { const b = n.absoluteBoundingBox; return { x: b.x, y: b.y, w: b.width, h: b.height }; };
// absolute point → parent's local coords (parent: PAGE, SECTION or FRAME)
function toLocal(parent, p) {
  if (parent.type === "PAGE") return p;
  const t = parent.absoluteTransform; return { x: p.x - t[0][2], y: p.y - t[1][2] };
}
// set component props by their visible names (strips the #id suffixes)
function props(inst, map) {
  const defs = inst.componentProperties, out = {};
  for (const [k, v] of Object.entries(map)) { const key = Object.keys(defs).find((d) => d.split("#")[0] === k); if (key) out[key] = v; }
  inst.setProperties(out); return inst;
}
async function variant(setId, name) {
  const set = await node(setId); return set.children.find((c) => c.name === name) || set.defaultVariant;
}
// a sticky note: kind = "Decision" | "How it works" | "David said" | "Rule" | "Open question"
async function note(parent, kind, { title, body, source }, x, y, w = 320) {
  const c = await variant(K.Note, `Kind=${kind}`); const n = c.createInstance(); parent.appendChild(n);
  props(n, { Title: title || "", Body: body || "", Source: source || "", "Show title": !!title, "Show source": !!source });
  n.resize(w, n.height); n.primaryAxisSizingMode = "AUTO"; n.x = x; n.y = y; n.name = `Note · ${kind}${title ? " · " + title : ""}`; return n;
}
async function tag(parent, kind, x, y) { // "Variant" | "Pick" | "State" | "Key screen"
  const c = await variant(K.Tag, `Kind=${kind}`); const n = c.createInstance(); parent.appendChild(n); n.x = x; n.y = y; return n;
}
async function screenLabel(parent, title, detail, x, y, w = 402) {
  const n = (await node(K.ScreenLabel)).createInstance(); parent.appendChild(n); props(n, { Title: title, Detail: detail }); n.resize(w, n.height); n.primaryAxisSizingMode = "AUTO"; n.x = x; n.y = y; n.name = `Label · ${title}`; return n;
}
async function pageHeader(parent, eyebrow, title, lede, x = 0, y = 0) {
  const n = (await node(K.PageHeader)).createInstance(); parent.appendChild(n); props(n, { Eyebrow: eyebrow, Title: title, Lede: lede }); n.x = x; n.y = y; n.name = "Page header"; return n;
}
async function sectionHeader(parent, title, description, x, y, w = 900) {
  const n = (await node(K.SectionHeader)).createInstance(); parent.appendChild(n); props(n, { Title: title, Description: description }); n.resize(w, n.height); n.primaryAxisSizingMode = "AUTO"; n.x = x; n.y = y; n.name = `Header · ${title}`; return n;
}
// a flow section on the page (dark #2C2C2C, as David's canvas)
function section(page, name, x, y, w, h) {
  const s = figma.createSection(); s.name = name; page.appendChild(s); s.x = x; s.y = y; s.resizeWithoutConstraints(w, h); s.fills = solid("2C2C2C"); return s;
}
/**
 * A flow arrow from `from` to `to` (nodes anywhere on the page), drawn into `parent` (a section or the page).
 * opts.from / opts.to: "right" | "left" | "top" | "bottom" (default right → left), or an absolute {x, y}.
 * opts.via: "h" (horizontal first, the default: out, across, in), "v" (vertical first), or "straight".
 * opts.label: the tap or gesture ("Tap Brew"); opts.dashed: a back / automatic step; opts.color: hex.
 * opts.exit: the phone frame that `from` (a button inside it) sits in: the line starts on that phone's edge, level with
 * the button, so it never runs over the phone. opts.midX / opts.midY: where the elbow turns (keep it in a gap).
 * Example: await arrow(sec, brewBtn, brewingPhone, { exit: homePhone, label: "Tap Brew" })
 */
async function arrow(parent, from, to, opts = {}) {
  const side = (n, s) => { if (s && typeof s === "object") return s; const b = abs(n); return s === "left" ? { x: b.x, y: b.y + b.h / 2 } : s === "top" ? { x: b.x + b.w / 2, y: b.y } : s === "bottom" ? { x: b.x + b.w / 2, y: b.y + b.h } : { x: b.x + b.w, y: b.y + b.h / 2 }; };
  // opts.exit: the phone `from` sits in: the arrow leaves that phone's edge at `from`'s height (a button inside it)
  let a0 = side(from, opts.from || "right");
  if (opts.exit) { const e = abs(opts.exit), f = abs(from); a0 = opts.from === "bottom" ? { x: f.x + f.w / 2, y: e.y + e.h } : opts.from === "left" ? { x: e.x, y: f.y + f.h / 2 } : { x: e.x + e.w, y: f.y + f.h / 2 }; }
  const A = toLocal(parent, a0), B = toLocal(parent, side(to, opts.to || "left"));
  const gapA = opts.gap ?? 12; // keep the line off the frames
  const dirA = opts.from === "left" ? -1 : 1, dirB = opts.to === "right" ? 1 : -1;
  let pts;
  if (opts.via === "straight" || Math.abs(A.y - B.y) < 1 || Math.abs(A.x - B.x) < 1) pts = [A, B];
  else if (opts.via === "v") { const my = opts.midY ?? (A.y + B.y) / 2; pts = [A, { x: A.x, y: my }, { x: B.x, y: my }, B]; }
  else { const mx = opts.midX ?? (A.x + B.x) / 2; pts = [A, { x: mx, y: A.y }, { x: mx, y: B.y }, B]; }
  // nudge the ends off the frames
  if (!opts.from || typeof opts.from === "string") { const d = pts[1].x !== pts[0].x ? Math.sign(pts[1].x - pts[0].x) : 0, e = pts[1].y !== pts[0].y ? Math.sign(pts[1].y - pts[0].y) : 0; pts[0] = { x: pts[0].x + d * gapA, y: pts[0].y + e * gapA }; }
  { const L = pts.length - 1, d = pts[L - 1].x !== pts[L].x ? Math.sign(pts[L - 1].x - pts[L].x) : 0, e = pts[L - 1].y !== pts[L].y ? Math.sign(pts[L - 1].y - pts[L].y) : 0; pts[L] = { x: pts[L].x + d * gapA, y: pts[L].y + e * gapA }; }
  const minx = Math.min(...pts.map((p) => p.x)), miny = Math.min(...pts.map((p) => p.y));
  const v = figma.createVector(); parent.appendChild(v);
  await v.setVectorNetworkAsync({
    vertices: pts.map((p, i) => ({ x: p.x - minx, y: p.y - miny, strokeCap: i === pts.length - 1 ? "ARROW_EQUILATERAL" : "ROUND", cornerRadius: i > 0 && i < pts.length - 1 ? 24 : 0 })),
    segments: pts.slice(1).map((_, i) => ({ start: i, end: i + 1 })), regions: [],
  });
  v.x = minx; v.y = miny; v.strokes = [{ type: "SOLID", color: opts.color ? hex(opts.color) : K.BLUE }]; v.strokeWeight = 3; v.strokeJoin = "ROUND"; v.fills = [];
  if (opts.dashed) v.dashPattern = [8, 8];
  v.name = `Arrow · ${opts.label || "next"}`;
  let lab = null;
  if (opts.label) {
    lab = (await node(K.ArrowLabel)).createInstance(); parent.appendChild(lab); props(lab, { Label: opts.label });
    // on the longest segment's middle
    let best = 0, bi = 0; for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); if (L > best) { best = L; bi = i; } }
    const mx = (pts[bi].x + pts[bi - 1].x) / 2, my = (pts[bi].y + pts[bi - 1].y) / 2;
    lab.x = mx - lab.width / 2; lab.y = my - lab.height / 2; lab.name = `Arrow label · ${opts.label}`;
    if (opts.color) lab.fills = solid(opts.color);
  }
  return { vector: v, label: lab };
}
// a prototype link: tapping `hot` (a node inside a screen frame) goes to the screen frame `dest`
async function link(hot, dest, transition = "SMART_ANIMATE") {
  const t = transition === "INSTANT" ? null : { type: transition, easing: { type: "EASE_OUT" }, duration: 0.3 };
  await hot.setReactionsAsync([...(hot.reactions || []), { trigger: { type: "ON_CLICK" }, actions: [{ type: "NODE", destinationId: dest.id, navigation: "NAVIGATE", transition: t, preserveScrollPosition: false }] }]);
}
// ---- end of lib ----
