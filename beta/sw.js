// Service worker: files that carry ?v=BUILD never change under their URL, so they come from the cache first;
// the page itself and the files that name the build are network-first, so a new version is found when online.
// Offline, or on a network that hangs, everything comes from the cache.
importScripts('version.js');
const CACHE = `phylarium-${CHANNEL}-${VERSION}-${BUILD}`;
// Old caches of this channel. The other channel shares the origin, so leave its caches alone.
const OWN = [`phylarium-${CHANNEL}-`];
// A request that has not answered in this long is served from the cache, if the cache has it.
const NETWORK_TIMEOUT_MS = 3000;
// A file that carries the build in its URL is the same file for ever: it is served from the cache when there.
const versioned = url => new URL(url).searchParams.has('v');
// Everything the game needs offline, written by tools/sw-assets.mjs from index.html and boot.js
// (`pnpm run sw-assets`; the pre-commit hook, CI and deploy.sh check it): never edit the list by hand.
const V = `?v=${BUILD}`;
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'icon-180.png',
  'style.css',
  'version.js',
  'sprites.js',
  'terrain-noise.js',
  'terrain.js',
  'lib/js-yaml.min.js',
  'boot.js',
  'src/adapters/disaster-effects.js',
  'src/adapters/incarnate/billboard.js',
  'src/adapters/incarnate/houses.js',
  'src/adapters/incarnate/kit.js',
  'src/adapters/incarnate/look.js',
  'src/adapters/incarnate/render.js',
  'src/adapters/scene-art/art.js',
  'src/adapters/scene-art/backdrop.js',
  'src/adapters/scene-art/palette.js',
  'src/adapters/scene-art/pen.js',
  'src/adapters/scene-art/village-built.js',
  'src/adapters/scene-art/village-live.js',
  'src/adapters/scene-art/village-parts.js',
  'src/adapters/scene-art/village-scene.js',
  'src/adapters/tree-view.js',
  'src/app/core-cards.js',
  'src/app/core-disasters.js',
  'src/app/core-incarnate.js',
  'src/app/core-life.js',
  'src/app/core-village.js',
  'src/app/core.js',
  'src/content/book.js',
  'src/content/content.js',
  'src/content/freeze.js',
  'src/content/needs.js',
  'src/content/planets.js',
  'src/content/stories.js',
  'src/core/cards/behaviour.js',
  'src/core/cards/planets.js',
  'src/core/chemistry/build.js',
  'src/core/disasters/odds.js',
  'src/core/disasters/rules.js',
  'src/core/humans/landmarks.js',
  'src/core/humans/people.js',
  'src/core/humans/skyline.js',
  'src/core/humans/village.js',
  'src/core/incarnate/ground.js',
  'src/core/incarnate/life.js',
  'src/core/incarnate/noise.js',
  'src/core/incarnate/village.js',
  'src/core/incarnate/walk.js',
  'src/core/life/contest.js',
  'src/core/life/habitat.js',
  'src/core/life/names.js',
  'src/core/life/region.js',
  'src/core/life/species.js',
  'src/core/life/step.js',
  'src/core/life/tree-layout.js',
  'src/core/life/world.js',
  'src/core/planets/planets.js',
  'src/core/saves/steps.js',
  'src/core/tree/reach.js',
  `src/app/legacy.js${V}`,
  `sky.js${V}`,
  `hurricane.js${V}`,
  `scene.js${V}`,
  `puzzles.js${V}`,
  `title.js${V}`,
  `cards.js${V}`,
  `planets.js${V}`,
  `zone-temps.js${V}`,
  `ocean.js${V}`,
  `game.js${V}`,
  `evolve.js${V}`,
  `humans.js${V}`,
  `village.js${V}`,
  `play.js${V}`,
  `gems.js${V}`,
  `perks.js${V}`,
  `book-list.js${V}`,
  `book.js${V}`,
  `book-dots.js${V}`,
  `book-atoms.js${V}`,
  `book-colors.js${V}`,
  `book-life.js${V}`,
  `book-sky.js${V}`,
  `book-climate.js${V}`,
  `atombuild.js${V}`,
  `card-info.js${V}`,
  `login.js${V}`,
  `addons.js${V}`,
  `menu-nav.js${V}`,
  `disasters.js${V}`,
  `waves.js${V}`,
  `tile-blocks.js${V}`,
  `tile-paint.js${V}`,
  `tiles.js${V}`,
  `tile-city.js${V}`,
  `tile-life.js${V}`,
  `tile-info.js${V}`,
  `tile-sparkle.js${V}`,
  `incarnate-world.js${V}`,
  `incarnate-build.js${V}`,
  `incarnate.js${V}`,
  `tile-zoom.js${V}`,
  `village-view.js${V}`,
  `landmarks.js${V}`,
  `skyline.js${V}`,
  `account.js${V}`,
  `main.js${V}`,
  `update.js${V}`,
  `data/book.yaml${V}`,
  `data/research.yaml${V}`,
  `data/species.yaml${V}`,
  `data/stories.yaml${V}`,
  `data/disasters.yaml${V}`,
  `data/atoms.yaml${V}`,
  `data/sky.yaml${V}`,
  `data/collections.yaml${V}`,
  `data/perks.yaml${V}`,
  `data/buildings.yaml${V}`,
  `data/chapters.yaml${V}`,
  `data/biomes.yaml${V}`,
  `data/features.yaml${V}`,
  `data/planets.yaml${V}`,
];

