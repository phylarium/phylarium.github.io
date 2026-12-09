'use strict';

// Worlds follow the account: signed in, every device shows the same worlds. The start menu fetches the worlds that
// are newer on the accounts server (tools/accounts/server.mjs) and sends those played here; what to do is worked
// out in src/core/saves/sync.js (CORE.saves.sync). A world is open on one device at a time: the device that opens
// it holds it on the server and says so every minute while it sends the save, and another device is told the
// world is open elsewhere, which it can take over. Played without a connection, a world is sent later; if it was
// played on another device meanwhile, the player picks which one to keep. Loads after account.js.

const SYNC = /** @type {import('./src/app/core.js').Core} */ (CORE).saves.sync;
const SYNC_KEY = `${CHANNEL_SAVE_KEY}-sync`,
  DEVICE_KEY = 'phylarium-device';
const SYNC_BEAT_MS = 60_000; // how often a device says its world is still open, and sends its save

/** @typedef {import('./src/core/saves/sync.js').Mark} SyncMark */
/** What this device knows of an account's worlds on the server: what it last saw of each, the worlds deleted here that the server is yet to be told of, and the world this device holds open. */
/** @typedef {{ marks: Record<string, SyncMark>, gone: string[], held: string }} SyncNotes */

/** Keeps something on this device; whether it worked. @param {string} key @param {string} value */
// oxlint-disable-next-line fp/no-mutating-methods -- the device's storage, written through the game's one door to it
const keepHere = (key, value) => store.set(key, value);

/** This device's name on the server, made up once. */
const deviceId = () => {
  const had = store.get(DEVICE_KEY),
    id = had ?? crypto.randomUUID();
  if (!had) keepHere(DEVICE_KEY, id);
  return id;
};

