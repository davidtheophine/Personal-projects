// ---- Ondo QA: read-only. Set PAGE_ID above this block. Returns findings per category (capped). ----
const MACHINE_HASH = "13d61ff649a02af2d627e1b12c7e8544e3b42200";
const NOTE_SET = "2780:2162";
const page = await figma.getNodeByIdAsync(PAGE_ID);
await figma.setCurrentPageAsync(page);
const cap = (a, n = 25) => ({ count: a.length, items: a.slice(0, n) });
const box = (n) => { const b = n.absoluteBoundingBox; return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null; };
const inter = (a, b, pad = 0) => a && b && a.x + pad < b.x + b.w && b.x + pad < a.x + a.w && a.y + pad < b.y + b.h && b.y + pad < a.y + a.h;
const inInstance = (n) => { for (let p = n.parent; p && p.type !== "PAGE"; p = p.parent) if (p.type === "INSTANCE") return true; return false; };
const inComponent = (n) => { for (let p = n; p && p.type !== "PAGE"; p = p.parent) if (p.type === "COMPONENT" || p.type === "COMPONENT_SET") return true; return false; };
const path = (n) => { const a = []; for (let p = n; p && p.type !== "PAGE" && a.length < 4; p = p.parent) a.unshift(p.name); return a.join(" / "); };

const sections = page.children.filter((n) => n.type === "SECTION");
const all = page.findAll(() => true);
// phones: frames 402 wide that hold a status bar, or named like "view · state", directly in a section
const phones = all.filter((n) => n.type === "FRAME" && n.parent && n.parent.type === "SECTION" && !inComponent(n) && n.width >= 300 && n.height >= 600);
const phoneSet = new Set(phones.map((p) => p.id));
const phoneOf = (n) => { for (let p = n; p && p.type !== "PAGE"; p = p.parent) if (phoneSet.has(p.id)) return p; return null; };

const f = { badNames: [], images: [], fonts: [], noteSources: [], noteLong: [], noteDefaults: [], overflow: [], hidden: [], empty: [], overlaps: [], arrowsOverPhones: [], labelsOver: [], sectionOverlaps: [], offPage: [] };
const generic = /^(Frame|Rectangle|Group|Vector|Ellipse|Line|Polygon|Star|Text|Union|Subtract|Intersect|Exclude|Instance|Component|Section|Image|Layer|Shape)( \d+)?$/;

for (const n of all) {
  if (n.type === "PAGE") continue;
  const inst = inInstance(n), comp = inComponent(n);
  if (!inst && generic.test(n.name)) f.badNames.push(path(n));
  if ("fills" in n && Array.isArray(n.fills)) for (const p of n.fills) if (p.type === "IMAGE" && p.imageHash !== MACHINE_HASH) f.images.push(path(n));
  if (n.type === "TEXT") {
    const fams = new Set(n.getStyledTextSegments(["fontName"]).map((s) => s.fontName.family));
    for (const fam of fams) if (fam !== "Inter" && fam !== "SF Pro") f.fonts.push(`${path(n)}: ${fam}`);
    // overflow: text sticking out of a clipping ancestor (inside phones only, outside components)
    const ph = phoneOf(n);
    if (ph && n.visible && !comp) {
      const tb = box(n);
      for (let p = n.parent; p && p.id !== ph.parent.id; p = p.parent) {
        if ((p.type === "FRAME" || p.type === "INSTANCE") && p.clipsContent) {
          const pb = box(p);
          const over = tb.x < pb.x - 1 || tb.y < pb.y - 1 || tb.x + tb.w > pb.x + pb.w + 1 || tb.y + tb.h > pb.y + pb.h + 1;
          const fullyOut = !inter(tb, pb);
          if (over && !fullyOut && p.id !== ph.id) f.overflow.push(`${path(n)} "${n.characters.slice(0, 30)}" ⊄ ${p.name}`);
          if (over && !fullyOut && p.id === ph.id) f.overflow.push(`${path(n)} "${n.characters.slice(0, 30)}" ⊄ phone edge`);
          break;
        }
      }
    }
  }
  if (!inst && !comp && n.visible === false && phoneOf(n)) f.hidden.push(path(n));
  if (!inst && !comp && (n.type === "FRAME" || n.type === "GROUP") && n.children.length === 0 && phoneOf(n) && !(n.fills && n.fills.length) && !(n.strokes && n.strokes.length) && !(n.effects && n.effects.length)) f.empty.push(path(n));
}

