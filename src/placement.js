// Plan coordinates and elevations are in inches. +Z is the front of each item.
const rad = Math.PI / 180
const round = new Set(['coffee', 'side', 'swivel', 'lamp', 'tablelamp', 'plant', 'pendant', 'bistro', 'round'])
const clamp = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v))

function box(x, z, w, d, angle = 0) {
  return { x, z, w, d, c: Math.cos(angle * rad), s: Math.sin(angle * rad) }
}

function footprint({ x, z, w, d, angle, type, flipped, open }) {
  const body = box(x, z, w, d, angle)
  if (round.has(type) && w === d) body.radius = w / 2
  if (type !== 'sofa' && type !== 'cornerdesk') return [body]

  // Offsets measured from the back edge, with lateral offsets from the center.
  function section(left, right, back, front) {
    const dx = (flipped ? -1 : 1) * (left + right) / 2
    const dz = (back + front - d) / 2
    return box(x + body.c * dx + body.s * dz, z - body.s * dx + body.c * dz,
      right - left, front - back, angle)
  }
  if (type === 'cornerdesk') {
    const depth = Math.min(25, 0.46 * d), side = Math.min(23, 0.42 * w)
    return [section(-w / 2, w / 2, 0, depth), section(w / 2 - side, w / 2, depth, d)]
  }
  // The sofa stays centered on its folded bounds, even with the bed out.
  const unit = w / 115, depth = d * 38.625 / 64.375
  const parts = [section(-w / 2, w / 2, 0, depth), section(16 * unit, 50 * unit, depth, d)]
  if (open) parts.push(section(-50 * unit, 16 * unit, depth, d * 95.625 / 64.375))
  return parts
}

// Half of the projected length on a unit axis.
function span(a, x, z) {
  return a.radius ?? (a.w * Math.abs(x * a.c - z * a.s) + a.d * Math.abs(x * a.s + z * a.c)) / 2
}

function overlaps(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z
  const eps = 1e-6 // touching faces are allowed
  if (a.radius) {
    if (b.radius) return Math.hypot(dx, dz) + eps < a.radius + b.radius
    const x = Math.max(0, Math.abs(dx * b.c - dz * b.s) - b.w / 2)
    const z = Math.max(0, Math.abs(dx * b.s + dz * b.c) - b.d / 2)
    return Math.hypot(x, z) + eps < a.radius
  }
  if (b.radius) return overlaps(b, a)
  // Separating axis test on the two local axes of each rectangle.
  const hit = (x, z) => Math.abs(dx * x + dz * z) + eps < span(a, x, z) + span(b, x, z)
  return hit(a.c, -a.s) && hit(a.s, a.c) && hit(b.c, -b.s) && hit(b.s, b.c)
}

// Each area is [xMin, xMax, zMin, zMax]. The patios are disjoint. Their
// raised landings, steps and planting beds are not level furniture surfaces.
const areas = {
  1: [[0, 495, 0, 217]],
  2: [[0, 495, 0, 217]],
  3: [[-66, 0, 0, 104], [156, 213, 94, 217]],
  4: [[0, 216, 0, 216]],
}
const notch = box(60, 20.5, 120, 41)

function bounds(parts) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
  for (const p of parts) {
    const sx = span(p, 1, 0), sz = span(p, 0, 1)
    left = Math.min(left, p.x - sx)
    right = Math.max(right, p.x + sx)
    top = Math.min(top, p.z - sz)
    bottom = Math.max(bottom, p.z + sz)
  }
  return { left, right, top, bottom }
}

