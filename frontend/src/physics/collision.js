// Simple box-vs-box collision on the road plane (x = sideways, z = along the road).
// Every vehicle exposes: x, z, halfW, halfL.

const SHRINK = 0.9; // slightly forgiving hit-boxes feel fairer

/**
 * Returns null when not touching, otherwise { ox, oz, side, dx, dz }
 *  ox/oz = overlap depth on each axis, side = true when it's a side-swipe.
 */
export function overlap(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const ox = (a.halfW + b.halfW) * SHRINK - Math.abs(dx);
  if (ox <= 0) return null;
  const oz = (a.halfL + b.halfL) * SHRINK - Math.abs(dz);
  if (oz <= 0) return null;
  // compare overlap relative to box size so long trucks don't count as "side" hits
  const side = ox / (a.halfW + b.halfW) < oz / (a.halfL + b.halfL);
  return { ox, oz, side, dx, dz };
}

/** Lateral clearance between two vehicles (negative = overlapping sideways). */
export function sideGap(a, b) {
  return Math.abs(b.x - a.x) - (a.halfW + b.halfW);
}