// notes
const notes = all.filter((n) => n.type === "INSTANCE" && n.mainComponent && n.mainComponent.parent && n.mainComponent.parent.id === NOTE_SET);
for (const n of notes) {
  const P = n.componentProperties, get = (k) => { const key = Object.keys(P).find((d) => d.split("#")[0] === k); return key ? P[key].value : ""; };
  const src = String(get("Source")), title = String(get("Title")), body = String(get("Body"));
  if (/[\/\\]|\.tsx?\b|\.md\b|\.json\b|BRIEF|NOTES|src\b|round\d\//i.test(src)) f.noteSources.push(`${n.name}: ${src}`);
  if (/[\/]\w+\.(tsx?|md|json|css)|BRIEF-\d|NOTES\.md/.test(body)) f.noteSources.push(`${n.name} (body): ${body.slice(0, 80)}`);
  const words = body.split(/\s+/).filter(Boolean).length;
  if (words > 60 || title.split(/\s+/).length > 8) f.noteLong.push(`${n.name}: title ${title.split(/\s+/).length}w, body ${words}w`);
  if (!body.trim() || /^(Title|Body|Source|Note)$/i.test(title) || /^Body$/i.test(body)) f.noteDefaults.push(n.name);
}

// overlaps among a section's direct children (phones, notes, labels, headers, tags), arrows excluded
for (const s of sections) {
  const kids = s.children.filter((k) => k.visible && !/^Arrow( label)? ·/.test(k.name));
  for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
    const a = kids[i], b = kids[j];
    // a tag next to its label is fine if it sits inside the label row: still flag only real covers (> 2 px)
    if (inter(box(a), box(b), 2)) f.overlaps.push(`${s.name}: "${a.name}" × "${b.name}"`);
  }
  // children sticking out of their section
  const sb = box(s);
  for (const k of s.children) { const kb = box(k); if (kb && (kb.x < sb.x - 1 || kb.y < sb.y - 1 || kb.x + kb.w > sb.x + sb.w + 1 || kb.y + kb.h > sb.y + sb.h + 1)) f.offPage.push(`${s.name}: "${k.name}" sticks out of its section`); }
}
for (let i = 0; i < sections.length; i++) for (let j = i + 1; j < sections.length; j++) if (inter(box(sections[i]), box(sections[j]))) f.sectionOverlaps.push(`"${sections[i].name}" × "${sections[j].name}"`);
// page-level non-section children overlapping sections
for (const k of page.children.filter((c) => c.type !== "SECTION")) for (const s of sections) if (inter(box(k), box(s), 2) && !/^Arrow/.test(k.name)) f.sectionOverlaps.push(`page "${k.name}" × section "${s.name}"`);

// arrows: segments crossing a phone or a note (ends may touch the gap); labels covering phones/notes
const blockers = [...phones, ...notes.filter((n) => n.parent && (n.parent.type === "SECTION" || n.parent.type === "PAGE"))];
const segHits = (p, q, b) => { // segment p→q (axis-aligned or not) against box b shrunk by 4
  const B = { x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 }; if (B.w <= 0 || B.h <= 0) return false;
  const steps = Math.max(2, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 6));
  for (let i = 0; i <= steps; i++) { const t = i / steps, x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t; if (x > B.x && x < B.x + B.w && y > B.y && y < B.y + B.h) return true; }
  return false;
};
const arrows = all.filter((n) => n.type === "VECTOR" && /^Arrow ·/.test(n.name));
for (const a of arrows) {
  const vn = a.vectorNetwork, T = a.absoluteTransform;
  const P = vn.vertices.map((v) => ({ x: T[0][2] + v.x * T[0][0] + v.y * T[0][1], y: T[1][2] + v.x * T[1][0] + v.y * T[1][1] }));
  const hit = new Set();
  for (const s of vn.segments) for (const b of blockers) if (segHits(P[s.start], P[s.end], box(b))) hit.add(b.name);
  if (hit.size) f.arrowsOverPhones.push(`${path(a)} crosses ${[...hit].join(", ")}`);
}
const labels = all.filter((n) => n.type === "INSTANCE" && /^Arrow label ·/.test(n.name));
for (const l of labels) { const hit = blockers.filter((b) => inter(box(l), box(b), 1)).map((b) => b.name); if (hit.length) f.labelsOver.push(`${l.name} covers ${hit.join(", ")}`); }

const out = { page: page.name, sections: sections.length, phones: phones.length, notes: notes.length, arrows: arrows.length,
  flows: (page.flowStartingPoints || []).length, reactions: all.filter((n) => n.reactions && n.reactions.length && !inInstance(n)).length };
for (const [k, v] of Object.entries(f)) out[k] = cap(v);
return out;
// ---- end QA ----
