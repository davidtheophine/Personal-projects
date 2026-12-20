// read-only QA for one Ondo page. Set PAGE_ID before pasting.
const page = await figma.getNodeByIdAsync(PAGE_ID);
await figma.setCurrentPageAsync(page);
figma.skipInvisibleInstanceChildren = true;
const MACHINE = '13d61ff649a02af2d627e1b12c7e8544e3b42200';
const bad = /David|round \d|picked|\bpx\b|\bkey\b|bloom|Lorem|TODO|A short title/i;
const issues = [];
const secs = page.children.filter(n => n.type === 'SECTION');
for (const n of page.children) if (n.type !== 'SECTION' && !(n.type === 'TEXT' && /^(Title|Intro)$/.test(n.name)) && !/Cover/.test(n.name)) issues.push(`loose top-level: ${n.type} ${n.name}`);
for (let i = 0; i < secs.length; i++) for (let j = i + 1; j < secs.length; j++) { const a = secs[i], b = secs[j]; if (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y) issues.push(`sections overlap: ${a.name} / ${b.name}`); }
let notes = 0;
const annText = [];
for (const n of page.children) if (n.type === 'TEXT') annText.push(n);
for (const s of secs) for (const c of s.children) {
  const mc = c.type === 'INSTANCE' && c.mainComponent ? (c.mainComponent.parent && c.mainComponent.parent.type === 'COMPONENT_SET' ? c.mainComponent.parent.name : c.mainComponent.name) : '';
  if (mc === 'Note') { notes++; annText.push(...c.findAll(x => x.type === 'TEXT')); }
  else if (mc === 'Arrow label') annText.push(...c.findAll(x => x.type === 'TEXT'));
  else if (c.type === 'TEXT') annText.push(c);
  if (c.x + c.width > s.width + 1 || c.y + c.height > s.height + 1 || c.x < -1 || c.y < -1) issues.push(`outside its section: ${s.name} › ${c.name}`);
}
for (const t of annText) if (bad.test(t.characters)) issues.push(`words: "${t.characters.slice(0, 80)}"`);
const imgs = page.findAll(n => 'fills' in n && Array.isArray(n.fills) && n.fills.some(f => f.type === 'IMAGE' && f.visible !== false && f.imageHash !== MACHINE));
for (const n of imgs.slice(0, 5)) issues.push(`other image: ${n.name}`);
const flows = [];
for (const f of page.flowStartingPoints) { const n = await figma.getNodeByIdAsync(f.nodeId); flows.push(`${f.name}${n ? '' : ' (MISSING)'}`); if (!n) issues.push(`flow start missing: ${f.name}`); }
return { page: page.name, sections: secs.length, notes, flows, issues };
