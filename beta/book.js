'use strict';

// The books around the scene, each behind its own button: the science book and the lab (runs of pages, swiped),
// the computer and the settings. This file builds them and opens, shows and closes them; what is on their pages
// is in the book-*.js files (cards, colors, sky, atoms, life, climate) and login.js.

/* ================= DOM ================= */

/** @type {(sel: string) => any} The page's elements by selector (any: each is used as the element it is). */
const $ = sel => document.querySelector(sel);
const el = {
  hudLine: $('#hud-line'),
  fx: $('#fx'),
};

const spriteImg = id => `<img class="sprite" src="${Sprites.icon(id)}" alt="">`;

// The section of the book a card shows in.
const sectionOf = u => u.tab;

/* ================= The science book ================= */

let currentCat = 'book'; // the book, or what else is open behind a button (climate, lab, game)
let bookOpen = false;

// The book and the lab are each one run of pages, swiped left and right (data/book.yaml `pages`): a page is one
// sphere (Space, Atmosphere, Geosphere, Ocean, Life, Stories; Chemistry and Physics in the lab) with its research
// sections (what is found on them) and its card collections stacked down it. The other things behind buttons (the
// computer, the settings) are the hidden subjects of book.yaml, as before.
const pagesOf = id =>
  (SCREENS.find(sc => sc.id === id)?.pages || []).map(p => ({ name: p.name, sections: p.sections.map(s => s.id) }));
const PAGES_OF = { book: pagesOf('book'), lab: pagesOf('lab') };
const PAGE_SECTIONS = PAGES_OF.book.flatMap(p => p.sections);
const LAB_SECTIONS = PAGES_OF.lab.flatMap(p => p.sections);
const PAGE_OF_SECTION = Object.fromEntries(
  [...PAGES_OF.book, ...PAGES_OF.lab].flatMap(p => p.sections.map(sec => [sec, p.name])),
);
// A page of the book, by its id (space, ocean, stories ...), opens the book at that page (tests and tools do).
const PAGE_CATS = new Set(SUBJECTS.filter(c => !c.hidden).map(c => c.id));
const visibleSections = cat =>
  PAGES_OF[cat]
    ? PAGES_OF[cat].flatMap(p => p.sections).filter(sec => SECTIONS[sec].unlocked())
    : SUBJECT_BY_ID[cat].sections.filter(sec => SECTIONS[sec].unlocked());

// Card sets of the night sky sit on a dark panel (`night: true` on a collection in collections.yaml, or on a
// section in book.yaml).
const NIGHT_POSTERS = new Set([
  ...DATA.collections.filter(c => c.section && c.night).map(c => c.section),
  ...BOOK_SECTIONS.filter(sec => sec.night).map(sec => sec.id),
]);
// A page: each of its sections (its name is the book's title while it is open) as a part with its own heading.
function pageHtml(page) {
  return `
      <section class="poster-slide" data-page="${page.name}"><div class="poster page-notes"><div class="page-body">
        ${page.sections
          .map(
            sec => `<section class="section part${NIGHT_POSTERS.has(sec) ? ' night' : ''}" data-section="${sec}">
          <h4 class="part-title">${SECTIONS[sec].name}</h4>
          <div id="${sec}"></div>
        </section>`,
          )
          .join('')}
      </div></div></section>`;
}
// One run of pages (the book, the lab), hung on the book itself so it covers the whole screen.
function buildTrack(cat) {
  const div = document.createElement('div');
  div.id = `cat-${cat}`;
  div.className = 'tab';
  div.innerHTML = `<div class="poster-track">${PAGES_OF[cat].map(pageHtml).join('')}</div>
      <p class="blank-page">Empty pages.</p>`;
  // A tap beside a page (or the close button) puts the book away.
  div.addEventListener('click', e => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.classList.contains('poster-slide')) closeBook();
  });
  // The page open is the book's title, and the page the book was left open at is remembered.
  const track = /** @type {HTMLElement} */ (div.querySelector('.poster-track'));
  track.addEventListener('scroll', () => {
    const slides = [...track.querySelectorAll('.poster-slide:not(.hidden)')],
      k = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const slide = /** @type {HTMLElement | undefined} */ (slides[k]);
    if (!slide || !bookOpen || currentCat !== cat) return;
    $('#book-title').replaceChildren(slide.getAttribute('data-page') ?? ''); // the page open names the book
    if (cat === 'book') state.bookPage = slide.dataset.page || null;
  });
  $('#book').appendChild(div);
}
function buildPanels() {
  const world = $('#world');
  buildTrack('book');
  buildTrack('lab');
  for (const c of SUBJECTS) {
    if (!c.hidden || c.id === 'collections' || c.id === 'lab') continue;
    const div = document.createElement('div');
    div.id = `cat-${c.id}`;
    div.className = 'tab';
    const sections = list =>
      list
        .map(
          sec => `
      <section class="section" data-section="${sec}">
        <h3 class="section-title">${SECTIONS[sec].name}</h3>
        ${sec === 'world' ? '' : `<div id="${sec}"></div>`}
      </section>`,
        )
        .join('');
    div.innerHTML = `${c.id === 'climate' ? '<section class="section login" data-section="login"><div id="login"></div></section>' : ''}${sections(c.sections)}
      <p class="blank-page">Empty pages.</p>`;
    if (c.sections.includes('world')) within(div, '[data-section="world"]').appendChild(world);
    $('#panel').appendChild(div);
    // Logged in before Green was developed, the computer still lights up in it: a tap there finds it.
    if (c.id === 'climate')
      div.addEventListener('click', e => state.terminalIn && findColor('green', e.clientX, e.clientY));
  }
  $('#book-btn').insertAdjacentHTML('afterbegin', spriteImg('book'));
  $('#computer-btn').insertAdjacentHTML('afterbegin', spriteImg('computer'));
  $('#lab-btn').insertAdjacentHTML('afterbegin', spriteImg('lab'));
  $('#settings-btn').insertAdjacentHTML('afterbegin', spriteImg('settings'));
}

