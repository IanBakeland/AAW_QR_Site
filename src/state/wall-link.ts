import { useEffect, useState } from 'react';

import wallIds from '@/data/wall-ids.json';

/**
 * Link to the A@W touch wall (TouchWall). The wall's QR code opens this site with `?room=<code>`;
 * from then on, what the visitor picks forms in their own zone on the wall:
 * - a subcategory (Home tag, filter chip) → that subcategory's innovations gather in the zone
 * - an innovation (detail page)           → that product forms sharply in the zone
 *
 * The phones and the wall never talk directly: both use the phone server of the wall project,
 * a Cloudflare Worker (TouchWall `worker/index.js` + `server/hub.js`, one Durable Object per room).
 *   GET api/select?room=&sid=&g=    subcategory g (wall group id), -1 = leave the wall
 *   GET api/product?room=&sid=&p=   innovation p (wall photo id)
 *   GET api/ping?room=&sid=         keep the zone; the server drops a phone quiet for 90 s
 * Every answer is { slot, group, product }: slot 0..5 = zone 01..06, null = all six zones are busy
 * and this phone is next in line. Ids come from wall-ids.json (scripts/import-wall-ids.py).
 *
 * Opened without a room (typed URL, shared link), the site works as before and sends nothing.
 */

/** The Worker of the wall project (public address, also in TouchWall's .env). Override with VITE_PHONE_SERVER. */
const API = import.meta.env.VITE_PHONE_SERVER || 'https://aw-materiaalmuur-phones.materiaalmuur-web.workers.dev/';
const ROOM_PATTERN = /^[A-Za-z0-9_-]{8,64}$/; // the Worker's own check: anything else is never sent
const PING_MS = 30_000; // TouchWall config.zones.pingInterval: two missed pings still fit in the 90 s timeout
const WAIT_RETRY_MS = 3_000; // while every zone is busy, ask again this often

const groups: Record<string, number | undefined> = wallIds.groups;
const photos: Record<string, number | undefined> = wallIds.photos;

export type WallReply = { slot: number | null; group: number | null; product: number };
export type WallMessage = { kind: 'zone'; zone: string } | { kind: 'waiting' } | { kind: 'offline' };
export type WallLink = {
  /** Show a subcategory (English source name) in this phone's zone; undefined leaves the wall. */
  showSubcategory: (sub?: string) => void;
  /** Form one innovation (Excel id) in this phone's zone. */
  showInnovation: (id: string) => void;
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

async function request(route: 'select' | 'product' | 'ping', params: Record<string, string> = {}) {
  const res = await fetch(`${API}api/${route}?${new URLSearchParams({ room, sid, ...params })}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`wall ${route}: HTTP ${res.status}`);
  return (await res.json()) as WallReply;
}

const zoneLabel = (slot: number) => String(slot + 1).padStart(2, '0'); // as on the wall's zone tags

/**
 * The visitor's link to the wall: plain closures, so no React state changes (and no re-renders)
 * when the server answers. `start()` begins the keep-alive pings and returns a stop function;
 * `onMessage` hears about changes worth telling the visitor: a (new) zone, waiting in line,
 * or the wall being unreachable after a tap.
 */
function createWallLink() {
  let onMessage: (message: WallMessage) => void = () => {};
  let last: WallReply = { slot: null, group: null, product: -1 };
  let latest = 0; // number of the newest tap: older answers are ignored
  let waitTimer: ReturnType<typeof setTimeout> | undefined;

  // `tap` = the visitor did something: always confirm it. Pings only report changes.
  async function send(route: 'select' | 'product' | 'ping', params: Record<string, string>, tap: boolean) {
    if (!room) return;
    const id = tap ? ++latest : latest;
    let reply: WallReply;
    try {
      reply = await request(route, params);
    } catch {
      if (tap && id === latest) onMessage({ kind: 'offline' });
      return;
    }
    if (id !== latest) return; // a newer tap overtook this answer

    const before = last;
    last = reply;
    clearTimeout(waitTimer);
    if (reply.group === null) return; // left the wall, or the zone expired

    if (reply.slot === null) {
      waitTimer = setTimeout(ping, WAIT_RETRY_MS);
      if (tap || before.slot !== null) onMessage({ kind: 'waiting' });
    } else if (tap || reply.slot !== before.slot) {
      onMessage({ kind: 'zone', zone: zoneLabel(reply.slot) });
    }
  }

  function ping() {
    void send('ping', {}, false);
  }

  return {
    showSubcategory(sub?: string) {
      if (sub === undefined) {
        if (last.group !== null) void send('select', { g: '-1' }, true);
        return;
      }
      const g = groups[sub];
      if (g !== undefined) void send('select', { g: String(g) }, true);
    },

    showInnovation(id: string) {
      const p = photos[id];
      if (p !== undefined) void send('product', { p: String(p) }, true);
    },

    start(listener: (message: WallMessage) => void) {
      onMessage = listener;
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
        onMessage = () => {};
        clearInterval(keepAlive);
        clearTimeout(waitTimer);
        document.removeEventListener('visibilitychange', onVisible);
      };
    },
  };
}

/** One wall link for the app; `onMessage` should be stable (useCallback). */
export function useWallLink(onMessage: (message: WallMessage) => void): WallLink {
  const [link] = useState(createWallLink);
  useEffect(() => link.start(onMessage), [link, onMessage]);
  return link;
}