export function constrain(item) {
  const parts = footprint({ ...item, x: 0, z: 0 })
  const size = bounds(parts)
  const positions = areas[item.floor].map(([x1, x2, z1, z2]) => {
    const left = x1 - size.left, right = x2 - size.right
    const top = z1 - size.top, bottom = z2 - size.bottom
    const x = clamp(item.x, left, right), z = clamp(item.z, top, bottom)
    const fits = left <= right + 1e-6 && top <= bottom + 1e-6
    return { x, z, right, bottom, fits, distance: Math.hypot(x - item.x, z - item.z) }
  })
  // Favor an area large enough for the full piece, then the closest point.
  positions.sort((a, b) => b.fits - a.fits || a.distance - b.distance)
  const { x, z, right, bottom } = positions[0]
  const blocked = (x, z) => parts.some(p => overlaps({ ...p, x: x + p.x, z: z + p.z }, notch))
  if (item.floor !== 1 || !blocked(x, z)) return { x, z }

  // Find the shortest slide along either wall. Testing the actual footprint
  // lets a corner of the entry notch fit in the gap beside the chaise.
  function slide(limit, test) {
    if (limit <= 0 || test(limit)) return Infinity
    let lo = 0, hi = limit
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (test(mid)) lo = mid
      else hi = mid
    }
    return hi
  }
  const dx = slide(right - x, shift => blocked(x + shift, z))
  const dz = slide(bottom - z, shift => blocked(x, z + shift))
  if (dx < dz) return { x: x + dx, z }
  if (Number.isFinite(dz)) return { x, z: z + dz }
  return { x, z } // oversized piece, reported below
}

// Fixed plan extents mirror house.js. Openings in the partitions are left clear.
function fixture(name, x1, x2, z1, z2, h = 96) {
  return { name, h, ...box((x1 + x2) / 2, (z1 + z2) / 2, x2 - x1, z2 - z1) }
}
const wall = (...bounds) => fixture('Wall', ...bounds)
const faceWidth = Math.SQRT2 * 50
const fireplace = z => ({ name: 'Fireplace', h: 96, ...box(0, z, faceWidth, faceWidth, 45) })
// The wooden lip in house.js projects 7½ inches beyond the diagonal wall.
const mantel = box(25 + 3 * Math.SQRT1_2, 66 + 3 * Math.SQRT1_2, 59, 9, 45)
const fixtures = {
  1: [
    fireplace(41), fixture('Stairs', 162, 297, 0, 41),
    wall(297, 301, 0, 54), wall(297, 316, 50, 54), wall(344, 363, 50, 54),
    wall(359, 363, 0, 54), fixture('Vanity', 340, 363, 0, 20, 35), fixture('Toilet', 297, 324, 0, 30, 32),
    fixture('Pantry', 324, 339, 104, 145), fixture('Water heater', 339, 360, 104, 145),
    wall(324,328,145,217),wall(328,360,213,217),
    fixture('Kitchen cabinets', 363, 495, 0, 25), fixture('Kitchen cabinets', 470, 495, 25, 119),
    fixture('Refrigerator', 364, 394, 25, 57, 72),
  ],
  2: [
    fireplace(66), fixture('Stairs', 191, 297, 0, 41), fixture('Linen closet', 340, 380, 0, 62),
    fixture('Primary hall closet',189,260,41,66),
    wall(189, 264, 108, 112), wall(189, 193, 112, 144), wall(189, 193, 176, 217),
    fixture('Closet shelves', 244, 264, 112, 217), fixture('Closet', 380, 406, 107, 217),
    wall(0, 74, 62, 66), wall(134, 189, 62, 66), wall(380, 419, 62, 66), wall(455, 495, 62, 66),
    wall(144, 148, 0, 31), wall(189, 193, 0, 62),
    fixture('Shower', 0, 40, 0, 62, 74), fixture('Vanity', 41, 101, 0, 22, 35),
    fixture('Toilet', 155, 181, 0, 30, 32), fixture('Vanity', 413, 456, 0, 22, 35),
    fixture('Toilet', 461, 487, 0, 30, 32), fixture('Tub', 380, 412, 0, 62,20),
  ],
  3: [],
  4: [fixture('Rear cupboards', 0, 216, 0, 22), fixture('Side cupboards', 0, 20, 30, 168)],
}

