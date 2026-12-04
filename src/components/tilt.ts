/**
 * Phone tilt for the Home screen: the tag web and the particle cloud lean a little with the phone.
 *
 * - `deviceorientation` (beta / gamma in degrees): the same on iOS and Android, unlike the signs of
 *   `devicemotion`. We listen straight away: Android Chrome sends data without asking. iOS sends
 *   nothing until it has asked permission, which Safari only allows from a tap (`askTiltPermission`).
 * - Relative, not absolute: the rest position slowly follows how the visitor holds the phone, so
 *   the web always drifts back to its designed place and never stays shifted.
 * - Smoothed, so sensor jitter never shakes the tags; `holdTilt(true)` freezes it while a finger is
 *   down, so a tag never slides away from under the finger that taps it.
 *
 * One module-level reading shared by Home (tags, line) and HomeField (particles): `tilt.x` / `tilt.y`
 * in -1..1 (+x = right edge down, +y = top edge towards the visitor). Home calls `updateTilt()` once
 * per frame.
 * ponytail: portrait axes only (the site is a portrait phone UI); rotate by screen.orientation.angle
 * if landscape ever matters.
 */

const RANGE = 14; // degrees of tilt for a full lean (±1): a small turn of the wrist is enough
const SETTLE = 8; // s for the rest position to follow the way the phone is held (the lean holds a while)
const SMOOTH = 0.2; // s low-pass on the sensor

type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied'> };
const api =
  typeof window !== 'undefined' ? (window.DeviceOrientationEvent as unknown as PermissionApi | undefined) : undefined;

export const tilt = { x: 0, y: 0 };

let asked = false;
let listening = false;
let held = false;
let has = false;
let angleX = 0;
let angleY = 0;
let restX = 0;
let restY = 0;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

function onOrientation(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return;
  angleX = e.gamma;
  angleY = e.beta;
  if (!has) {
    restX = angleX;
    restY = angleY;
    has = true;
  }
}

/** Listen while Home is shown; returns the stop function. */
export function startTilt() {
  if (!listening && api) {
    window.addEventListener('deviceorientation', onOrientation);
    listening = true;
  }
  return () => {
    window.removeEventListener('deviceorientation', onOrientation);
    listening = false;
    has = false;
    tilt.x = 0;
    tilt.y = 0;
  };
}

/**
 * iOS: ask once, from a tap on the Home background (never from a tag, so choosing a category stays
 * one tap without a dialog). Skipped when data already arrives (Android) or there is no prompt API.
 */
export function askTiltPermission() {
  if (asked || has || typeof api?.requestPermission !== 'function') return;
  asked = true;
  // granted: the listener from startTilt starts receiving; denied: the web simply stays still
  api.requestPermission().catch(() => undefined);
}

/** Freeze the lean while a finger is on the screen. */
export function holdTilt(on: boolean) {
  held = on;
}

/** Advance the smoothing by `dt` seconds; false while there is no sensor data (nothing to draw). */
export function updateTilt(dt: number) {
  if (!has) return false;
  const settle = 1 - Math.exp(-dt / SETTLE);
  restX += (angleX - restX) * settle;
  restY += (angleY - restY) * settle;
  if (!held) {
    const k = 1 - Math.exp(-dt / SMOOTH);
    tilt.x += (clamp((angleX - restX) / RANGE) - tilt.x) * k;
    tilt.y += (clamp((angleY - restY) / RANGE) - tilt.y) * k;
  }
  return true;
}
