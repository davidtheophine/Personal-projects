// The stamps the app prints, mail by mail ({ mailId: design }): David's saved art stamps from the
// Stamp Lab (src/look/savedStamps.json), each on its own sender's envelope wherever it could be (its
// words are always the envelope's sender's); a mail with none of those, one of his picks in its own
// look. Written by scripts/art-for-app.mjs — run it again
// rather than editing this.
//   amara        Krishna and the Gopis · gravure, place
//   theo         At the Heuriger · screenprint, full
//   jules        Stag at Sharkey's · gravure, die-cut
//   hana         Ewer · Lisbon, gravure, place
//   marco        Two Sisters · one ink, full, die-cut
//   nadia        The Red Kerchief · gravure, full
//   mum          Peacock on Pine Tree and Peonies · duotone, clean, die-cut
//   felix        Silver-gilt bowl · screenprint, titled, detail
//   ines         Quilt, Album pattern · Lisbon, one ink, full
//   loop         The Gulf Stream · gravure, full
//   paperline    Interior of the Pantheon, Rome · Dublin, gravure, clean
//   harbourview  Between 3 and 4 in the Morning! · Toronto, gravure, clean
//   tide         La Corniche near Monaco · Hamburg, gravure, oval, detail
//   frame        Wrestlers in a Circus · its own look (unsaved)
//   stride       Quilt · its own look (unsaved)
//   larkspur     Interior of the Pantheon, Rome · Dublin, engraved, clean
//   juniper      The Threatened Swan · gravure, full
//   northline    The Veteran in a New Field · gravure, full, die-cut
//   halden       Habit de la Pologne · gravure, full, die-cut
//   northgrid    At the Seaside · gravure, place
//   parcelpoint  Hunting near Hartenfels Castle · Mississauga, gravure, place
//   studiomono   In the Waves · Montréal, gravure, full
//   kettle       Tritonia Crocata · Vancouver, screenprint, place
//   commonroom   Samson and the Lion · gravure, clean
//   fieldnote    Mount Sainte-Victoire · Halifax, offset, full
//   atelier      Low Tide at Pourville · its own look (unsaved)
//   fernhouse    Tulip Quilt · its own look (unsaved)
//   harbourline  A Windmill on a Polder Waterway · its own look (unsaved)
import './art/appArt.js' // the works they print

