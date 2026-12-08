/**
 * What the QR code the visitor scanned says, kept for this tab: in-app navigation drops the query.
 *   ?room=<code>   the wall's (or the portal's) room on the phone server (wall-link.ts)
 *   &at=portal     the code hangs at the LED portal, not at the touch wall: the map puts "You are
 *                  here" there (venue.ts) and the texts speak of the portal (i18n.ts)
 * TouchWall prints both codes (`npm run qr-pdf`, `npm run qr-pdf -- --portal`). Each has its own room,
 * so a phone steers only the installation whose code it scanned.
 * No imports: venue.ts and i18n.ts read this, and wall-link.ts imports those.
 */

// sessionStorage, not localStorage: one tab = one visitor, and a reload keeps the zone, but a
// closed tab or a shared test phone starts clean (AGENTS.md "No client persistence").
export function remember(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // private mode without storage: the link still works until the next reload
  }
}

export function recall(key: string) {
  try {
    return sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

const ROOM_PATTERN = /^[A-Za-z0-9_-]{8,64}$/; // the Worker's own check: anything else is never sent
const query = new URLSearchParams(window.location.search);

function readRoom() {
  const fromUrl = query.get('room') ?? '';
  if (ROOM_PATTERN.test(fromUrl)) {
    remember('aw_room', fromUrl);
    return fromUrl;
  }
  const kept = recall('aw_room');
  return ROOM_PATTERN.test(kept) ? kept : '';
}

/** The room of the installation this tab was opened from; '' = not opened from a QR code. */
export const room = readRoom();

function readHere(): 'wall' | 'portal' {
  // a new room comes with its own `at`: a scan of the wall's code after the portal's moves you back
  if (query.has('room')) remember('aw_at', query.get('at') === 'portal' ? 'portal' : 'wall');
  return room && recall('aw_at') === 'portal' ? 'portal' : 'wall';
}

/**
 * Where the visitor stands: at the LED portal when its QR code opened this tab, else at the touch
 * wall (also without any QR code: the site's routes always started at the wall).
 */
export const here = readHere();