// When each cache was made, kept in the cache itself, so the newest of the old ones can be told apart.
const STAMP = '__made';

// Each page of the game hears how far an install has come: the Updating splash's bar (update.js).
const tell = msg =>
  self.clients
    .matchAll({ includeUncontrolled: true, type: 'window' })
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Client's postMessage takes no origin
    .then(cs => cs.map(c => c.postMessage(msg)))
    .catch(() => {});

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache (GitHub Pages lets it keep files for 10 minutes), so the new
  // cache never holds files from the deploy before. Each file is fetched and kept on its own, so the pages can be
  // told how many are in; one that fails fails the install, as addAll would.
  // oxlint-disable-next-line fp/no-let -- the count of files cached so far, for the Updating bar
  let done = 0;
  const keep = (c, u) =>
    fetch(new Request(u, { cache: 'reload' }))
      .then(res => {
        if (!res.ok) throw new Error(`${u}: ${res.status}`);
        return c.put(u, res);
      })
      // oxlint-disable-next-line fp/no-mutation -- the count of files cached so far, for the Updating bar
      .then(() => tell({ updating: ++done / ASSETS.length }));
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => Promise.all(ASSETS.map(u => keep(c, u))).then(() => c.put(STAMP, new Response(String(Date.now()))))),
  );
  self.skipWaiting();
});

// The new worker takes over at once (main.js then offers a reload rather than swapping the game under the
// player). A page still running the old build keeps asking for its files under the old ?v=, and finds them
// lazily (poster art, data) only in the old cache: so the newest old cache of this channel is kept, and only
// the ones before it are deleted. A page that stays on an old build for two updates has had the update prompt
// in view since the first.
const made = name =>
  caches
    .open(name)
    .then(c => c.match(STAMP))
    .then(r => (r ? r.text() : '0'))
    .then(Number)
    .catch(() => 0);
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(async keys => {
        const old = keys.filter(k => k !== CACHE && OWN.some(p => k.startsWith(p)));
        const stamps = await Promise.all(old.map(made));
        const newest = old[stamps.indexOf(Math.max(...stamps))];
        return Promise.all(old.filter(k => k !== newest).map(k => caches.delete(k)));
      })
      .then(() => self.clients.claim()),
  ),
);

// A versioned file from any cache of this channel (an old page finds its own build's files); anything else from
// this version's cache only. A page (a world opens as ./?world=<id>) falls back to the start page.
function fromCache(req) {
  if (versioned(req.url)) return caches.match(req);
  const page = req.mode === 'navigate';
  return caches
    .open(CACHE)
    .then(c => c.match(req, { ignoreSearch: page }).then(r => r || (page ? c.match('./') : undefined)));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // Other sites (analytics) go straight to the network: nothing of theirs is cached or delayed.
  if (new URL(req.url).origin !== self.location.origin) return;
  // A versioned file: the cache answers at once; the network only when the cache has no copy (a file the install
  // did not list, or a build this cache never held), and that copy is kept.
  if (versioned(req.url)) {
    e.respondWith(
      fromCache(req).then(
        hit =>
          hit ||
          fetch(req).then(res => {
            if (res.ok) e.waitUntil(caches.open(CACHE).then(c => c.put(req, res.clone())));
            return res;
          }),
      ),
    );
    return;
  }
  // The page and the files that name the build: revalidate with the server instead of trusting the browser
  // cache, so a new version is found and a deploy never mixes new and old files.
  const net = fetch(req, { cache: 'no-cache' });
  // Keep good answers for offline. The clone is taken before the page reads the body.
  e.waitUntil(net.then(res => res.ok && caches.open(CACHE).then(c => c.put(req, res.clone()))).catch(() => {}));
  e.respondWith(
    new Promise(resolve => {
      let done = false;
      const answer = res => {
        if (res && !done) {
          done = true;
          resolve(res);
        }
        return !!res;
      };
      // Slow network: serve the cached copy if there is one, and keep waiting for the network if not.
      const timer = setTimeout(
        () =>
          fromCache(req)
            .then(answer)
            .catch(() => {}),
        NETWORK_TIMEOUT_MS,
      );
      net.then(
        res => {
          clearTimeout(timer);
          answer(res);
        },
        () => {
          clearTimeout(timer);
          fromCache(req).then(
            r => answer(r || Response.error()),
            () => answer(Response.error()),
          );
        },
      );
    }),
  );
});