// The light update skips the world stats and the tree of life, which have their own slower timers.
function renderCategory(force = false, light = false) {
  if (!bookOpen) return;
  const root = $(`#cat-${currentCat}`),
    visible = visibleSections(currentCat);
  root
    .querySelectorAll('.section:not(.login)')
    .forEach(n => n.classList.toggle('hidden', !visible.includes(n.dataset.section)));
  if (currentCat === 'climate') {
    renderLogin();
    terminalStatus();
  }
  // A page shows once one of its parts does.
  root
    .querySelectorAll('.poster-slide')
    .forEach(p => p.classList.toggle('hidden', !p.querySelector('.section:not(.hidden)')));
  root.querySelector('.blank-page').classList.toggle('hidden', visible.length > 0);
  parkAddons(); // a collection that shows inside its card (addons.js) goes home while the page is drawn
  for (const sec of visible) {
    if (sec === 'world' || sec === 'life') {
      if (light) continue;
      if (sec === 'world') renderWorld();
      else renderLife();
    } else if (sec === 'elements') renderChemistry(force);
    else if (COLLECTION_BY_SECTION[sec]) renderCollection(COLLECTION_BY_SECTION[sec], force);
    else if (sec === 'signs') renderSigns(force);
    else if (sec === 'planets') renderPlanets(force);
    else if (CLIMATE_SECTIONS.has(sec)) renderClimate(sec);
    else if (sec === 'perks') renderPerks();
    else renderTab(sec, force);
  }
  placeAddons();
  // A card set lays its cards 2, 3 or 4 across, by how many there are, so they spread evenly over the page.
  if (PAGES_OF[currentCat])
    for (const grid of root.querySelectorAll('.law-grid')) {
      // Set on the section's box, which outlives the grid when the section draws itself again.
      const n = grid.children.length;
      /** @type {HTMLElement} */ (grid.parentElement).style.setProperty('--cols', String(n <= 4 ? 2 : n <= 9 ? 3 : 4));
    }
}

