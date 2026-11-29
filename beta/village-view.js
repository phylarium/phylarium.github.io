'use strict';

// The village's own screen (village.js has the game's side): a picture of the village on its ground, with what is
// built standing in it, the wood and food in store, and a card per building with its levels and next cost. The
// player builds walking round the village in first person (incarnate-build.js), and steps in from here. The
// village shows on the planet as a mark to tap. It is founded from the close-up or in first person: a band of
// people there, tapped, can settle. Loads after tile-zoom.js.

const VILLAGE_ICONS = /** @type {const} */ ({
  huts: 'hut',
  fields: 'farming',
  woodcutter: 'flintAxe',
  firepit: 'campfire',
  spearmaker: 'spear',
  palisade: 'fence',
});
const VILLAGE_NAMES = /** @type {const} */ ({
  huts: 'Huts',
  fields: 'Fields',
  woodcutter: 'Woodcutter',
  firepit: 'Fire Pit',
  spearmaker: 'Spear Maker',
  palisade: 'Palisade',
});
const VILLAGE_ART = VILLAGE.villageArt;

/** A sprite as an image. @param {string} id */
const villageImg = id => `<img class="sprite" src="${Sprites.icon(id)}" alt="">`;
/** Wood and food, with their pictures. @param {{ wood: number, food: number }} c */
const villageCost = c => `${villageImg('wood')}${Math.floor(c.wood)} ${villageImg('farming')}${Math.floor(c.food)}`;
/**
 * A card per building the village knows the card of: its picture, its levels and what the next costs. As buttons
 * (`pick`), those that can be built now are lit (the first-person build bar, incarnate-build.js); on the village's
 * own screen they only show.
 * @param {Village} village @param {boolean} pick
 */
const villageButtons = (village, pick) =>
  VILLAGE.BUILDING_ORDER.filter(b => has(VILLAGE.BUILDINGS[b].card))
    .map(b => {
      const level = VILLAGE.levelOf(village, b),
        top = VILLAGE.BUILDINGS[b].costs.length,
        cost = VILLAGE.nextCost(village, b),
        tag = pick ? 'button' : 'div',
        off = pick && !VILLAGE.canBuild(village, b, owned) ? ' disabled' : '';
      return (
        `<${tag} class="village-build" data-build="${b}" aria-label="${VILLAGE_NAMES[b]}"${off}>` +
        villageImg(VILLAGE_ICONS[b]) +
        `<span class="village-pips">${'●'.repeat(level)}${'○'.repeat(top - level)}</span>` +
        `<span class="village-cost">${cost ? villageCost(cost) : ''}</span></${tag}>`
      );
    })
    .join('');

