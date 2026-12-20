// The boundary data is most of the application's size, so it is fetched only when a point needs a name.
let districts = null
/** @type {Promise<void> | null} */
let pending = null
export const districtsReady = () => !!districts
/** @returns {Promise<void>} */
export function loadDistricts() {
  pending ||= import('./districts.js').then(
    (module) => {
      districts = module.default
    },
    (error) => {
      pending = null
      throw error
    },
  )
  return pending
}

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

/**
 * Returns an empty name until loadDistricts() has finished.
 * @param {number[] | null} point
 */
export function districtAt(point) {
  if (!districts || !point || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return ''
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

// Records saved by early versions carry a generic label instead of a district.
export async function resolveSavedArea(area, point) {
  if (!['Cihaz konumu', 'Özel konum', 'Harita konumu'].includes(area) || !point) return area
  try {
    await loadDistricts()
  } catch {
    return area
  }
  return districtAt(point) || area
}
