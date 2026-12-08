import { useEffect, useState } from 'react';

import { byId } from '@/data';
import wallIds from '@/data/wall-ids.json';

/**
 * Link to the A@W touch wall (TouchWall). The wall's QR code opens this site with `?room=<code>`;
 * from then on, every innovation the visitor opens (detail page) forms in their own zone on the wall,
 * and stays there while that page is open: leaving it (back, the map, another page) clears the zone.
 * Only materials: categories and filters stay on the phone (they used to steer the wall too, which
 * visitors did not read as "my material").
 *
 * The phones and the wall never talk directly: both use the phone server of the wall project,
 * a Cloudflare Worker (TouchWall `worker/index.js` + `server/hub.js`, one Durable Object per room).
 *   GET api/product?room=&sid=&p=   innovation p (wall photo id)
 *   GET api/ping?room=&sid=         keep the zone; the server drops a phone quiet for 90 s
 *   GET api/select?room=&sid=&g=-1  clear: this phone leaves the wall
 * Every answer is { slot, group, product, walls }: slot 0..5 = the place on the wall (WALL_PLACES), null =
 * all six are busy and this phone is next in line; walls = walls listening to the room (newer Workers only).
 * Newer Workers give a new pick the place held longest when all six are busy; that phone's place expires.
 * Ids come from wall-ids.json (scripts/import-wall-ids.py).
 *
 * Opened without a room (typed URL, shared link), the site works as before and sends nothing.
 */

/** The Worker of the wall project (public address, also in TouchWall's .env). Override with VITE_PHONE_SERVER. */
const API = import.meta.env.VITE_PHONE_SERVER || 'https://aw-materiaalmuur-phones.materiaalmuur-web.workers.dev/';
const ROOM_PATTERN = /^[A-Za-z0-9_-]{8,64}$/; // the Worker's own check: anything else is never sent
const PING_MS = 30_000; // TouchWall config.zones.pingInterval: two missed pings still fit in the 90 s timeout
const WAIT_RETRY_MS = 3_000; // while every zone is busy, ask again this often
const LEAVE_MS = 400; // leaving a detail page clears the zone after this, unless another innovation opens

const photos: Record<string, number | undefined> = wallIds.photos;

/** `walls` = walls listening to this room when the answer left (TouchWall hub.js); missing from older Workers. */
export type WallReply = { slot: number | null; group: number | null; product: number; walls?: number };

/**
 * Where each of the wall's six places sits, as fractions of the wall image (x left → right,
 * y bottom → top). From TouchWall's ZONE_SLOTS (metres) on its 6 × 2.5 m wall; the names are
 * TouchWall's ZONE_PLACES, translated in i18n `wallPlaces`. Visitors never see slot numbers.
 */
export const WALL_PLACES: [number, number][] = [
  [-1.8, 0.3], [1.7, -0.25], [-0.1, 0.35], [2.6, 0.3], [-2.6, -0.35], [0.7, -0.4],
].map(([x, y]) => [(x + 3) / 6, (y + 1.25) / 2.5]);

/** What the visitor picked: the name as the wall shows it (English source) and its innovations. */
export type WallPick = { label: string; ids: string[] };

/**
 * What the visitor's phone knows about the wall, from real answers only:
 * - ready    linked by the QR code, nothing of this phone on the wall (yet, or after All)
 * - sending  a pick is on its way
 * - placed   the server gave this phone place `place` (0..5, WALL_PLACES) on the wall
 * - waiting  all six places are taken, this phone is next in line
 * - offline  the server did not answer
 * `walls`: how many walls listen right now; undefined = the server does not say (older Worker),
 * so the site may say "sent", never "on the wall".
 */
export type WallStatus = {
  phase: 'ready' | 'sending' | 'placed' | 'waiting' | 'offline';
  place?: number;
  walls?: number;
  pick?: WallPick;
};

export type WallLink = {
  /** Form one innovation (Excel id) in this phone's zone. */
  showInnovation: (id: string) => void;
  /** The visitor left the innovation's page: its material leaves the wall. */
  leave: () => void;
};

// sessionStorage, not localStorage: one tab = one visitor, and a reload keeps the zone, but a
// closed tab or a shared test phone starts clean (AGENTS.md "No client persistence").
function remember(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // private mode without storage: the link still works until the next reload
  }
}