const VillageView = (() => {
  const box = document.createElement('div'),
    mark = document.createElement('button');
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(box, { className: 'village hidden', role: 'dialog' });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(mark, { className: 'village-mark hidden', type: 'button', ariaLabel: 'The village' });
  // oxlint-disable-next-line fp/no-mutation -- the DOM, built once at load
  box.innerHTML =
    '<div class="village-head"><span class="village-stock"></span>' +
    '<button class="book-close village-close" aria-label="Close the village">✕</button></div>' +
    '<div class="village-pic"></div><div class="village-wild"></div><div class="village-builds"></div>';
  // oxlint-disable-next-line fp/no-mutation -- the DOM, built once at load
  mark.innerHTML = `<img class="sprite" src="${Sprites.icon('village')}" alt="">`;
  document.body.append(box, mark);
  const pic = /** @type {HTMLElement} */ (box.querySelector('.village-pic')),
    q = (/** @type {string} */ s) => /** @type {HTMLElement} */ (box.querySelector(s)),
    sized = (/** @type {number} */ h) => {
      const c = document.createElement('canvas');
      // oxlint-disable-next-line fp/no-mutating-methods -- a new canvas's size, once
      Object.assign(c, { width: VILLAGE_ART.PIC.w, height: h });
      return c;
    };
  /** The picture's layers, back to front (src/adapters/scene-art), and the band of clouds that drifts across. */
  const layers =
      /** @type {Record<import('./src/adapters/scene-art/village-scene.js').VillageLayer, HTMLCanvasElement>} */ (
        Object.fromEntries(VILLAGE_ART.LAYERS.map(id => [id, sized(VILLAGE_ART.PIC.h)]))
      ),
    clouds = sized(VILLAGE_ART.CLOUD_BAND);
  pic.append(...Object.values(layers));

  const isOpen = () => !box.classList.contains('hidden');
  /** Sets a part's HTML only when it changes, so a button is not swapped under a finger. @param {string} sel @param {string} html */
  const put = (sel, html) => {
    // oxlint-disable-next-line fp/no-mutation -- the DOM, redrawn only when it changes
    if (q(sel).innerHTML !== html) q(sel).innerHTML = html;
  };
  /** What the picture was last drawn from, and how it looks (the hour is the planet's when the screen opens). */
  const drawn = {
    key: '',
    look: /** @type {import('./src/adapters/scene-art/village-scene.js').VillageLook | null} */ (null),
  };

  /** Puts a still layer in the colors found so far, like the planet. @param {HTMLCanvasElement} c */
  const hue = c => {
    const g = context2d(c),
      data = g.getImageData(0, 0, c.width, c.height);
    Hues.apply(data.data);
    g.putImageData(data, 0, 0);
  };
  /** The still layers, sized to fill the screen behind the cards, at the planet's hour. @param {Village} village */
  const still = village => {
    const r = pic.getBoundingClientRect(),
      under = r.bottom - q('.village-wild').getBoundingClientRect().top,
      frame = VILLAGE_ART.frameOf({ w: r.width, h: r.height }, under);
    // oxlint-disable-next-line fp/no-mutation, no-param-reassign -- the canvases' height, set to the screen's shape when it opens
    Object.values(layers).map(c => (c.height = frame.h));
    // oxlint-disable-next-line fp/no-mutation -- the band of clouds, as tall as the sky
    clouds.height = frame.clouds;
    const look = VILLAGE_ART.drawBack(layers, clouds, {
      hour: state.spinLocked ? state.clock % 24 : 12,
      seed: village.u * 31 + village.v,
      land: village.land,
      top: frame.top,
    });
    [layers.sky, layers.far, layers.edge, layers.ground, clouds].map(hue);
    return look;
  };
  /** The picture: the still layers when the screen opens or the colors change, what is built when it changes. */
  const paint = (/** @type {Village} */ village, /** @type {boolean} */ afresh) => {
    const look = afresh || !drawn.look ? still(village) : drawn.look;
    VILLAGE_ART.drawBuilt(layers.built, look, village.levels);
    hue(layers.built);
    return look;
  };

  /** The screen as the village is now. */
  const fill = () => {
    const village = theVillage();
    if (!village) return;
    put('.village-stock', `${villageCost(village)} / ${VILLAGE.storeOf(village)}`);
    put('.village-wild', '<button class="village-walk" data-walk="1">Incarnate</button>');
    put('.village-builds', villageButtons(village, false));
    const key = `${JSON.stringify(village.levels)}|${Hues.key()}`,
      afresh = !drawn.key.endsWith(`|${Hues.key()}`);
    if (drawn.key === key) return;
    // oxlint-disable-next-line fp/no-mutating-methods -- the one memo of the picture
    Object.assign(drawn, { key, look: paint(village, afresh) });
  };

  const open = () => {
    if (!theVillage()) return;
    box.classList.toggle('hidden', false);
    // oxlint-disable-next-line fp/no-mutating-methods -- the memo: the screen opens at the planet's hour, drawn afresh
    Object.assign(drawn, { key: '', look: null });
    fill();
  };
  const close = () => box.classList.toggle('hidden', true);

  box.addEventListener('click', e => {
    const t = /** @type {HTMLElement} */ (e.target),
      village = theVillage();
    if (t.closest('.village-close')) return close();
    if (!t.closest('[data-walk]') || !village) return undefined;
    close();
    return Incarnate.openAt(village.u, village.v); // walk in by the fire (incarnate.js)
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen() && !Incarnate.isOpen()) close();
  });

  // The mark on the planet: over the village while its side faces the viewer.
  mark.addEventListener('click', open);
  /** The screen, once a frame while it is open: its parts, and the picture's moving layers. @param {number} now */
  const live = now => {
    const village = theVillage();
    if (!isOpen() || !village) return;
    fill();
    if (drawn.look) VILLAGE_ART.drawLive(layers, clouds, drawn.look, { now, levels: village.levels });
  };
  const follow = (/** @type {number} */ now) => {
    const village = theVillage(),
      at = village && !isOpen() && !Tiles.isOpen() && !inCinema() ? Scene.spotPoint(village) : null;
    mark.classList.toggle('hidden', !at);
    // oxlint-disable-next-line fp/no-mutation -- the DOM: the mark follows the planet, once a frame
    if (at) mark.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
    live(now);
    requestAnimationFrame(follow);
  };
  requestAnimationFrame(follow);

  return { open, close, isOpen };
})();

/** A tap on the planet's ground opens the village if it is there, else a close-up of the spot. @param {number} u @param {number} v */
const openSpot = (u, v) => (villageAt(u, v) ? VillageView.open() : Tiles.open(u, v));
/**
 * People found settle where they stand: found in the close-up, their village opens; found walking in first person
 * (incarnate.js), their fire is lit there and the player stays to build round it.
 * @param {number} u @param {number} v
 */
const settleHere = (u, v) => {
  if (!foundVillage(u, v)) return;
  buzz([10, 20, 10]);
  if (Incarnate.isOpen()) return;
  Tiles.close();
  VillageView.open();
};
/**
 * What a splash of a species found in the close-up adds (tile-life.js): for people who can settle where they
 * stand, the choice to.
 * @param {string} id @param {{ u: number, v: number }} tile
 */
const settleChoice = (id, tile) =>
  PEOPLE_SPECIES.has(id) && canFoundVillage(tile.u, tile.v)
    ? {
        choices: [
          { id: 'settle', name: 'Create settlement' },
          { id: '', name: 'Close' },
        ],
        pick: (/** @type {string} */ c) => c && settleHere(tile.u, tile.v),
      }
    : {};
