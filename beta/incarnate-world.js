'use strict';

// The world the player walks in first person (incarnate.js), read from the game: the squares of the map round
// them as the ground needs them (their heights as in the close-up, their colors as the planet paints them), and
// who lives on each, as the close-up has it (tile-life.js), with what a tap on them does. Loads after tile-life.js.

/** Squares along a side of the patch round the player, odd so they stand on the middle one. */
const INC_N = 11;
const { COVER: INC_COVER } = Terrain;
/** How deep each kind of sea lies, in cells. */
const INC_SEA = new Map([
  [INC_COVER.DEEP, -12],
  [INC_COVER.SHALLOW, -4],
  [INC_COVER.REEF, -3],
  [INC_COVER.BLEACHED, -3],
  [INC_COVER.RED_TIDE, -4],
]);
const INC_INLAND = new Set([INC_COVER.RIVER, INC_COVER.LAKE, INC_COVER.FLOOD]);
/** How many cells in one hold a tree, by cover. */
const INC_TREES = new Map([
  [INC_COVER.FOREST, 0.06],
  [INC_COVER.WETLAND, 0.012],
  [INC_COVER.SAVANNA, 0.006],
  [INC_COVER.GRASS, 0.002],
  [INC_COVER.TUNDRA, 0.0015],
]);
/** How rough the ground is, by cover, off the mountains. */
const INC_ROUGH = new Map([
  [INC_COVER.ROCK, 0.4],
  [INC_COVER.MOUNTAIN, 0.4],
  [INC_COVER.BARE, 0.15],
  [INC_COVER.TUNDRA, 0.15],
]);

/** A square's u round the planet. @param {number} u */
const incU = u => ((u % Terrain.TEX_W) + Terrain.TEX_W) % Terrain.TEX_W;
/** A square's v, the last row before a pole past it. @param {number} v */
const incV = v => Math.max(0, Math.min(Terrain.TEX_H - 1, v));

/** The sea level and how high the land goes above it, now. */
const incSpan = () => {
  const sea = Terrain.sea() ?? 0,
    top = Terrain.elev.reduce((m, e) => Math.max(m, e ?? sea), sea);
  return { sea, span: Math.max(0.01, top - sea) };
};

/** How deep the sea lies on a square, or undefined on land. @param {number} c @param {number} e @param {number} sea */
const incDepth = (c, e, sea) => INC_SEA.get(c) ?? (e < sea && c !== INC_COVER.SEA_ICE ? -4 : undefined);
/** How rough a square's ground is: a mountain's by its height. @param {number} c @param {{ h: number } | null} relief */
const incRough = (c, relief) => (relief ? Math.min(1, 0.3 + relief.h / 12) : (INC_ROUGH.get(c) ?? 0.05));
/** A square's height on land, as in the close-up (tiles.js), in cells. @param {number} e @param {{ sea: number, span: number }} at @param {{ h: number } | null} relief */
const incHeight = (e, at, relief) =>
  2 + Math.round(Math.max(0, (e - at.sea) / at.span) ** 0.8 * 12) + (relief ? relief.h * 2.5 : 0);

/** A square's trees: how many, and their color (a forest's own, else the planet's forests'). @param {number} c @param {number} color */
const incWoods = (c, color) => ({
  trees: INC_TREES.get(c) ?? 0,
  tree: c === INC_COVER.FOREST ? color : Scene.coverColor(INC_COVER.FOREST),
});

/**
 * One square of the map as the ground needs it.
 * @param {number} u @param {number} v @param {{ sea: number, span: number }} at
 * @returns {import('./src/core/incarnate/ground.js').Texel}
 */
const incTexel = (u, v, at) => {
  const i = v * Terrain.TEX_W + u,
    c = Terrain.cover[i] ?? 0,
    depth = incDepth(c, Terrain.elev[i] ?? 0, at.sea),
    relief = depth === undefined ? Scene.reliefAt(i) : null,
    inland = INC_INLAND.has(c),
    ground = incHeight(Terrain.elev[i] ?? 0, at, relief),
    color = Tiles.colors(/** @type {any} */ ({ i, cover: c, relief, water: depth !== undefined || inland })).top;
  return {
    h: depth ?? (c === INC_COVER.SEA_ICE ? 0.5 : ground - (inland ? 1 : 0)),
    color,
    sea: depth !== undefined,
    lake: inland,
    rough: incRough(c, relief),
    ...incWoods(c, color),
    snow: !!relief?.cap && !!Scene.reliefColors().snowy,
  };
};