export default {
  "amara": {
    "motif": "artwork",
    "art": "met-765654",
    "params": {
      "process": 0,
      "frame": 3,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.06,
      "contrast": 1.05,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "type": "#1D1C1B",
      "a": "#1D1C1B",
      "b": "#7D8794"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "font": "inter",
    "weight": 600,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 1,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "theo": {
    "motif": "artwork",
    "art": "met-649900",
    "params": {
      "process": 2,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1.1,
      "cx": 0.496,
      "cy": 0.557,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.24,
      "contrast": 1.08,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "a": "#1D1C1B",
      "b": "#7D8794",
      "type": "#1D1C1B"
    },
    "format": "tall",
    "margin": "none",
    "print": "offset",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "jules": {
    "motif": "artwork",
    "art": "cma-1922.1133",
    "params": {
      "process": 0,
      "frame": 0,
      "zoom": 1,
      "cx": 0.38,
      "cy": 0.327,
      "whiten": 0.6,
      "cell": 0.9,
      "sat": 1.05,
      "contrast": 1.06,
      "fade": 0,
      "tint": 0,
      "age": 0,
      "cancel": 0
    },
    "palette": {
      "ground": "#FFFFFF",
      "a": "#3D5588",
      "b": "#FFE800",
      "type": "#111214"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "font": "fraunces",
    "weight": 700,
    "outline": "rect",
    "edge": "serpentine",
    "perf": {
      "hole": 0.75,
      "pitch": 2.3,
      "marginSize": 1.8
    },
    "texture": {
      "grain": 0.12,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "hana": {
    "motif": "artwork",
    "art": "met-194432",
    "params": {
      "process": 0,
      "frame": 3,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.06,
      "contrast": 1.05,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "type": "#1D1C1B",
      "a": "#1E3149",
      "b": "#7F8EA0"
    },
    "format": "portrait",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "spacegrotesk",
    "weight": 600,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "place"
  },
  "marco": {
    "motif": "artwork",
    "art": "aic-14655",
    "params": {
      "process": 6,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1,
      "contrast": 1.08,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F6F1E7",
      "a": "#5E1C2A",
      "b": "#A58A93",
      "type": "#5E1C2A"
    },
    "format": "portrait",
    "margin": "white",
    "print": "offset",
    "font": "librecaslontext",
    "weight": 600,
    "outline": "rect",
    "edge": "serpentine",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0.34,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "nadia": {
    "motif": "artwork",
    "art": "cma-1958.39",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.6,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.45,
      "contrast": 1.04,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F0EADB",
      "type": "#1D1C1B",
      "a": "#4F1D27",
      "b": "#A58A93"
    },
    "format": "portrait",
    "margin": "white",
    "print": "offset",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0.09,
      "breakup": 0.47,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "mum": {
    "motif": "artwork",
    "art": "met-54155",
    "params": {
      "process": 4,
      "frame": 4,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "sat": 1,
      "contrast": 1.22,
      "fade": 0,
      "tint": 0,
      "age": 0,
      "cancel": 0
    },
    "palette": {
      "ground": "#FFFFFF",
      "a": "#1D1C1B",
      "b": "#3D5588",
      "type": "#1D1C1B"
    },
    "format": "portrait",
    "margin": "none",
    "print": "offset",
    "font": "spacegrotesk",
    "weight": 600,
    "outline": "rect",
    "edge": "serpentine",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0.32,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "felix": {
    "motif": "artwork",
    "art": "met-243823",
    "params": {
      "process": 2,
      "frame": 3,
      "zoom": 2.2,
      "cx": 0.599,
      "cy": 0.227,
      "whiten": 0.85,
      "cell": 0.9,
      "sat": 1.11,
      "contrast": 1.08,
      "fade": 0.14,
      "tint": 0,
      "age": 0,
      "cancel": 1,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FFFFFF",
      "a": "#765BA7",
      "b": "#82D8D5",
      "type": "#F4EEDF"
    },
    "format": "square",
    "margin": "white",
    "print": "offset",
    "font": "spacegrotesk",
    "weight": 600,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.75,
      "pitch": 2.3,
      "marginSize": 1.8
    },
    "texture": {
      "grain": 0.3,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "ines": {
    "motif": "artwork",
    "art": "met-13877",
    "params": {
      "process": 6,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1,
      "contrast": 1.08,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F6F1E7",
      "a": "#7A1E2C",
      "b": "#A58A93",
      "type": "#7A1E2C"
    },
    "format": "square",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "fraunces",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "place"
  },
  "loop": {
    "motif": "artwork",
    "art": "met-11122",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.6,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.05,
      "contrast": 1.04,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F6F1E7",
      "type": "#1D1C1B",
      "a": "#0C3830",
      "b": "#79928C"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "paperline": {
    "motif": "artwork",
    "art": "cma-1974.39",
    "params": {
      "process": 0,
      "frame": 4,
      "whiten": 0.25,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.5,
      "shift": 0.18,
      "angle": 0.05,
      "under": 0.35,
      "sat": 1.18,
      "contrast": 1.1,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F6F1E7",
      "a": "#3A2440",
      "b": "#7D8794",
      "type": "#3A2440"
    },
    "format": "portrait",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "librecaslontext",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "sender"
  },
  "harbourview": {
    "motif": "artwork",
    "art": "met-649898",
    "params": {
      "process": 0,
      "frame": 4,
      "whiten": 0.85,
      "zoom": 1.15,
      "cx": 0.469,
      "cy": 0.496,
      "cell": 0.5,
      "shift": 0.18,
      "under": 0.35,
      "sat": 0.99,
      "contrast": 1.1,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0,
      "angle": -0.25
    },
    "palette": {
      "ground": "#FBFAF6",
      "a": "#1D1C1B",
      "b": "#3D5588",
      "type": "#1D1C1B"
    },
    "format": "tall",
    "margin": "white",
    "print": "offset",
    "font": "fraunces",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "backing": "soft",
    "text": "sender"
  },
  "tide": {
    "motif": "artwork",
    "art": "rijks-sk-a-1892",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1.6,
      "cx": 0.579,
      "cy": 0.666,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.05,
      "contrast": 1.04,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "type": "#1D1C1B",
      "a": "#1B3249",
      "b": "#7F8E9E"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "inter",
    "weight": 700,
    "outline": "oval",
    "edge": "perf",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "country"
  },
  "frame": {
    "motif": "artwork",
    "art": "cma-1966.49",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.25,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5
    },
    "palette": {
      "ground": "#FBFAF6",
      "a": "#22304B",
      "b": "#818DA2",
      "type": "#1D1C1B"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "text": "sender"
  },
  "stride": {
    "motif": "artwork",
    "art": "met-13899",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5
    },
    "palette": {
      "ground": "#FBFAF6",
      "a": "#501C27",
      "b": "#A58A93",
      "type": "#1D1C1B"
    },
    "format": "square",
    "margin": "white",
    "print": "offset",
    "text": "sender"
  },
  "larkspur": {
    "motif": "artwork",
    "art": "cma-1974.39",
    "params": {
      "process": 5,
      "frame": 4,
      "whiten": 0.25,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.5,
      "shift": 0.18,
      "angle": 0.05,
      "under": 0.35,
      "sat": 1,
      "contrast": 1.1,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F6F1E7",
      "a": "#3A2440",
      "b": "#7D8794",
      "type": "#3A2440"
    },
    "format": "portrait",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "librecaslontext",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "sender"
  },
  "juniper": {
    "motif": "artwork",
    "art": "rijks-sk-a-4",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.6,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.05,
      "contrast": 1.04,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 1,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F0EADB",
      "type": "#1D1C1B",
      "a": "#073835",
      "b": "#78928F"
    },
    "format": "landscape",
    "margin": "none",
    "print": "offset",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 1.5,
      "pitch": 4.2,
      "marginSize": 3.5
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "northline": {
    "motif": "artwork",
    "art": "met-11145",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.6,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 0.69,
      "contrast": 1.04,
      "warm": 0,
      "fade": 0.27,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F6F1E7",
      "type": "#1D1C1B",
      "a": "#05383A",
      "b": "#789293"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "serpentine",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.1
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "backing": "soft"
  },
  "halden": {
    "motif": "artwork",
    "art": "met-415966",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.62,
      "zoom": 1,
      "cx": 0.507,
      "cy": 0.374,
      "cell": 0.71,
      "shift": 0.18,
      "under": 0,
      "sat": 1.1,
      "contrast": 0.93,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FFFFFF",
      "type": "#1D1C1B",
      "a": "#1D1C1B",
      "b": "#7D8794"
    },
    "format": "tall",
    "margin": "none",
    "print": "offset",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "serpentine",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0.15,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "rotation": -2
  },
  "northgrid": {
    "motif": "artwork",
    "art": "met-10464",
    "params": {
      "process": 0,
      "frame": 3,
      "zoom": 1.23,
      "cx": 0.375,
      "cy": 0.475,
      "whiten": 0.84,
      "cell": 0.9,
      "sat": 1.54,
      "contrast": 1,
      "fade": 0,
      "tint": 0,
      "age": 0,
      "cancel": 0,
      "warm": 0.02
    },
    "palette": {
      "ground": "#FFFFFF",
      "a": "#16233F",
      "b": "#9FB9D6",
      "type": "#DCE8F5"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "font": "spacegrotesk",
    "weight": 600,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.75,
      "pitch": 2.3,
      "marginSize": 1.8
    },
    "texture": {
      "grain": 0.32,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    }
  },
  "parcelpoint": {
    "motif": "artwork",
    "art": "cma-1958.425",
    "params": {
      "process": 0,
      "frame": 3,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.06,
      "contrast": 1.05,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "type": "#1D1C1B",
      "a": "#04354B",
      "b": "#7491A2"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "spacegrotesk",
    "weight": 600,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0.75,
      "breakup": 0.7,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "none"
  },
  "studiomono": {
    "motif": "artwork",
    "art": "cma-1978.63",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.6,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.42,
      "shift": 0.18,
      "under": 0,
      "sat": 1.12,
      "contrast": 0.94,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "type": "#1D1C1B",
      "a": "#183826",
      "b": "#7D9285"
    },
    "format": "portrait",
    "margin": "none",
    "print": "offset",
    "backing": "soft",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "none"
  },
  "kettle": {
    "motif": "artwork",
    "art": "rijks-rp-t-1948-55",
    "params": {
      "process": 2,
      "frame": 3,
      "whiten": 0.85,
      "zoom": 1.037,
      "cx": 0.482,
      "cy": 0.577,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.06,
      "contrast": 1.05,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0.17,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "type": "#1D1C1B",
      "a": "#521A26",
      "b": "#A58A93"
    },
    "format": "tall",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "inter",
    "weight": 600,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 1,
      "breakup": 0.68,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "place"
  },
  "commonroom": {
    "motif": "artwork",
    "art": "met-393723",
    "params": {
      "process": 0,
      "frame": 4,
      "whiten": 0.85,
      "zoom": 1.04,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.45,
      "shift": 0.18,
      "under": 0,
      "sat": 1.48,
      "contrast": 1.05,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#F6F1E7",
      "type": "#1D1C1B",
      "a": "#1D1C1B",
      "b": "#7D8794"
    },
    "format": "landscape",
    "margin": "none",
    "print": "offset",
    "font": "spacegrotesk",
    "weight": 600,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.9,
      "pitch": 2.6,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0.1,
      "breakup": 0,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "rotation": 1.5
  },
  "fieldnote": {
    "motif": "artwork",
    "art": "cma-1958.21",
    "params": {
      "process": 1,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5,
      "cell": 0.42,
      "shift": 0.18,
      "under": 0,
      "sat": 1.05,
      "contrast": 1.04,
      "warm": 0,
      "fade": 0,
      "tint": 0,
      "line": 0,
      "age": 0,
      "cancel": 0,
      "cancelInk": 0
    },
    "palette": {
      "ground": "#FBFAF6",
      "type": "#1D1C1B",
      "a": "#143446",
      "b": "#7C8F9C"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "backing": "soft",
    "font": "inter",
    "weight": 700,
    "outline": "rect",
    "edge": "perf",
    "perf": {
      "hole": 0.8,
      "pitch": 2.4,
      "marginSize": 2.4
    },
    "texture": {
      "grain": 0.19,
      "breakup": 0.6,
      "breakupScale": 1,
      "screen": 0,
      "screenSize": 1.2
    },
    "text": "none"
  },
  "atelier": {
    "motif": "artwork",
    "art": "cma-1947.196",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.6,
      "zoom": 1.004,
      "cx": 0.502,
      "cy": 0.53
    },
    "palette": {
      "ground": "#FBFAF6",
      "a": "#103545",
      "b": "#7A909B",
      "type": "#1D1C1B"
    },
    "format": "landscape",
    "margin": "white",
    "print": "offset",
    "text": "sender"
  },
  "fernhouse": {
    "motif": "artwork",
    "art": "met-16295",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5
    },
    "palette": {
      "ground": "#FBFAF6",
      "a": "#521A26",
      "b": "#A58A93",
      "type": "#1D1C1B"
    },
    "format": "square",
    "margin": "white",
    "print": "offset",
    "text": "sender"
  },
  "harbourline": {
    "motif": "artwork",
    "art": "rijks-sk-a-1505",
    "params": {
      "process": 0,
      "frame": 1,
      "whiten": 0.85,
      "zoom": 1,
      "cx": 0.5,
      "cy": 0.5
    },
    "palette": {
      "ground": "#FBFAF6",
      "a": "#10382C",
      "b": "#7B9289",
      "type": "#1D1C1B"
    },
    "format": "tall",
    "margin": "white",
    "print": "offset",
    "text": "sender"
  }
}