function openCategory(cat) {
  // A page's id (space, ocean, stories ...) opens the book at that page.
  let page = /** @type {string | null} */ (null);
  if (PAGE_CATS.has(cat)) {
    const sec = SUBJECT_BY_ID[cat].sections.find(s => PAGE_SECTIONS.includes(s));
    page = sec ? PAGE_OF_SECTION[sec] : null;
    cat = 'book';
  }
  currentCat = cat;
  document
    .querySelectorAll('#panel > .tab, #book > .tab')
    .forEach(n => n.classList.toggle('active', n.id === `cat-${cat}`));
  const subject = SUBJECT_BY_ID[cat];
  $('#book-title').textContent = subject ? subject.name : 'Book';
  $('#book-title').style.color = subject ? Hues.css(subject.color) : '';
  if (cat !== 'book') $('#panel').scrollTop = 0;
  renderCategory(true);
  if (cat === 'book') showPage('book', page || state.bookPage || null);
  if (cat === 'lab') showPage('lab', null);
  updateDots();
}
// Bring a page of the book or the lab into view, by its name or one of its sections (the first visible page
// when none is given or it is not shown).
function showPage(cat, name, smooth = false) {
  const track = $(`#cat-${cat} .poster-track`),
    slides = [...track.querySelectorAll('.poster-slide:not(.hidden)')],
    page = name && PAGE_OF_SECTION[name] ? PAGE_OF_SECTION[name] : name;
  const k = Math.max(
    0,
    slides.findIndex(s => /** @type {HTMLElement} */ (s).dataset.page === page),
  );
  track.scrollTo({ left: k * track.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
  $('#book-title').replaceChildren(slides[k]?.getAttribute('data-page') ?? '');
}

// The book covers the whole screen, so taps meant for the book never reach the planet.
// The back button or gesture closes it.
// One panel, five things, each with its own button: the science book (the research tabs), the poster book
// (Collections: the story posters and the collection posters), the computer (Climate: the running figures), the
// lab (the molecule puzzles and the periodic table, as posters) and the game's settings.
const BOOK_BUTTONS = ['#book-btn', '#computer-btn', '#lab-btn', '#settings-btn'];
// Which button opens what. The book, the computer and the lab stand alone (the buttons go while they are open, so
// the page has the full width); the settings keep the column beside them, lit, and a tap on the lit one closes.
const CAT_OF_BUTTON = { '#book-btn': 'book', '#computer-btn': 'climate', '#lab-btn': 'lab', '#settings-btn': 'game' };
const ALONE = new Set(['book', 'climate', 'lab']);
function markButtons() {
  for (const b of BOOK_BUTTONS) {
    $(b).classList.toggle('active', bookOpen && currentCat === CAT_OF_BUTTON[b]);
    $(b).classList.toggle('hidden', bookOpen && ALONE.has(currentCat));
  }
}
function toggleBook(cat) {
  if (bookOpen && currentCat === cat) closeBook();
  else openBook(cat);
}
const MODE_OF = { book: 'posters', lab: 'posters', climate: 'computer', game: 'settings' };
const bookMode = cat => (PAGE_CATS.has(cat) ? 'posters' : MODE_OF[cat] || 'book');
function openBook(cat = 'book') {
  if (!bookOpen) history.pushState({ book: true }, '');
  bookOpen = true;
  $('#book').dataset.mode = bookMode(cat);
  $('#book').classList.remove('hidden');
  openCategory(cat);
  markButtons();
}

function hideBook() {
  bookOpen = false;
  $('#book').classList.add('hidden');
  markButtons();
}

function closeBook() {
  if (history.state?.book) history.back();
  else hideBook();
}

// Open the book at the page that holds a section and bring the section into view.
function openTab(section) {
  const cat = PAGE_SECTIONS.includes(section) ? 'book' : LAB_SECTIONS.includes(section) ? 'lab' : null;
  if (cat) {
    openBook(cat);
    showPage(cat, section);
    $(`#cat-${cat} .part[data-section="${section}"]`)?.scrollIntoView({ block: 'start' });
    return;
  }
  openBook(subjectOf(section).id);
  if (visibleSections(currentCat).length > 1)
    $(`[data-section="${section}"]`).scrollIntoView({ block: 'start', inline: 'center' });
}

$('#book-btn').addEventListener('click', () => toggleBook('book'));
$('#computer-btn').addEventListener('click', () => toggleBook('climate'));
$('#lab-btn').addEventListener('click', () => toggleBook('lab'));
$('#settings-btn').addEventListener('click', () => toggleBook('game'));
$('#book-close').addEventListener('click', closeBook);
$('#puzzle-close').addEventListener('click', closePuzzle);
$('#splash-close').addEventListener('click', hideSplash);
$('#research-bars').addEventListener('click', e => {
  const bar = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('.research-bar'));
  const u = bar && RESEARCH_BY_ID[bar.dataset.id || ''];
  if (u) openTab(u.tab);
});
// Back (and Escape) closes the top layer: an open puzzle first, then the book.
window.addEventListener('popstate', () => (puzzleOpen ? hidePuzzle() : hideBook()));
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (puzzleOpen) closePuzzle();
  else if (bookOpen) closeBook();
});
