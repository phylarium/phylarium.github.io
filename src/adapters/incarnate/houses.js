// What the village is built of in first person, as small pictures that stand up from the ground like the trees
// (billboard.js): a hut of mud under a cone of thatch with its door, the fire in two flickers, the woodcutter's
// pile of logs, a rack of spears, and the pointed stakes of the palisade. Each has its height in cells.

/** @typedef {import('./billboard.js').Picture} Picture */

/** The colors, packed like ImageData (alpha, blue, green, red). */
const INK = Object.freeze({
  t: 0xff5aa1c9, // thatch
  T: 0xff7ac2e3, // thatch in the light
  d: 0xff3a6a8a, // thatch in the shade
  w: 0xff50739a, // mud wall
  m: 0xff38506e, // mud in the shade
  k: 0xff141c2a, // the door
  r: 0xff2a3cff, // flame
  o: 0xff2a9aff,
  y: 0xff66e0ff,
  b: 0xff223a5a, // wood
  g: 0xff807a7a, // stone
  L: 0xff2c4a6b, // bark
  c: 0xff7cb2d9, // a log's cut end
  s: 0xff406a8a, // a spear's shaft
  p: 0xffd0c8c8, // its point
});

const ART = Object.freeze({
  hut: {
    size: 4.2,
    rows: [
      '.......t.......',
      '......tTt......',
      '.....tTttd.....',
      '....tTtttdd....',
      '...tTttttddd...',
      '..tTtttttdddd..',
      '.tTttttttddddd.',
      'tttttttttdddddd',
      '.ddddddddddddd.',
      '..wwwwwkwwwwm..',
      '..wwwwkkkwwwm..',
      '..wwwwkkkwwwm..',
      '..wwwwkkkwwwm..',
      '..mmmmkkkmmmm..',
    ],
  },
  fire: { size: 1.4, rows: ['...r...', '..ror..', '.royor.', '.oyyyo.', '..yyy..', 'gbgbgbg', '.ggggg.'] },
  fire2: { size: 1.4, rows: ['..r....', '..rr.r.', '.rooro.', '.oyyyo.', '..yyo..', 'gbgbgbg', '.ggggg.'] },
  woodcutter: {
    size: 1.8,
    rows: [
      '.....LcL.....',
      '....LcccL....',
      '..LcLLcLLcL..',
      '.LcccLLLcccL.',
      '.LLcLcLcLcLL.',
      'LcccLcccLcccL',
      'LLcLLLcLLLcLL',
    ],
  },
  spearmaker: {
    size: 2.6,
    rows: [
      '.p..p..p.',
      '.p..p..p.',
      '.s..s..s.',
      'bbbbbbbbb',
      '.s..s..s.',
      '.s..s..s.',
      '.s..s..s.',
      'bbbbbbbbb',
      '.s..s..s.',
      'b.......b',
    ],
  },
  stake: { size: 2.4, rows: ['.L.', 'LLL', 'LcL', 'LLL', 'LLL', 'LcL', 'LLL', 'LLL', 'LcL', 'LLL'] },
});
/** @typedef {keyof typeof ART} House */

/** A picture from its rows. @param {readonly string[]} rows @returns {Picture} */
const pictureOf = rows => {
  const w = Math.max(...rows.map(r => r.length));
  return {
    w,
    h: rows.length,
    data: Uint32Array.from({ length: w * rows.length }, (_, k) => {
      const ch = rows[Math.floor(k / w)]?.[k % w] ?? '.';
      return /** @type {Record<string, number>} */ (INK)[ch] ?? 0;
    }),
  };
};

/** Every picture, made once. */
const PICTURES = Object.freeze(
  /** @type {Record<House, Picture>} */ (
    Object.fromEntries(Object.entries(ART).map(([k, a]) => [k, pictureOf(a.rows)]))
  ),
);

/** A part of the village's picture and its height in cells. @param {House} h */
export const houseOf = h => ({ pic: PICTURES[h], size: ART[h].size });
