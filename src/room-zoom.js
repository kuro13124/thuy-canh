export const ROOM_ZOOM_MIN = .75;
export const ROOM_ZOOM_MAX = 3;
const halfAngle = Math.tan(Math.PI / 6);
const key = 'thuy-canh.locked-room-zoom';

export function clampRoomZoom(value) {
  return Number.isFinite(value) ? Math.min(ROOM_ZOOM_MAX, Math.max(ROOM_ZOOM_MIN, value)) : 1;
}

export function roomZoomToFov(zoom) {
  return 2 * Math.atan(halfAngle / clampRoomZoom(zoom)) * 180 / Math.PI;
}

// A locked lens belongs to this player's device, independently of aquarium saves.
export function roomZoomPreference(getStorage) {
  let value = 1, locked = false;
  try {
    const stored = getStorage().getItem(key);
    const ratio = Number(stored);
    if (stored !== null && Number.isFinite(ratio) && ratio >= ROOM_ZOOM_MIN && ratio <= ROOM_ZOOM_MAX) {
      value = ratio;
      locked = true;
    }
  } catch {}
  return {
    get value() { return value; },
    get locked() { return locked; },
    set(valueToUse) {
      if (!locked) value = clampRoomZoom(valueToUse);
    },
    toggleLock() {
      locked = !locked;
      try {
        if (locked) getStorage().setItem(key, String(value));
        else getStorage().removeItem(key);
      } catch {}
    },
  };
}