/** Everything noted, by account. @returns {Record<string, SyncNotes>} */
const syncAll = () => {
  try {
    return JSON.parse(store.get(SYNC_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
};
/** The notes for the account signed in. @returns {SyncNotes} */
const syncNotes = () => {
  const kept = syncAll()[accountNow()?.email ?? ''];
  return { marks: kept?.marks ?? {}, gone: kept?.gone ?? [], held: kept?.held ?? '' };
};
/** Changes the notes for the account signed in. @param {(n: SyncNotes) => Partial<SyncNotes>} change */
const noteSync = change => {
  const email = accountNow()?.email,
    notes = syncNotes();
  if (email) keepHere(SYNC_KEY, JSON.stringify({ ...syncAll(), [email]: { ...notes, ...change(notes) } }));
};
/** Notes what was last seen of a world. @param {string} id @param {SyncMark} mark */
const markSynced = (id, mark) => noteSync(n => ({ marks: { ...n.marks, [id]: mark } }));

const worldPath = (/** @type {string} */ id) => `/worlds/${encodeURIComponent(SYNC.serverId(CHANNEL, id))}`;
const saveKeyOf = (/** @type {string} */ id) => `${CHANNEL_SAVE_KEY}-w-${id}`;
/** A world's entry in this device's list. @param {string} id @returns {any} */
const worldHere = id => readWorlds().find((/** @type {any} */ w) => w.id === id);

/**
 * Sends a world to the server, saying which version it builds on; the answer's status (0 when there was nothing
 * to send) and body.
 * @param {string} id @param {number} base
 */
const sendWorld = async (id, base) => {
  const meta = worldHere(id),
    save = store.get(saveKeyOf(id));
  if (!meta || !save) return { status: 0, body: null };
  const r = await askAccounts('PUT', worldPath(id), {
    name: String(meta.name).slice(0, 100),
    save: SYNC.pack({ meta, save, thumb: store.get(thumbKey(id)) ?? '' }),
    base,
    device: deviceId(),
  });
  if (r.status === 200) markSynced(id, { base: r.body.updated, sent: meta.played });
  return r;
};

/** Fetches a world from the server onto this device; whether it worked. @param {string} id */
const fetchWorld = async id => {
  const r = await askAccounts('GET', worldPath(id)),
    world = r.status === 200 ? SYNC.unpack(r.body?.save) : null;
  if (!world || !keepHere(saveKeyOf(id), world.save)) return false;
  if (world.thumb) keepHere(thumbKey(id), world.thumb);
  writeWorlds([...readWorlds().filter((/** @type {any} */ w) => w.id !== id), { ...world.meta, id }]);
  markSynced(id, { base: r.body.updated, sent: world.meta.played });
  return true;
};

/** Takes a world off this device (it was deleted on another). @param {string} id */
const dropWorld = id => {
  writeWorlds(readWorlds().filter((/** @type {any} */ w) => w.id !== id));
  ['', '-backup', '-thumb'].map(end => store.remove(`${saveKeyOf(id)}${end}`));
  noteSync(n => ({ marks: Object.fromEntries(Object.entries(n.marks).filter(([k]) => k !== id)) }));
};

/** Tells the server a world deleted here is gone. @param {string} id */
const forgetWorld = async id => {
  const r = await askAccounts('DELETE', worldPath(id));
  if (r.status === 204 || r.status === 404) noteSync(n => ({ gone: n.gone.filter(g => g !== id) }));
};

/** Lets go of the world this device held open, once back at the menu. */
const releaseHeld = async () => {
  const held = syncNotes().held;
  if (!held) return;
  await askAccounts('DELETE', `${worldPath(held)}/lock`, { device: deviceId() });
  noteSync(() => ({ held: '' }));
};

/** Does one thing after another for each world of a list. @param {readonly string[]} ids @param {(id: string) => Promise<unknown>} each */
const inTurn = (ids, each) =>
  ids.reduce((before, id) => before.then(() => each(id)), /** @type {Promise<unknown>} */ (Promise.resolve()));

/** The start menu: brings this device and the server to the same worlds, then shows them. */
const syncMenu = async () => {
  if (!MULTI_WORLD || worldId || !accountNow()) return;
  const r = await askAccounts('GET', '/worlds');
  if (r.status !== 200 || !Array.isArray(r.body)) return;
  const notes = syncNotes(),
    plan = SYNC.plan(readWorlds(), SYNC.mine(r.body, CHANNEL), notes.marks, notes.gone);
  await inTurn(plan.forget, forgetWorld);
  plan.drop.map(dropWorld);
  await inTurn(plan.down, fetchWorld);
  await inTurn(plan.up, id => sendWorld(id, syncNotes().marks[id]?.base ?? 0));
  await releaseHeld();
  renderMenu();
};

/* ---------- Inside a world ---------- */

/** The open world's syncing: whether it is on hold (a question is up), and what saving was before the hold. */
const syncOpen = { hold: false, skipped: false };
/** Changes what is noted of the open world's syncing. @param {Partial<typeof syncOpen>} change */
// oxlint-disable-next-line fp/no-mutating-methods -- the one record of the open world's syncing
const setOpen = change => Object.assign(syncOpen, change);
const openMark = () => syncNotes().marks[worldId ?? ''];
const openDirty = () => !!worldHere(worldId ?? '') && SYNC.dirty(worldHere(worldId ?? ''), openMark());

/** Stops saving while a question is up, or lets it go on again. @param {boolean} hold */
const holdSync = hold => {
  if (hold && !syncOpen.hold) setOpen({ skipped: skipSave });
  // oxlint-disable-next-line fp/no-mutation -- the game's own switch for saving (game.js)
  skipSave = hold ? true : syncOpen.skipped;
  setOpen({ hold });
  if (!hold) document.getElementById('sync-ask')?.remove();
};

/** Asks the player something over the game. @param {string} title @param {string} text @param {readonly [string, () => void][]} choices */
const askSync = (title, text, choices) => {
  holdSync(true);
  document.getElementById('sync-ask')?.remove();
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div id="sync-ask" class="account" role="dialog" aria-labelledby="sync-title" style="position:fixed;z-index:1000">
      <div class="account-box"><div class="account-form"><h2 id="sync-title">${esc(title)}</h2><p>${esc(text)}</p>
      ${choices.map(([label]) => `<button type="button" class="account-go">${esc(label)}</button>`).join('')}
      </div></div></div>`,
  );
  [...document.querySelectorAll('#sync-ask button')].map((b, k) =>
    b.addEventListener('click', () => choices[k]?.[1]()),
  );
};

/** Replaces the open world with the server's and opens it anew. */
const takeNewer = async () => {
  holdSync(true);
  if (await fetchWorld(worldId ?? '')) return location.reload();
  return holdSync(false);
};

/** The world was played here and on another device: the player picks one. @param {number} updated the server's version */
const askClash = updated =>
  askSync('Played on two devices', 'This world was played on another device too. Which one do you keep?', [
    ["This device's", () => sendWorld(worldId ?? '', updated).then(() => holdSync(false))],
    ["The other device's", takeNewer],
  ]);

/** What the server says the newest version is, against what this device has: the server's newer one is taken,
 * unless real play here was never sent, which the player is asked about. @param {number} updated */
const meetServer = updated => {
  if (updated <= (openMark()?.base ?? 0)) return syncOpen.hold ? holdSync(false) : undefined;
  return openDirty() && SYNC.owes(openMark()) ? askClash(updated) : void takeNewer();
};

/** Says this world is open here; `take` takes it from another device. Then deals with what the server answers. */
const holdWorld = async (take = false) => {
  const r = await askAccounts('POST', `${worldPath(worldId ?? '')}/lock`, { device: deviceId(), take });
  if (r.status === 200) noteSync(() => ({ held: worldId ?? '' }));
  if (r.status === 200) meetServer(Number(r.body?.updated) || 0);
  if (r.status === 423)
    askSync('Open on another device', 'This world is open on another device.', [
      ['Play here instead', () => void holdWorld(true)],
      ['Main menu', () => location.assign(location.pathname)],
    ]);
  return r.status;
};

/** Sends the open world if it was played since it was last sent; the answer's status, 200 when there was nothing to send. */
const sendOpen = async () => {
  if (syncOpen.hold || !openDirty()) return 200;
  const r = await sendWorld(worldId ?? '', openMark()?.base ?? 0);
  if (r.status === 409) meetServer(Number(r.body?.updated) || 0);
  if (r.status === 423) holdWorld();
  return r.status;
};

/** Every minute in a world: it is still open here, and its save is sent. A minute played that could not be sent is counted. */
const syncBeat = async () => {
  if (syncOpen.hold || document.hidden || !accountNow()) return;
  if ((await holdWorld()) === 423) return;
  const mark = openMark();
  if (![200, 409, 423].includes(await sendOpen()) && mark)
    markSynced(worldId ?? '', { ...mark, owed: (mark.owed ?? 0) + 1 });
};

if (MULTI_WORLD && worldId && accountNow()) {
  holdWorld();
  setInterval(syncBeat, SYNC_BEAT_MS);
  // Put away (another app, another tab): the save is sent and the world let go. Back again: it is held again.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return void (syncOpen.hold || holdWorld());
    sendOpen().then(() => void (syncOpen.hold || openDirty() || releaseHeld()));
  });
}
// A world deleted here is deleted on the server too, now or the next time the menu can reach it.
$('#menu-worlds').addEventListener(
  'click',
  (/** @type {MouseEvent} */ e) => {
    const t = /** @type {HTMLElement} */ (e.target),
      id = /** @type {HTMLElement | null} */ (t.closest('.world-tile'))?.dataset['id'];
    if (!id || !t.closest('.world-del') || !accountNow()) return;
    const ids = readWorlds()
      .filter((/** @type {any} */ w) => w.id === id || w.home === id)
      .map((/** @type {any} */ w) => String(w.id));
    noteSync(n => ({ gone: [...new Set([...n.gone, ...ids])] }));
    inTurn(ids, forgetWorld);
  },
  true,
);
syncMenu();