function recall(key: string) {
  try {
    return sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

/** The room comes once, in the QR code's URL; in-app navigation drops the query, so keep it for this tab. */
function readRoom() {
  const fromUrl = new URLSearchParams(window.location.search).get('room') ?? '';
  if (ROOM_PATTERN.test(fromUrl)) {
    remember('aw_room', fromUrl);
    return fromUrl;
  }
  const kept = recall('aw_room');
  return ROOM_PATTERN.test(kept) ? kept : '';
}

/** One anonymous id per tab, so the server can tell the phones apart. */
function readSid() {
  let sid = recall('aw_sid');
  if (!sid) {
    sid = crypto.randomUUID().replaceAll('-', '');
    remember('aw_sid', sid);
  }
  return sid;
}

const room = readRoom();
const sid = room ? readSid() : '';

/** True when this tab was opened from the wall's QR code (now or earlier in this tab). */
export const wallConnected = room !== '';

type Route = 'product' | 'ping' | 'select';

async function request(route: Route, params: Record<string, string> = {}) {
  const res = await fetch(`${API}api/${route}?${new URLSearchParams({ room, sid, ...params })}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`wall ${route}: HTTP ${res.status}`);
  return (await res.json()) as WallReply;
}

/**
 * The visitor's link to the wall: plain closures, so no React state changes (and no re-renders)
 * when nothing changed. `start()` begins the keep-alive pings and returns a stop function;
 * the listener hears every status change, with `tap` = true when it answers something the visitor
 * just did (worth a visible confirmation), false for pings and quiet changes.
 */
function createWallLink() {
  let listener: (status: WallStatus, tap: boolean) => void = () => {};
  let status: WallStatus = { phase: 'ready' };
  let last: WallReply = { slot: null, group: null, product: -1 };
  let latest = 0; // number of the newest tap: older answers are ignored
  let waitTimer: ReturnType<typeof setTimeout> | undefined;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;

  function set(next: WallStatus, tap: boolean) {
    const same = next.phase === status.phase && next.place === status.place && next.walls === status.walls;
    status = next;
    if (tap || !same) listener(next, tap);
  }

  // `tap` = the visitor did something: always confirm it. Pings only report changes.
  // `fresh` = this request replaces everything before it (a pick, or leaving the page)
  async function send(route: Route, params: Record<string, string>, tap: boolean, pick = status.pick, fresh = tap) {
    if (!room) return;
    const id = fresh ? ++latest : latest;
    if (tap) set({ ...status, phase: 'sending', pick }, true);
    let reply: WallReply;
    try {
      reply = await request(route, params);
    } catch {
      if (id === latest) set({ phase: 'offline' }, tap);
      return;
    }
    if (id !== latest) return; // a newer tap overtook this answer

    last = reply;
    clearTimeout(waitTimer);
    const walls = typeof reply.walls === 'number' ? reply.walls : undefined;
    if (reply.group === null) set({ phase: 'ready', walls }, tap); // the place expired
    else if (reply.slot === null) {
      waitTimer = setTimeout(ping, WAIT_RETRY_MS);
      set({ phase: 'waiting', walls, pick }, tap);
    } else {
      const arrived = status.phase === 'waiting'; // the place the visitor waited for: tell them
      set({ phase: 'placed', place: reply.slot, walls, pick }, tap || arrived);
    }
  }

  function ping() {
    void send('ping', {}, false);
  }

  return {
    showInnovation(id: string) {
      clearTimeout(leaveTimer); // straight from one innovation to the next: no clear in between
      const p = photos[id];
      const label = byId(id)?.title.en ?? '';
      if (p !== undefined) void send('product', { p: String(p) }, true, { label, ids: [id] });
    },

    leave() {
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => {
        if (last.group === null && status.phase !== 'sending') return; // nothing on the wall
        clearTimeout(waitTimer);
        void send('select', { g: '-1' }, false, undefined, true);
      }, LEAVE_MS);
    },

    start(onStatus: (status: WallStatus, tap: boolean) => void) {
      listener = onStatus;
      if (!room) return () => {};
      ping(); // after a reload in this tab: pick up the zone again
      const keepAlive = setInterval(() => {
        if (!document.hidden && last.group !== null) ping();
      }, PING_MS);
      // a phone back from the lock screen asks right away instead of waiting for the next ping
      const onVisible = () => {
        if (!document.hidden) ping();
      };
      document.addEventListener('visibilitychange', onVisible);
      return () => {
        listener = () => {};
        clearInterval(keepAlive);
        clearTimeout(waitTimer);
        clearTimeout(leaveTimer);
        document.removeEventListener('visibilitychange', onVisible);
      };
    },
  };
}

/** One wall link for the app; `onStatus` should be stable (useCallback). */
export function useWallLink(onStatus: (status: WallStatus, tap: boolean) => void): WallLink {
  const [link] = useState(createWallLink);
  useEffect(() => link.start(onStatus), [link, onStatus]);
  return link;
}
