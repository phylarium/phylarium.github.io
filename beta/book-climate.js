'use strict';

// The terminal's climate pages: each known series as a card, its name and number, and a line graph of the last
// hour under it. Touching the graph reads off the value at that moment. Above the cards sit the god's dials, a
// row of four settings for each control card known. Also here: the terminal's status line and the World tab.

const CLIMATE_SECTIONS = new Set(CLIMATE.map(c => c.section));
const inside = (/** @type {ParentNode} */ el, /** @type {string} */ sel) =>
  /** @type {HTMLElement} */ (el.querySelector(sel));
const GRAPH_W = 200,
  GRAPH_H = 48;

/** The samples kept for the graphs: per series id, and the times under `t`. @typedef {Record<string, number[]>} ClimateLog */

/** The graph's line as SVG points: the values across its width, their range (at least `least`) filling it upright. */
const graphPoints = (/** @type {readonly number[]} */ values, least = 0) => {
  if (values.length < 2) return '';
  const top = Math.max(...values),
    bottom = Math.min(...values);
  const span = Math.max(top - bottom, least, 0.1 * Math.max(Math.abs(top), Math.abs(bottom)), 1e-6),
    mid = (top + bottom) / 2;
  const lo = mid - span * 0.6,
    hi = mid + span * 0.6;
  return values
    .map(
      (v, i) =>
        `${((i / (values.length - 1)) * GRAPH_W).toFixed(1)},${(GRAPH_H - ((v - lo) / (hi - lo)) * GRAPH_H).toFixed(1)}`,
    )
    .join(' ');
};

/** How long ago the graphs start, in whole minutes. */
const climateSpan = (/** @type {ClimateLog} */ log) => {
  const t = log['t'] || [];
  return t.length > 1 ? `${Math.max(1, Math.round(((t.at(-1) ?? 0) - (t[0] ?? 0)) / 60))} min ago` : '';
};

/** One control card's row of dials. */
const climateDialHtml = (/** @type {any} */ u) =>
  `<div class="control-row" data-id="${u.id}"><span>${u.name}</span><div class="dial">${CONTROL_LEVELS.map(
    (l, k) => `<button type="button" data-level="${k}">${l}</button>`,
  ).join('')}</div></div>`;

/** One series' card, its number and graph left empty for the updates to fill. */
const climateCardHtml = (/** @type {any} */ c) => `<div class="climate-card" data-id="${c.id}">
        <div class="climate-head"><span>${c.name}</span><b></b></div>
        <svg class="climate-graph" viewBox="0 0 ${GRAPH_W} ${GRAPH_H}" preserveAspectRatio="none">
          <polyline vector-effect="non-scaling-stroke" points=""/><line class="cursor hidden" y1="0" y2="${GRAPH_H}" vector-effect="non-scaling-stroke"/>
        </svg>
        <div class="climate-axis"><span></span><span class="range"></span><span>now</span></div>
      </div>`;

/** A dial turned: the control's new level goes into the save and the page is drawn again. */
const setClimateControl = (/** @type {string} */ sec, /** @type {string} */ id, /** @type {number} */ level) => {
  // oxlint-disable-next-line fp/no-mutation -- the saved state's control levels, set by the player's dial
  state.controls[id] = level;
  save();
  renderClimate(sec);
};

/** Builds a page's dials and cards anew and hooks up their touches. */
const buildClimate = (
  /** @type {HTMLElement} */ root,
  /** @type {string} */ sec,
  /** @type {readonly any[]} */ shown,
  /** @type {readonly any[]} */ dials,
) => {
  root.replaceChildren();
  root.insertAdjacentHTML(
    'afterbegin',
    (sec === 'weather' ? '<p class="climate-now"></p>' : '') +
      dials.map(climateDialHtml).join('') +
      shown.map(climateCardHtml).join(''),
  );
  [...root.querySelectorAll('.climate-card')].map(card => climateTouch(/** @type {HTMLElement} */ (card)));
  [...root.querySelectorAll('.control-row')].map(row =>
    row.addEventListener('click', e => {
      const b = /** @type {HTMLElement} */ (e.target).closest('button');
      if (b) setClimateControl(sec, row.getAttribute('data-id') || '', Number(b.getAttribute('data-level')));
    }),
  );
};

