'use strict';

// Incarnate: the planet in first person (design docs: Incarnate). From the close-up the player steps down into the
// square they look at and walks the land round it: its hills and coasts, its forests, the sky at the planet's hour,
// and the plants and animals of the close-up's squares, found with a tap as there, and the village, built walking
// round it (incarnate-build.js). A finger on the left of the
// screen walks, one on the right (or the mouse) looks about; on a keyboard WASD or the arrows walk. As the player
// walks on, the land round them is built again. The ground and the drawing are src/core/incarnate and
// src/adapters/incarnate; incarnate-world.js reads the game for them. Loads after incarnate-world.js.

const Incarnate = (() => {
  const ART = INCARNATE.art,
    CELL = INCARNATE.CELL,
    WIDE = 240, // the frame's width in pixels, scaled up to the screen
    FOV = 1.3, // radians across
    FAR = 120, // cells
    STICK = 40, // CSS pixels a finger moves from where it went down to walk at full pace
    TAP = 8; // CSS pixels a finger may move and still tap
  const box = document.createElement('div'),
    canvas = document.createElement('canvas'),
    shut = document.createElement('button'),
    stick = document.createElement('div'),
    enter = document.createElement('button');
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(box, { className: 'incarnate hidden', role: 'dialog', ariaLabel: 'Incarnate' });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(shut, {
    className: 'book-close incarnate-close',
    type: 'button',
    ariaLabel: 'Leave',
    textContent: '✕',
  });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(stick, { className: 'incarnate-stick hidden' });
  // oxlint-disable-next-line fp/no-mutating-methods -- the DOM, built once at load
  Object.assign(enter, { className: 'tiles-incarnate', type: 'button', textContent: 'Incarnate' });
  box.append(canvas, stick, shut);
  IncBuild.mount(box);
  document.body.append(box);
  /** @type {HTMLElement} */ (document.getElementById('tiles')).append(enter);
  const g = context2d(canvas);

  /** @typedef {{ id: number, x: number, y: number, sx: number, sy: number, walks: boolean, moved: number }} Finger */
  /** Everything that changes while the player is in the world: the one place it is kept. */
  const live = {
    open: false,
    me: { x: 0, y: 0, yaw: 0, pitch: 0 },
    centre: { u: 0, v: 0 },
    world: /** @type {ReturnType<typeof incGround> | null} */ (null),
    dwellers: /** @type {ReturnType<typeof incDwellers>} */ ([]),
    spots: /** @type {import('./src/adapters/incarnate/billboard.js').Spot[]} */ ([]),
    keys: /** @type {Record<string, boolean>} */ ({}),
    fingers: /** @type {Record<number, Finger>} */ ({}),
    frame: ART.newFrame(1, 1),
    image: new ImageData(1, 1),
    last: 0,
    seen: 0, // when who lives round the player was last read
  };
  /** @param {Partial<typeof live>} patch */
  // oxlint-disable-next-line fp/no-mutating-methods -- the one place the world's running state changes
  const set = patch => Object.assign(live, patch);

  /** The frame as tall as the screen's shape asks. */
  const fit = () => {
    const h = Math.max(120, Math.min(520, Math.round((WIDE * innerHeight) / Math.max(1, innerWidth)))),
      frame = ART.newFrame(WIDE, h);
    // oxlint-disable-next-line fp/no-mutating-methods -- the canvas's size, set to the screen's shape
    Object.assign(canvas, { width: WIDE, height: h });
    set({ frame, image: new ImageData(new Uint8ClampedArray(/** @type {ArrayBuffer} */ (frame.px.buffer)), WIDE, h) });
  };

  /** Builds the land round square (u, v) and reads who lives on it. @param {number} u @param {number} v */
  const settleOn = (u, v) => set({ centre: { u, v }, world: incGround(u, v), dwellers: incDwellers(u, v), seen: 0 });

  /** What the keys and the walking finger ask. */
  const movesOf = () => {
    const k = live.keys,
      on = (/** @type {string[]} */ ...names) => (names.some(n => k[n]) ? 1 : 0),
      walker = Object.values(live.fingers).find(f => f.walks),
      fx = walker ? Math.max(-1, Math.min(1, (walker.x - walker.sx) / STICK)) : 0,
      fy = walker ? Math.max(-1, Math.min(1, (walker.y - walker.sy) / STICK)) : 0;
    return {
      fwd: on('w', 'arrowup') - on('s', 'arrowdown') - fy,
      side: on('d') - on('a') + fx,
      turn: on('arrowright', 'e') - on('arrowleft', 'q'),
      look: 0,
    };
  };

  /** One step of the world: the player walks, the land follows them, the picture is drawn. @param {number} now */
  const tick = now => {
    if (!live.open || !live.world) return;
    const dt = Math.min(0.1, (now - (live.last || now)) / 1000),
      moved = INCARNATE.village.pushOut(
        INCARNATE.walk(live.me, movesOf(), dt, live.world.ground),
        IncBuild.solids(live.me),
      ),
      me = { ...moved, y: Math.max(1, Math.min(Terrain.TEX_H * CELL - 1, moved.y)) },
      u = Math.floor(me.x / CELL),
      v = Math.floor(me.y / CELL);
    set({ me, last: now });
    if (Math.abs(u - live.centre.u) >= 2 || Math.abs(v - live.centre.v) >= 2) settleOn(u, v);
    if (now - live.seen > 1000) set({ dwellers: incDwellers(live.centre.u, live.centre.v), seen: now });
    if (live.world) IncBuild.update(me, live.world.ground);
    draw(now);
    requestAnimationFrame(tick);
  };

  /** The picture now. @param {number} now */
  const draw = now => {
    const world = live.world;
    if (!world) return;
    const { frame, me } = live,
      look = ART.lookAt(state.spinLocked ? state.clock % 24 : 12),
      horizon = Math.round(frame.h * (0.5 + me.pitch)),
      view = {
        ...me,
        eye: INCARNATE.eyeAt(world.ground, me.x, me.y),
        focal: WIDE / 2 / Math.tan(FOV / 2),
        far: FAR,
        sky: ART.skyRows(frame.h, horizon, look.sky),
        haze: look.haze,
        tint: look.tint,
        stars: look.stars,
      },
      { rx, ry } = INCARNATE.facing(me.yaw),
      ground = IncBuild.groundOf(world.ground, me),
      boards = [
        ...world.trees,
        ...incBoards(live.dwellers, world.ground, { t: now / 1000, rx, ry }),
        ...IncBuild.boards(me, world.ground, { now, rx, ry }),
      ];
    ART.drawWorld(frame, ground, view);
    set({ spots: ART.drawBoards(frame, view, boards, { shade: ART.shader(view), step: Math.floor(now / 400) }) });
    Hues.apply(live.image.data); // in the colors found so far, like the planet
    g.putImageData(live.image, 0, 0);
  };

  /** Steps down into square (u, v), standing at a point of it and facing a way. @param {number} u @param {number} v @param {{ x: number, y: number, yaw: number }} at */
  const enterAt = (u, v, at) => {
    if (live.open) return;
    history.pushState({ incarnate: true }, '');
    fit();
    settleOn(u, v);
    set({ open: true, last: 0, keys: {}, fingers: {}, me: { ...at, pitch: 0 } });
    box.classList.toggle('hidden', false);
    requestAnimationFrame(tick);
  };
  /** Steps down into the square the close-up shows. */
  const open = () => {
    const model = Tiles.model();
    if (model) enterAt(model.u, model.v, { x: (model.u + 0.5) * CELL, y: (model.v + 0.5) * CELL, yaw: 0 });
  };
  /** Steps down by the fire of the village on square (u, v), looking at it. @param {number} u @param {number} v */
  const openAt = (u, v) => enterAt(u, v, { x: (u + 0.5) * CELL, y: (v + 0.5) * CELL + 16, yaw: -Math.PI / 2 });
  const hide = () => {
    IncBuild.reset();
    set({ open: false, world: null, fingers: {}, keys: {} });
    box.classList.toggle('hidden', true);
    stick.classList.toggle('hidden', true);
  };
  const close = () => (history.state?.incarnate ? history.back() : hide());

  /** A tap on the picture finds who stands there, as a tap in the close-up does. @param {number} cx @param {number} cy */
  const tapAt = (cx, cy) => {
    const r = canvas.getBoundingClientRect(),
      spot = ART.boardAt(live.spots, ((cx - r.left) / r.width) * WIDE, ((cy - r.top) / r.height) * live.frame.h),
      d = spot ? live.dwellers[spot.key] : undefined;
    if (!d) return;
    d.thing.tap(cx, cy);
    buzz(6);
    set({ seen: 0 }); // found now: it stops twinkling
  };

  /** The ring a walking finger moves in, where it went down. @param {Finger | undefined} f */
  const showStick = f => {
    stick.classList.toggle('hidden', !f);
    // oxlint-disable-next-line fp/no-mutation -- the DOM: the ring follows the finger
    if (f) stick.style.cssText = `left:${f.sx}px;top:${f.sy}px;--kx:${f.x - f.sx}px;--ky:${f.y - f.sy}px`;
  };
  box.addEventListener('pointerdown', e => {
    if (/** @type {HTMLElement} */ (e.target).closest('button, .incarnate-builds')) return;
    const walks = e.pointerType === 'touch' && e.clientX < innerWidth * 0.45,
      f = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, walks, moved: 0 };
    canvas.setPointerCapture?.(e.pointerId);
    set({ fingers: { ...live.fingers, [e.pointerId]: f } });
    if (walks) showStick(f);
  });
  box.addEventListener('pointermove', e => {
    const f = live.fingers[e.pointerId];
    if (!f) return;
    const dx = e.clientX - f.x,
      dy = e.clientY - f.y,
      next = {
        ...f,
        x: e.clientX,
        y: e.clientY,
        moved: Math.max(f.moved, Math.hypot(e.clientX - f.sx, e.clientY - f.sy)),
      };
    set({ fingers: { ...live.fingers, [e.pointerId]: next } });
    if (f.walks) return showStick(next);
    return set({
      me: {
        ...live.me,
        yaw: live.me.yaw + dx * 0.006,
        pitch: Math.max(-0.45, Math.min(0.45, live.me.pitch - dy / innerHeight)),
      },
    });
  });
  /** @param {PointerEvent} e */
  const lift = e => {
    const f = live.fingers[e.pointerId];
    if (!f) return;
    set({ fingers: Object.fromEntries(Object.entries(live.fingers).filter(([id]) => Number(id) !== e.pointerId)) });
    if (f.walks) showStick(undefined);
    else if (f.moved < TAP && e.type === 'pointerup') tapAt(e.clientX, e.clientY);
  };
  box.addEventListener('pointerup', lift);
  box.addEventListener('pointercancel', lift);
  shut.addEventListener('click', close);
  enter.addEventListener('click', e => {
    e.stopPropagation(); // not a tap on the close-up, which would close it
    open();
  });
  // While in the world its keys are its own: the close-up and the screens under it do not see them.
  addEventListener(
    'keydown',
    e => {
      if (!live.open) return;
      e.stopPropagation();
      if (e.key === 'Escape') return close();
      return set({ keys: { ...live.keys, [e.key.toLowerCase()]: true } });
    },
    true,
  );
  addEventListener('keyup', e => live.open && set({ keys: { ...live.keys, [e.key.toLowerCase()]: false } }), true);
  addEventListener('popstate', () => live.open && !history.state?.incarnate && hide());
  addEventListener('resize', () => live.open && fit());

  return { open, openAt, close, isOpen: () => live.open };
})();
