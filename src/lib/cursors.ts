// Position cursors, drawn pointing north. "arrow" is the historic CSS triangle.
const SVG = {
  moto: '<svg viewBox="0 0 28 28" width="28" height="28"><rect x="11" y="3" width="6" height="22" rx="3" fill="#6d28d9" stroke="#fff" stroke-width="2"/><rect x="5" y="9" width="18" height="3" rx="1.5" fill="#1f1438" stroke="#fff"/></svg>',
  car: '<svg viewBox="0 0 28 28" width="28" height="28"><rect x="7" y="2" width="14" height="24" rx="5" fill="#6d28d9" stroke="#fff" stroke-width="2"/><rect x="10" y="8" width="8" height="5" rx="1.5" fill="#fff"/></svg>',
  chevron: '<svg viewBox="27 15 120 120" width="44" height="44"><path d="M87 30 L129 118 L87 96 L45 118 Z" fill="#6d28d9" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>',
  disc: '<svg viewBox="27 15 120 120" width="44" height="44"><circle cx="87" cy="75" r="46" fill="#fff"/><circle cx="87" cy="75" r="39" fill="#6d28d9"/><path d="M87 48 L108 96 L87 84 L66 96 Z" fill="#fff"/></svg>',
  beam: '<svg viewBox="7 8 160 160" width="44" height="44"><path d="M87 88 L44 24 Q87 -4 130 24 Z" fill="#6d28d9" fill-opacity="0.35"/><circle cx="87" cy="88" r="30" fill="#fff"/><circle cx="87" cy="88" r="22" fill="#6d28d9"/></svg>',
  sedan: '<svg viewBox="27 15 120 120" width="44" height="44"><rect x="61" y="22" width="52" height="106" rx="21" fill="#6d28d9" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M69 57 Q87 44 105 57 L101 73 H73 Z" fill="#fff"/><rect x="72" y="99" width="30" height="12" rx="4" fill="#fff"/><path d="M61 60 h-10 M113 60 h10" stroke="#6d28d9" stroke-width="8" stroke-linecap="round"/><circle cx="73" cy="33" r="5" fill="#ffd84d"/><circle cx="101" cy="33" r="5" fill="#ffd84d"/></svg>',
  motorbike: '<svg viewBox="27 15 120 120" width="44" height="44"><circle cx="87" cy="75" r="60" fill="#fff"/><rect x="80" y="20" width="14" height="30" rx="7" fill="#222"/><rect x="79" y="100" width="16" height="30" rx="8" fill="#222"/><path d="M60 54 Q87 44 114 54" stroke="#222" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M87 44 Q108 60 100 93 L87 116 L74 93 Q66 60 87 44Z" fill="#6d28d9"/><circle cx="87" cy="76" r="12" fill="#fff" stroke="#222" stroke-width="4"/></svg>',
  walker: '<svg viewBox="27 15 120 120" width="44" height="44"><circle cx="87" cy="75" r="50" fill="#6d28d9" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><circle cx="92" cy="47" r="10" fill="#fff"/><path d="M90 62 L83 84 L95 95 L98 110 M83 84 L74 109 M89 66 L74 74 L71 86 M89 68 L100 79 L111 80" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plane: '<svg viewBox="27 15 120 120" width="44" height="44"><path d="M87 24 L133 118 L87 101 L41 118 Z" fill="#6d28d9" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M87 27 L130 115 L87 99 Z" fill="#431a96"/></svg>',
  double: '<svg viewBox="27 15 120 120" width="44" height="44"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M53 70 L87 36 L121 70 M53 110 L87 76 L121 110" stroke="#fff" stroke-width="28"/><path d="M53 70 L87 36 L121 70 M53 110 L87 76 L121 110" stroke="#6d28d9" stroke-width="17"/></g></svg>',
  compass: '<svg viewBox="27 15 120 120" width="44" height="44"><circle cx="87" cy="75" r="54" fill="#fff" stroke="#6d28d9" stroke-width="6"/><path d="M87 27 L106 75 H68 Z" fill="#e5383b"/><path d="M87 123 L106 75 H68 Z" fill="#9aa0ae"/><circle cx="87" cy="75" r="8" fill="#222"/></svg>',
  helmet: '<svg viewBox="27 15 120 120" width="44" height="44"><path d="M87 17 L104 41 H70 Z" fill="#6d28d9" stroke="#fff" stroke-width="4"/><ellipse cx="87" cy="86" rx="37" ry="43" fill="#6d28d9" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M60 70 Q87 37 114 70 Q87 59 60 70Z" fill="#222"/><path d="M87 76 V124" stroke="#fff" stroke-width="9" stroke-linecap="round"/></svg>',
  comet: '<svg viewBox="22 20 130 130" width="44" height="44"><path d="M75 82 L87 147 L99 82 Z" fill="#6d28d9" fill-opacity="0.45"/><path d="M56 92 L70 134 L79 86 Z M118 92 L104 134 L95 86 Z" fill="#6d28d9" fill-opacity="0.3"/><path d="M87 26 L120 96 L87 79 L54 96 Z" fill="#6d28d9" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>',
  shield: '<svg viewBox="27 15 120 120" width="44" height="44"><path d="M87 18 L134 55 V93 Q123 121 87 136 Q51 121 40 93 V55 Z" fill="#6d28d9" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M59 102 L87 45 L115 102 L100 102 L87 76 L74 102 Z" fill="#fff"/></svg>',
};

export type Cursor = "arrow" | keyof typeof SVG;

export const CURSORS: Cursor[] = ["arrow", ...(Object.keys(SVG) as (keyof typeof SVG)[])];

/** Falls back to the arrow for a value saved by another version. */
export function cursorHtml(c: Cursor): string {
  return (c !== "arrow" && SVG[c]) || '<div class="vigla-user-arrow"></div>';
}

/** A walking figure stays upright; every other cursor follows the heading. */
export function cursorRotates(c: Cursor): boolean {
  return c !== "walker";
}