/** The patch of squares round square (cu, cv), u counted on round the planet. @param {number} cu @param {number} cv */
const incPatch = (cu, cv) => {
  const half = (INC_N - 1) / 2,
    at = incSpan();
  return {
    ox: (cu - half) * INCARNATE.CELL,
    oy: (cv - half) * INCARNATE.CELL,
    n: INC_N,
    seed: state.seed | 0,
    texels: Array.from({ length: INC_N * INC_N }, (_, k) =>
      incTexel(incU(cu - half + (k % INC_N)), incV(cv - half + Math.floor(k / INC_N)), at),
    ),
    sand: Scene.coverColor(INC_COVER.SAND),
  };
};

/**
 * Who lives on the patch round square (cu, cv): one entry per square with someone on it, with what the close-up
 * would show there and how many of them are seen.
 * @param {number} cu @param {number} cv
 */
const incDwellers = (cu, cv) => {
  const half = (INC_N - 1) / 2,
    living = tileDwellers(),
    finds = TILE_FINDS.filter(f => f.on()),
    world = herdWorld(living);
  return Array.from({ length: INC_N * INC_N }, (_, k) => ({ a: k % INC_N, b: Math.floor(k / INC_N) }))
    .flatMap(({ a, b }) => {
      const u = incU(cu - half + a),
        v = incV(cv - half + b),
        i = v * Terrain.TEX_W + u,
        cover = Terrain.cover[i] ?? 0,
        tile = { i, u, v, cover, water: INC_SEA.has(cover) || INC_INLAND.has(cover) },
        species = /** @type {any} */ (tileDweller(tile, living, world));
      return thingsOn(tile, living, finds, world).map(thing => {
        const own = !!species && thing.icon === species.icon,
          flora = !own || !!species.flora;
        return {
          a,
          b,
          icon: thing.icon,
          flora,
          count: own ? (flora ? 6 : (species.group ?? 'solitary') === 'solitary' ? 1 : 2) : 1,
          thing,
        };
      });
    })
    .map((d, key) => ({ ...d, key }));
};

/** A sprite's pixels, packed, made once per sprite. */
const INC_PICTURES = new Map();
/** @param {string} icon @returns {import('./src/adapters/incarnate/billboard.js').Picture} */
const incPicture = icon => {
  const known = INC_PICTURES.get(icon);
  if (known) return known;
  const c = Sprites.canvas(icon),
    pic = {
      w: c.width,
      h: c.height,
      data: new Uint32Array(context2d(c).getImageData(0, 0, c.width, c.height).data.buffer),
    };
  // oxlint-disable-next-line fp/no-mutating-methods -- the one cache of the sprites' pixels
  INC_PICTURES.set(icon, pic);
  return pic;
};

/** The trees' pictures, one per kind and color. */
const INC_TREE_PICTURES = new Map();
/** @param {number} kind @param {number} color */
const incTreePicture = (kind, color) => {
  const key = `${kind}|${color}`,
    known = INC_TREE_PICTURES.get(key);
  if (known) return known;
  const pic = INCARNATE.art.treePicture(kind, color);
  // oxlint-disable-next-line fp/no-mutating-methods -- the one cache of the trees' pictures
  INC_TREE_PICTURES.set(key, pic);
  return pic;
};

/**
 * The ground round square (cu, cv), and its trees as boards.
 * @param {number} cu @param {number} cv
 */
const incGround = (cu, cv) => {
  const patch = incPatch(cu, cv),
    ground = INCARNATE.buildGround(patch),
    trees = INCARNATE.treesOf(patch, ground).map(t => ({
      x: t.x,
      y: t.y,
      z: t.z - 0.2,
      size: INCARNATE.art.treeSize(t.kind),
      pic: incTreePicture(t.kind, t.color),
      flip: t.x % 2 > 1,
      fresh: false,
      key: -1,
    }));
  return { patch, ground, trees };
};

/**
 * The plants and animals as boards at a time: each standing on the ground, or (in the water) with its back out.
 * @param {ReturnType<typeof incDwellers>} dwellers @param {import('./src/core/incarnate/ground.js').Ground} ground
 * @param {{ t: number, rx: number, ry: number }} at seconds, and the eye's right hand (an animal faces its way)
 */
const incBoards = (dwellers, ground, at) =>
  INCARNATE.livingAt(dwellers, { ox: ground.ox, oy: ground.oy, seed: state.seed | 0, t: at.t }).map(l => {
    const d = dwellers[l.key],
      pic = incPicture(l.icon),
      size = pic.h * (l.flora ? 0.13 : 0.2),
      surface = INCARNATE.groundHeight(ground, l.x, l.y),
      wet = !!d?.thing.wet;
    return {
      x: l.x,
      y: l.y,
      z: wet ? surface - size * 0.45 : surface,
      size,
      pic,
      flip: l.vx * at.rx + l.vy * at.ry > 0,
      fresh: !!d?.thing.fresh,
      key: l.key,
    };
  });
