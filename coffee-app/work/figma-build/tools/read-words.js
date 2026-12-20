// read-only: every intro, section title/text, screen name, note and pill on the current page
const out = [];
const txt = (n) => { const t = n.type === 'TEXT' ? n : n.findOne(x => x.type === 'TEXT'); return t ? t.characters.replace(/\n/g, ' / ') : ''; };
for (const n of figma.currentPage.children) {
  if (n.type === 'TEXT') out.push(`P ${n.id} [${n.name}] ${txt(n)}`);
  if (n.type === 'SECTION') {
    out.push(`S ${n.id} "${n.name}" x${Math.round(n.x)} y${Math.round(n.y)} ${Math.round(n.width)}x${Math.round(n.height)}`);
    for (const c of n.children) {
      const mc = c.type === 'INSTANCE' && c.mainComponent ? (c.mainComponent.parent && c.mainComponent.parent.type === 'COMPONENT_SET' ? c.mainComponent.parent.name : c.mainComponent.name) : '';
      if (c.type === 'TEXT') out.push(`  t ${c.id} [${c.name.slice(0,24)}] ${txt(c)}`);
      else if (mc === 'Note') out.push(`  NOTE ${c.id} ${txt(c)}`);
      else if (mc === 'Arrow label') out.push(`  pill ${c.id} ${txt(c)}`);
      else if (c.type === 'FRAME' || c.type === 'INSTANCE') out.push(`  f ${c.id} ${c.type} "${c.name.slice(0,40)}" x${Math.round(c.x)} y${Math.round(c.y)} ${Math.round(c.width)}x${Math.round(c.height)}`);
    }
  }
}
return out.join('\n');
