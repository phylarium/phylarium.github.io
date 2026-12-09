// Keeping an account's worlds the same on every device: what to fetch from the accounts server, what to send,
// and what to ask the player about. Pure: this device's worlds, the server's list and what was last seen of each
// come in, a plan goes out. The server keeps every channel's worlds of an account together, so a world's name
// there begins with its channel.

/** A world on this device: `played` is when it was last saved here. @typedef {{ id: string, played: number }} Local */
/** A world on the server: `updated` is when the server last took a save of it. @typedef {{ id: string, updated: number }} Remote */
/** What this device last knew of a world: the server's `updated` then (`base`), the `played` of the save it sent or got (`sent`). */
/** @typedef {{ base: number, sent: number, owed?: number }} Mark */
// `owed` counts the minutes the world was played here while its save could not be sent. A world changed in both
// places is asked about only when that is real play (OWED_ASK minutes or more); less is given up for the server's.
/** What to do, as lists of worlds: fetch (`down`), send (`up`), take off this device (`drop`), take off the server (`forget`), and those changed in both places (`clash`). */
/** @typedef {{ down: string[], up: string[], drop: string[], forget: string[], clash: string[] }} Plan */
/** A world as it is kept on the server: its entry in the list of worlds, its save, and its picture. */
/** @typedef {{ meta: { id: string, name: string, played: number } & Record<string, unknown>, save: string, thumb: string }} Packed */

const OWED_ASK = 2;
/** Whether a world's unsent play is enough to ask the player about. @param {Mark | undefined} mark */
export const owes = mark => (mark?.owed ?? 0) >= OWED_ASK;

/** A world's name on the server. @param {string} channel @param {string} id */
export const serverId = (channel, id) => `${channel}-${id}`;

/**
 * The server's worlds that belong to a channel, under the names they have on the device.
 * @param {readonly Remote[]} list @param {string} channel @returns {Remote[]}
 */
export const mine = (list, channel) =>
  list.filter(w => w.id.startsWith(`${channel}-`)).map(w => ({ ...w, id: w.id.slice(channel.length + 1) }));

/** Whether a world has been saved here since it was last sent or got. @param {Local} w @param {Mark | undefined} mark */
export const dirty = (w, mark) => w.played > (mark?.sent ?? 0);

/** What to do with one world that is here, on the server, or both. @type {(here: Local | undefined, there: Remote | undefined, mark: Mark | undefined) => keyof Plan | null} */
const stepFor = (here, there, mark) => {
  if (!here) return 'down';
  if (!there) return mark && !owes(mark) ? 'drop' : 'up'; // deleted on another device, unless real play here was never sent
  const changed = dirty(here, mark),
    newer = there.updated > (mark?.base ?? 0);
  return changed && newer ? (owes(mark) ? 'clash' : 'down') : changed ? 'up' : newer ? 'down' : null;
};

/**
 * What to do so this device and the server hold the same worlds. `gone` are worlds deleted here that the server
 * has not been told of yet.
 * @param {readonly Local[]} local @param {readonly Remote[]} remote
 * @param {Readonly<Record<string, Mark>>} marks @param {readonly string[]} gone @returns {Plan}
 */
export const plan = (local, remote, marks, gone) => {
  const ids = [...new Set([...local, ...remote].map(w => w.id))].filter(id => !gone.includes(id));
  const steps = ids.map(id => ({
    id,
    step: stepFor(
      local.find(w => w.id === id),
      remote.find(w => w.id === id),
      marks[id],
    ),
  }));
  const of = (/** @type {keyof Plan} */ step) => steps.filter(s => s.step === step).map(s => s.id);
  // A server with no worlds at all, where several were, has more likely lost them than seen each deleted: they are
  // sent again.
  const lost = remote.length === 0 && of('drop').length > 1;
  return {
    down: of('down'),
    up: [...of('up'), ...(lost ? of('drop') : [])],
    drop: lost ? [] : of('drop'),
    clash: of('clash'),
    forget: gone.filter(id => remote.some(w => w.id === id)),
  };
};

/** A world as text for the server. @param {Packed} world */
export const pack = world => JSON.stringify(world);

/**
 * A world read back from the server's text, or null when it is not one.
 * @param {unknown} text @returns {Packed | null}
 */
export const unpack = text => {
  try {
    const w = JSON.parse(typeof text === 'string' ? text : 'null');
    return w && typeof w.save === 'string' && typeof w.meta?.id === 'string' && typeof w.meta.name === 'string'
      ? { meta: { ...w.meta, played: Number(w.meta.played) || 0 }, save: w.save, thumb: String(w.thumb ?? '') }
      : null;
  } catch {
    return null;
  }
};