/** A card's number, graph and range brought up to date, unless the player is reading off an older value. */
const updateClimateCard = (/** @type {HTMLElement} */ root, /** @type {any} */ c, /** @type {ClimateLog} */ log) => {
  const card = inside(root, `.climate-card[data-id="${c.id}"]`);
  if (card.hasAttribute('data-reading')) return;
  inside(card, 'b').replaceChildren(c.show(c.now()));
  const values = log[c.id] || [];
  const pts = graphPoints(values, c.span);
  const line = inside(card, 'polyline');
  if (line.getAttribute('points') !== pts) line.setAttribute('points', pts);
  inside(card, '.climate-axis span').replaceChildren(climateSpan(log));
  inside(card, '.range').replaceChildren(
    values.length > 1 ? `${c.show(Math.min(...values))} – ${c.show(Math.max(...values))}` : '',
  );
};

/** Draws a climate page: rebuilt when which series and dials it shows changes, otherwise only updated. */
function renderClimate(/** @type {string} */ sec) {
  const root = $(`#${sec}`);
  if (!root) return;
  const shown = CLIMATE.filter(c => c.section === sec && c.known()),
    dials = CONTROLS.filter((/** @type {any} */ u) => u.control === sec && controlKnown(u.id));
  const key = [...shown, ...dials].map((/** @type {any} */ c) => c.id).join();
  if (root.getAttribute('data-key') !== key) {
    root.setAttribute('data-key', key);
    buildClimate(root, sec, shown, dials);
  }
  dials.map((/** @type {any} */ u) =>
    [...root.querySelectorAll(`.control-row[data-id="${u.id}"] button`)].map(b =>
      b.classList.toggle('on', Number(b.getAttribute('data-level')) === controlLevel(u.id)),
    ),
  );
  const log = state.climateLog || {};
  if (sec === 'weather')
    inside(root, '.climate-now').replaceChildren(
      WEATHER_NOW.filter(w => w.now())
        .map(w => w.name)
        .join(' · '),
    );
  shown.map(c => updateClimateCard(root, c, log));
}

// The terminal's status line, in its header: the date once there are days, the time played before that.
function terminalStatus() {
  $('#book-time').replaceChildren(state.spinLocked ? dateText(true) : fmtTime(state.time));
}

// Touch or hover a graph: a line marks the moment and the number shows the value then.
const climateTouch = (/** @type {HTMLElement} */ card) => {
  const svg = inside(card, 'svg'),
    cursor = inside(card, '.cursor');
  const read = (/** @type {PointerEvent} */ e) => {
    const id = card.getAttribute('data-id') || '',
      c = CLIMATE.find(o => o.id === id),
      log = /** @type {ClimateLog} */ (state.climateLog || {}),
      values = log[id] || [],
      t = log['t'] || [];
    if (!c || values.length < 2) return;
    const box = svg.getBoundingClientRect(),
      f = clamp01((e.clientX - box.left) / box.width),
      i = Math.round(f * (values.length - 1));
    card.setAttribute('data-reading', '1');
    const x = (i / (values.length - 1)) * GRAPH_W;
    cursor.setAttribute('x1', String(x));
    cursor.setAttribute('x2', String(x));
    cursor.classList.toggle('hidden', false);
    const ago = (t.at(-1) || 0) - (t[i] || 0);
    inside(card, 'b').replaceChildren(`${c.show(values[i])}${ago >= 1 ? ` · ${fmtTime(ago)} ago` : ''}`);
  };
  const done = () => {
    card.removeAttribute('data-reading');
    cursor.classList.toggle('hidden', true);
  };
  svg.addEventListener('pointerdown', e => {
    svg.setPointerCapture(e.pointerId);
    read(e);
  });
  svg.addEventListener('pointermove', e => (e.pointerType === 'mouse' || card.hasAttribute('data-reading')) && read(e));
  ['pointerup', 'pointercancel', 'pointerleave'].map(ev => svg.addEventListener(ev, done));
};

/* ================= World tab ================= */

function renderWorld() {
  $('#stats').replaceChildren();
}
