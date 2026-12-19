// FORME's fictional autumn catalog. `tone` drives the procedural garment art and
// the tinted worn layer, so the thing on the body is visibly *this* product.

const tops = [
  ['Boxy Tee, Bone',        48,  '#e8e2d6'],
  ['Boxy Tee, Ink',         48,  '#25231f'],
  ['Heavy Tee, Clay',       54,  '#a8583c'],
  ['Pocket Tee, Sage',      52,  '#7f8570'],
  ['Long Sleeve, Chalk',    68,  '#f0ece4'],
  ['Long Sleeve, Slate',    68,  '#4a4f57'],
  ['Knit Polo, Ochre',      92,  '#b98b45'],
  ['Knit Polo, Moss',       92,  '#5d6650'],
  ['Oxford Shirt, White',   110, '#f7f5f0'],
  ['Oxford Shirt, Indigo',  110, '#33415c'],
  ['Merino Crew, Camel',    145, '#b28b62'],
  ['Merino Crew, Charcoal', 145, '#33312e'],
]

const bottoms = [
  ['Wide Trouser, Ecru',    120, '#ddd4c2'],
  ['Wide Trouser, Ink',     120, '#22201c'],
  ['Pleated Trouser, Stone',135, '#a89f8f'],
  ['Pleated Trouser, Olive',135, '#5f6347'],
  ['Selvedge Denim, Raw',   150, '#3d4a5e'],
  ['Selvedge Denim, Washed',150, '#7d8ea3'],
  ['Chino, Sand',           95,  '#c8b394'],
  ['Chino, Navy',           95,  '#2c3a52'],
  ['Wool Trouser, Grey',    175, '#6e6b66'],
  ['Cargo Pant, Khaki',     130, '#8f8564'],
]

const head = [
  ['Camp Cap, Bone',        45, '#e5dfd2'],
  ['Camp Cap, Black',       45, '#1e1c19'],
  ['Wool Beanie, Rust',     55, '#9c5334'],
  ['Wool Beanie, Charcoal', 55, '#3a3835'],
  ['Bucket Hat, Olive',     70, '#5e6448'],
  ['Bucket Hat, Ecru',      70, '#dcd3c0'],
  ['Felt Hat, Umber',       165,'#6b4f3a'],
]

const feet = [
  ['Court Sneaker, White',  130, '#f2efe9'],
  ['Court Sneaker, Black',  130, '#232120'],
  ['Runner, Bone / Clay',   155, '#d9cdbb'],
  ['Suede Loafer, Tobacco', 210, '#7d5334'],
  ['Suede Loafer, Black',   210, '#262422'],
  ['Derby Boot, Brown',     265, '#5d3f2c'],
  ['Canvas Slip-On, Navy',  85,  '#31405a'],
]

const build = (railId, rows) =>
  rows.map(([name, price, tone], i) => ({
    id: `${railId}-${i}`,
    rail: railId,
    name,
    price,
    tone,
  }))

export const CATALOG = {
  tops: build('tops', tops),
  bottoms: build('bottoms', bottoms),
  head: build('head', head),
  feet: build('feet', feet),
}

export const money = (n) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
