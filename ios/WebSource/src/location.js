import districts from './districts.js'

// Closed polygon rings encoded as longitude/latitude delta pairs in 1e-5 degrees.
// Count crossings of a ray to the east. Inner rings exclude enclaves.
function insideRing(ring, x, y) {
  let index = 0
  function delta() {
    let n = 0,
      shift = 0,
      digit
    do {
      digit = ring.charCodeAt(index++) - 63
      n |= (digit & 31) << shift
      shift += 5
    } while (digit >= 32)
    return (n >>> 1) ^ -(n & 1)
  }
  let ax = delta(),
    ay = delta(),
    inside = false
  while (index < ring.length) {
    const bx = ax + delta(),
      by = ay + delta()
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) {
      inside = !inside
    }
    ax = bx
    ay = by
  }
  return inside
}

/** @param {number[] | null} point */
export function districtAt(point) {
  if (!point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return ''
  const x = point[1] * 1e5,
    y = point[0] * 1e5
  for (const [label, west, south, east, north, rings] of districts) {
    if (x < west || x > east || y < south || y > north) continue
    if (insideRing(rings[0], x, y) && !rings.slice(1).some((ring) => insideRing(ring, x, y))) {
      return label
    }
  }
  return ''
}

export function resolveSavedArea(area, point) {
  return ['Cihaz konumu', 'Özel konum', 'Harita konumu'].includes(area) && point
    ? districtAt(point)
    : area
}
