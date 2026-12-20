// set PAGE_ID first. Binds raw text fills that equal an Ondo ink variable to that variable (outside instances/components).
const page = await figma.getNodeByIdAsync(PAGE_ID);
await figma.setCurrentPageAsync(page);
const V = {};
for (const [k, id] of Object.entries({ onB: "VariableID:2779:2158", dimB: "VariableID:2779:2159", detB: "VariableID:2779:2160", softB: "VariableID:2792:6822", onS: "VariableID:2779:2161", dimS: "VariableID:2779:2162", warn: "VariableID:2779:2163", danger: "VariableID:2779:2164" })) V[k] = await figma.variables.getVariableByIdAsync(id);
const near = (a, b, e = 0.004) => Math.abs(a - b) < e;
const pick = (p) => {
  const { r, g, b } = p.color, o = p.opacity ?? 1;
  const white = near(r, 1) && near(g, 1) && near(b, 1), black = near(r, 0) && near(g, 0) && near(b, 0);
  if (white) return near(o, 1) ? V.onB : near(o, 0.38, 0.006) ? V.dimB : near(o, 0.56, 0.006) ? V.detB : near(o, 0.6, 0.006) ? V.softB : null;
  if (black) return near(o, 1) ? V.onS : near(o, 0.5, 0.006) ? V.dimS : null;
  if (near(o, 1) && near(r, 0.937, 0.006) && near(g, 0.82, 0.006) && near(b, 0.525, 0.006)) return V.warn;
  if (near(o, 1) && near(r, 0.957, 0.006) && near(g, 0.482, 0.006) && near(b, 0.455, 0.006)) return V.danger;
  return null;
};
const inInstOrComp = (n) => { for (let p = n.parent; p && p.type !== "PAGE"; p = p.parent) if (p.type === "INSTANCE" || p.type === "COMPONENT" || p.type === "COMPONENT_SET") return true; return false; };
const texts = page.findAllWithCriteria({ types: ["TEXT"] }).filter((t) => !inInstOrComp(t));
let bound = 0, already = 0; const left = {};
for (const t of texts) {
  const segs = t.getStyledTextSegments(["fills", "fontName"]);
  const todo = [];
  for (const s of segs) {
    if (s.fills.length !== 1 || s.fills[0].type !== "SOLID") continue;
    const p = s.fills[0];
    if (p.boundVariables && p.boundVariables.color) { already++; continue; }
    const v = pick(p);
    if (v) todo.push([s, v]);
    else { const k = `${[p.color.r, p.color.g, p.color.b].map((x) => Math.round(x * 255)).join(",")} @${(+(p.opacity ?? 1)).toFixed(2)}`; left[k] = (left[k] || 0) + 1; }
  }
  if (!todo.length) continue;
  for (const s of segs) await figma.loadFontAsync(s.fontName);
  for (const [s, v] of todo) { t.setRangeFills(s.start, s.end, [figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", v)]); bound++; }
}
return { page: page.name, texts: texts.length, bound, already, leftRaw: Object.entries(left).sort((a, b) => b[1] - a[1]).slice(0, 12) };
