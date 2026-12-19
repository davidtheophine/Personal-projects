// The editorial content. Real, tasteful Toronto picks — illustrative and meant
// to be swapped freely; this is a prototype, not a live directory.

export const GUIDE = {
  cover: {
    kicker: 'A Folding City Guide',
    title: 'TORONTO',
    subtitle: 'Five neighbourhoods of appetite',
    edition: 'Edition MMXXVI',
  },

  description: {
    kicker: 'How to read this',
    body: [
      'A single square of paper. Pull it open downward, then unfold to the right — Cafés, then Eats. Turn it over for the rest.',
    ],
    legend: ['Cafés', 'Eats', 'Drinks', 'Lifestyle', 'Design'],
    credit: 'Made with paper & three.js · MMXXVI',
  },

  categories: [
    {
      id: 'cafes', index: '01', label: 'Cafés', title: 'Coffee',
      standfirst: 'Where the city takes its mornings.',
      entries: [
        { name: 'Sam James Coffee Bar', area: 'Harbord Village', note: 'The espresso benchmark; take it standing at the bar.' },
        { name: 'Dineen Coffee Co.', area: 'Financial District', note: 'A grand café inside a restored 1897 building.' },
        { name: 'Quantum Coffee', area: 'King West', note: 'Bright, design-forward roaster with a bakery attached.' },
        { name: 'Boxcar Social', area: 'Harbourfront', note: 'Lakeside patio; serious coffee by day, wine after dark.' },
        { name: 'Pilot Coffee Roasters', area: 'Leslieville', note: "The city's roasting stalwart — visit the Roastery." },
      ],
    },
    {
      id: 'eats', index: '02', label: 'Eats', title: 'The Table',
      standfirst: 'Five rooms worth planning a night around.',
      entries: [
        { name: 'Alo', area: 'Chinatown', note: 'Tasting-menu landmark above Spadina; book well ahead.' },
        { name: 'Canoe', area: 'Financial District', note: 'Refined Canadian, 54 floors up, with the skyline.' },
        { name: 'Grey Gardens', area: 'Kensington Market', note: 'Jen Agg’s wine-bar cooking; oysters and natural wine.' },
        { name: 'Pai', area: 'Entertainment District', note: 'Northern Thai comfort — the khao soi is the move.' },
        { name: "Sunny's Chinese", area: 'Little Italy', note: 'Playful Cantonese-ish plates and a very good time.' },
      ],
    },
    {
      id: 'drinks', index: '03', label: 'Drinks', title: 'After Dark',
      standfirst: 'A nightcap for every kind of evening.',
      entries: [
        { name: 'BarChef', area: 'Queen West', note: 'Theatrical, avant-garde cocktails; take the tasting flight.' },
        { name: 'Civil Liberties', area: 'Bloorcourt', note: 'No menu — tell the bartender a mood and trust them.' },
        { name: 'Bar Raval', area: 'Little Italy', note: 'Gaudí-esque woodwork, pintxos, and gin & tonics.' },
        { name: 'Cocktail Bar', area: 'Dundas West', note: 'A jewel-box room; the classics done exactly right.' },
        { name: 'Track & Field', area: 'Bloorcourt', note: 'Bocce and lawn games in the basement. Yes, really.' },
      ],
    },
    {
      id: 'lifestyle', index: '04', label: 'Lifestyle', title: 'Wander',
      standfirst: 'Shops and rooms to lose an afternoon in.',
      entries: [
        { name: 'Type Books', area: 'Trinity Bellwoods', note: "The city's loveliest independent bookshop." },
        { name: 'Likely General', area: 'Roncesvalles', note: 'Canadian-made goods, ceramics, small-batch everything.' },
        { name: 'Art Gallery of Ontario', area: 'Grange Park', note: 'Gehry-wrapped; home to the Thomson collection.' },
        { name: 'Drake General Store', area: 'Queen West', note: 'Cheeky Canadiana and well-chosen design objects.' },
        { name: 'Kensington Market', area: 'Kensington', note: 'Vintage, cheese, and not one straight line.' },
      ],
    },
    {
      id: 'design', index: '05', label: 'Design', title: 'Objects',
      standfirst: 'For the eye that reads a room.',
      entries: [
        { name: 'MJÖLK', area: 'The Junction', note: 'Scandinavian-Japanese design gallery and shop.' },
        { name: 'Klaus', area: 'King East', note: 'Modern-furniture flagship on the design mile.' },
        { name: 'Coolican & Company', area: 'Ossington', note: 'Curated modern home goods and objects.' },
        { name: 'Umbra Concept Store', area: 'Queen West', note: 'The flagship of the Toronto design house.' },
        { name: 'EQ3', area: 'King East', note: 'Canadian contemporary furniture, made to live with.' },
      ],
    },
  ],
}

const cat = (id) => ({ type: 'category', category: GUIDE.categories.find((c) => c.id === id) })

// Tall panels, left → right. The first front panel is split by the vertical
// crease: cover on top, description below (that's the "square → rectangle" open).
//   front: [cover/description, Cafés, Eats]
//   back (panels P1,P2,P3; after the flip reads P3→P1 = Drinks, Lifestyle, Design)
export const FRONT_FACES = [
  { type: 'coverdesc', cover: GUIDE.cover, description: GUIDE.description },
  cat('cafes'),
  cat('eats'),
]

export const BACK_FACES = [cat('design'), cat('lifestyle'), cat('drinks')]
