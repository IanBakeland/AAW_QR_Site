import { useEffect, useState } from 'react';

import { byId } from '@/data';
import wallIds from '@/data/wall-ids.json';

import { here, recall, remember, room } from './qr-link';

/**
 * Link to the A@W touch wall (TouchWall). The wall's QR code opens this site with `?room=<code>`;
 * the LED portal's code with its own room and `&at=portal` (qr-link.ts): the portal then plays the wall's
 * part everywhere below, and only the portal shows this visitor's picks;
 * from then on, every innovation the visitor opens (detail page) forms in their own zone on the wall,
 * and stays there while that page is open: leaving it (back, the map, another page) clears the zone.
 * Only materials: categories and filters stay on the phone (they used to steer the wall too, which
 * visitors did not read as "my material").
 *
 * The phones and the wall never talk directly: both use the phone server of the wall project,
 * a Cloudflare Worker (TouchWall `worker/index.js` + `server/hub.js`, one Durable Object per room).
 *   GET api/product?room=&sid=&p=   innovation p (wall photo id)
 *   GET api/tilt?room=&sid=&x=&y=   how the phone is tilted while the innovation is open (-100..100 each):
 *                                   the material on the wall turns a little with it (newer Workers only)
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
const PING_MS = 30_000; // TouchWall config.zones.pingInterval: two missed pings still fit in the 90 s timeout
const WAIT_RETRY_MS = 3_000; // while every zone is busy, ask again this often
const LEAVE_MS = 400; // leaving a detail page clears the zone after this, unless another innovation opens
const TILT_RANGE = 30; // degrees the phone turns away from how it was held for the wall's full tilt
const TILT_STEP = 8; // send a tilt only when it changed this much (of -100..100): a still hand sends nothing
const TILT_MS = 250; // and at most 4 a second: each one is a request to the Worker

const photos: Record<string, number | undefined> = wallIds.photos;

/** `walls` = walls listening to this room when the answer left (TouchWall hub.js); missing from older Workers. */
export type WallReply = { slot: number | null; group: number | null; product: number; walls?: number };

/**
 * Where each of the wall's six places sits, as fractions of the wall image (x left → right,
 * y bottom → top). From TouchWall's ZONE_SLOTS (metres) on its 6 × 2.5 m wall, or at the LED portal
 * (qr-link.ts `here`) from its config `portal.slots`: three per LED wall. The names are TouchWall's
 * ZONE_PLACES, translated in i18n `wallPlaces` (PORTAL_COPY at the portal). Visitors never see slot numbers.
 */
export const WALL_PLACES: [number, number][] = (here === 'portal'
  ? [[-1.5, 0.4], [1.5, 0.4], [-0.55, -0.4], [2.45, -0.4], [-2.45, -0.4], [0.55, -0.4]]
  : [[-1.8, 0.3], [1.7, -0.25], [-0.1, 0.35], [2.6, 0.3], [-2.6, -0.35], [0.7, -0.4]]
).map(([x, y]) => [(x + 3) / 6, (y + 1.25) / 2.5]);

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

/** One anonymous id per tab, so the server can tell the phones apart. */
function readSid() {
  let sid = recall('aw_sid');
  if (!sid) {
    sid = crypto.randomUUID().replaceAll('-', '');
    remember('aw_sid', sid);
  }
  return sid;
}

const sid = room ? readSid() : '';

/** True when this tab was opened from the wall's QR code (now or earlier in this tab). */
export const wallConnected = room !== '';

type Route = 'product' | 'ping' | 'select' | 'tilt';

/** iOS Safari only gives the tilt after the visitor allowed it, asked from inside a tap. */
type MotionPermission = { requestPermission?: () => Promise<'granted' | 'denied'> };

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
  // tilt: measured against how the phone was held when the innovation opened (`tiltBase`)
  let tilting = false;
  let tiltBase: [number, number] | null = null;
  let tiltSent: [number, number] = [0, 0];
  let tiltAt = 0;
  let tiltTimer: ReturnType<typeof setTimeout> | undefined;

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

  // fire and forget: a lost tilt (or an older Worker without the route) changes nothing for the visitor
  function sendTilt() {
    tiltAt = performance.now();
    request('tilt', { x: String(tiltSent[0]), y: String(tiltSent[1]) }).catch(() => {});
  }

  // gamma = left/right (right side down = +), beta = front/back (top edge up towards the visitor = +)
  function onOrientation(e: DeviceOrientationEvent) {
    if (!tilting || e.gamma === null || e.beta === null) return;
    if (!tiltBase) {
      tiltBase = [e.gamma, e.beta];
      return;
    }
    const scale = (deg: number) => Math.round(Math.max(-1, Math.min(1, deg / TILT_RANGE)) * 100);
    const next: [number, number] = [scale(e.gamma - tiltBase[0]), scale(e.beta - tiltBase[1])];
    if (Math.abs(next[0] - tiltSent[0]) < TILT_STEP && Math.abs(next[1] - tiltSent[1]) < TILT_STEP) return;
    tiltSent = next;
    // too soon after the last one: send the newest tilt when the wait is over
    const wait = TILT_MS - (performance.now() - tiltAt);
    if (wait <= 0) sendTilt();
    else if (tiltTimer === undefined) {
      tiltTimer = setTimeout(() => {
        tiltTimer = undefined;
        if (tilting) sendTilt();
      }, wait);
    }
  }

  function stopTilt() {
    tilting = false;
    clearTimeout(tiltTimer);
    tiltTimer = undefined;
  }

  return {
    showInnovation(id: string) {
      clearTimeout(leaveTimer); // straight from one innovation to the next: no clear in between
      const p = photos[id];
      const label = byId(id)?.title.en ?? '';
      if (p === undefined) return;
      void send('product', { p: String(p) }, true, { label, ids: [id] });
      // a new innovation starts level, from however the visitor holds the phone now
      stopTilt();
      tilting = true;
      tiltBase = null;
      tiltSent = [0, 0];
    },

    leave() {
      stopTilt();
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
      window.addEventListener('deviceorientation', onOrientation);
      // iOS: ask for the tilt on the visitor's first tap (Android and others give it without asking)
      const motion = typeof DeviceOrientationEvent === 'undefined' ? {} : (DeviceOrientationEvent as unknown as MotionPermission);
      const askMotion = () => void motion.requestPermission?.().catch(() => {});
      if (motion.requestPermission) document.addEventListener('click', askMotion, { once: true, capture: true });
      return () => {
        stopTilt();
        window.removeEventListener('deviceorientation', onOrientation);
        document.removeEventListener('click', askMotion, { capture: true });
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