export function conflicts(item, items) {
  if (item.stowed) return []
  const hits = new Set()
  const parts = footprint(item)
  const base = item.lift ?? 0
  const intersects = other => parts.some(p => overlaps(p, other))
  if (item.floor===1 && base<67 && base+item.h>65 && intersects(box(335,179,14,68))) hits.add('Laundry shelf')
  if (item.floor===1 && base<45.25 && base+item.h>43 && intersects(mantel)) hits.add('Fireplace')
  const { left, right, top, bottom } = bounds(parts)
  const inside = areas[item.floor].some(([x1, x2, z1, z2]) =>
    left >= x1 - 0.001 && right <= x2 + 0.001 && top >= z1 - 0.001 && bottom <= z2 + 0.001)
  if (!inside || (item.floor === 1 && intersects(notch))) hits.add('Outside floor')
  if (item.floor !== 3 && base + item.h > 96) hits.add('Ceiling')
  for (const f of fixtures[item.floor]) {
    if (base < f.h && intersects(f)) hits.add(f.name)
  }
  for (const other of items) {
    if (other.stowed || other === item || (item.id != null && item.id === other.id) || item.floor !== other.floor) continue
    if (item.type === 'rug' || other.type === 'rug') continue
    const bottom = other.lift ?? 0
    if (bottom >= base + item.h || base >= bottom + other.h) continue
    if (footprint(other).some(intersects)) hits.add(other.name || other.type)
  }
  return [...hits]
}

// Visual comparisons only. A fit in the model says nothing about heat or anchoring.
// The fireplace face runs from (0, 91) to (50, 41). Offset along its inward
// normal so the back of the bracket rests on the wall at any edited TV depth.
export function fireplaceMount(item) {
  if (item.floor !== 1 || item.type !== 'mounted' || item.w > faceWidth) return null
  const offset = item.d / 2 * Math.SQRT1_2
  const target = { x: 25 + offset, z: 66 + offset, angle: 45, lift: 54 }
  return conflicts({ ...item, ...target }, []).length ? null : target
}

export function isFireplaceMount(item) {
  if (item.floor !== 1 || item.type !== 'mounted' || (item.angle - 45) % 360 !== 0) return false
  const offset = item.d / 2 * Math.SQRT1_2
  return Math.hypot(item.x - 25 - offset, item.z - 66 - offset) < 0.01
}

export function adjacentWallMount(item) {
  if (item.floor !== 1 || item.type !== 'mounted' || item.w > 70) return null
  const target = { x: Math.min(86, 120 - item.w / 2), z: 41.25 + item.d / 2, angle: 0, lift: 28 }
  return conflicts({ ...item, ...target }, []).length ? null : target
}

// [inward-facing angle, wall coordinate, usable start, usable end]. Omit
// glazing, doors, open railings and the lower portion of the stair run.
const mounts = {
  1: [[180, 217, 0, 324], [180, 217, 360, 495], [270, 324, 104, 217],
    [0, 41, 50, 120], [0, 41, 232, 297]],
  2: [[180, 217, 0, 189], [180, 217, 264, 380], [180, 217, 406, 495],
    [0, 66, 51, 74], [0, 66, 134, 189], [0, 66, 455, 495],
    [270, 189, 108, 144], [270, 189, 176, 217], [90, 264, 108, 217], [270, 380, 107, 217]],
}

export function nearestWall(item) {
  let best, distance = Infinity
  for (const [angle, plane, start, end] of mounts[item.floor] ?? []) {
    if (item.w > end - start) continue
    const vertical = angle % 180 !== 0
    const direction = angle < 180 ? 1 : -1
    if (((vertical ? item.x : item.z) - plane) * direction < 0) continue
    const center = plane + direction * (item.d / 2 + 0.25)
    const along = clamp(vertical ? item.z : item.x, start + item.w / 2, end - item.w / 2)
    const x = vertical ? center : along, z = vertical ? along : center
    const delta = Math.hypot(x - item.x, z - item.z)
    if (delta < distance) {
      distance = delta
      best = { x, z, angle }
    }
  }
  return best ?? { ...constrain(item), angle: item.angle }
}
