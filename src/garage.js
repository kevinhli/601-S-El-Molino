import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Estimated dimensions in inches. The two bays share a 216 × 216 planning
// area. The slice of access aisle and column outside that area are context.
const floorWidth = 228, floorDepth = 238
const wall = 0xe5e4df, cut = 0x726d64, face = 0xf8f8f5, seam = 0x858683

// Generate a fixed, mottled concrete slab with worn paint and saw cuts.
// Pixel rows increase in +Z, matching the planner's top-down coordinates.
function concrete() {
  let seed = 7101
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296 - 0.5
  }
  const n = 768
  const tone = new Float32Array(n * n)
  for (const [step, strength] of [[96, 16], [24, 10], [6, 7]]) {
    const stride = n / step + 1
    const noise = Float32Array.from({ length: stride * stride }, random)
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = Math.floor(j / step) * stride + Math.floor(i / step)
        const u = i % step / step, v = j % step / step
        const row = (1 - u) * noise[k] + u * noise[k + 1]
        const next = (1 - u) * noise[k + stride] + u * noise[k + stride + 1]
        tone[j * n + i] += strength * ((1 - v) * row + v * next)
      }
    }
  }
  const pixels = new Uint8ClampedArray(n * n * 4)
  for (let j = 0; j < n; j++) {
    const z = (j + 0.5) * floorDepth / n
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * floorWidth / n, k = j * n + i
      let value = 163 + tone[k] + random() * 17
      const stripe = Math.min(Math.abs(x - 23), Math.abs(x - 118), Math.abs(x - 214))
      if (z > 30 && z < 216 && stripe < 1.63 + random() * 0.26) value += 61 + random() * 25
      if (Math.min(Math.abs(z - 120), Math.abs(z - 217), Math.abs(x - 114)) < 0.23) value -= 34
      // Slight wheel tracks soften toward the aisle.
      const track = Math.min(Math.abs(41 - x), Math.abs(99 - x), Math.abs(137 - x), Math.abs(195 - x))
      if (track < 6 && z > 49) value -= (6 - track) * (1 + random())
      const left = Math.max(x - 20, 30 - z, z - 168)
      const back = Math.max(z - 22, x - 216)
      const pillar = Math.max(216 - x, Math.abs(z - 188) - 6)
      const distance = Math.max(0, Math.min(back, left, pillar, x))
      value -= 47 * Math.exp(-distance / 4.8)
      pixels[4 * k] = value + 4
      pixels[4 * k + 1] = value + 2
      pixels[4 * k + 2] = value
      pixels[4 * k + 3] = 255
    }
  }
  const map = new T.DataTexture(new Uint8Array(pixels.buffer), n, n)
  map.colorSpace = T.SRGBColorSpace
  map.flipY = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}

export function buildGarage() {
  const group = new T.Group()
  group.name = 'Garage'
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 })
  const pavement = new T.PlaneGeometry(floorWidth, floorDepth).rotateX(-Math.PI / 2)
  const floor = new T.Mesh(pavement, new T.MeshStandardMaterial({ map: concrete(), roughness: 0.96 }))
  floor.position.set(floorWidth / 2, 0, floorDepth / 2)
  floor.receiveShadow = true
  group.add(floor)

  // Batch one mesh per visibility state. Each local wall runs along X and
  // faces +Z. A quarter turn orients the return along the left edge.
  const visible = []
  let parts = []
  function add(shape, x, y, z, color) {
    const g = shape.toNonIndexed().translate(x, y, z)
    const p = g.attributes.position, base = new T.Color(color)
    const rgb = new T.BufferAttribute(new Float32Array(3 * p.count), 3)
    for (let i = 0; i < p.count; i++) {
      const occlusion = 0.71 + 0.29 * T.MathUtils.clamp(p.getY(i) / 36, 0, 1)
      rgb.setXYZ(i, base.r * occlusion, base.g * occlusion, base.b * occlusion)
    }
    g.setAttribute('color', rgb)
    parts.push(g)
  }
  function box(x, bottom, z, w, h, d, color) {
    add(new T.BoxGeometry(w, h, d), x, bottom + h / 2, z, color)
  }
  function finish(side, show) {
    const mesh = new T.Mesh(mergeGeometries(parts), paint)
    if (side) {
      mesh.rotation.y = Math.PI / 2
      mesh.position.z = 216
    }
    mesh.castShadow = mesh.receiveShadow = true
    if (show) visible.push({ mesh, show })
    group.add(mesh)
    parts = []
  }

  box(111.5, -6, 116.5, 233, 5.95, 243, 0xc6c4be)
  box(111.5, -7, 116.5, 233, 1, 243, cut)
  finish(false)

  function cupboards(start, width, depth, count, low) {
    const center = start + width / 2
    const doorW = (width - 1.8) / count
    const height = low ? 7 : 95
    box(center, 0, (depth - 3) / 2, width - 0.8, 4, depth - 3, 0x787978)
    box(center, 4, (depth - 1.1) / 2, width, height - 4, depth - 1.1, wall)
    box(center, 4, depth - 1.06, width, height - 4, 0.35, seam)
    box(center, height - 0.82, depth / 2, width, 0.82, depth, face)
    for (const s of [-1, 1]) box(center + s * (width - 0.9) / 2, 4, depth - 0.5, 0.9, height - 4, 1, face)
    for (let i = 0; i < count; i++) {
      const x = start + 0.9 + doorW * (i + 0.5)
      if (low) {
        box(x, 4.1, depth - 0.5, doorW - 0.48, 2, 1, face)
        if (i > 0) box(x - doorW / 2, height, depth / 2, 0.38, 0.06, depth, seam)
        continue
      }
      // Lower utility doors and shallower-height overhead lockers.
      for (const [bottom, h, y] of [[4.4, 64.4, 42], [69.4, 24.45, 73.7]]) {
        box(x, bottom, depth - 0.5, doorW - 0.45, h, 1, face)
        const sign = i % 2 ? -1 : 1
        const knob = x + sign * (doorW / 2 - 2.5)
        add(new T.CylinderGeometry(0.44, 0.44, 1, 10).rotateX(Math.PI / 2), knob, y, depth + 0.44, seam)
        add(new T.SphereGeometry(0.89, 12, 8).scale(1, 1, 0.71), knob, y, depth + 1.02, 0x242422)
        for (const dy of [4.2, h - 4.2]) box(x - sign * (doorW / 2 - 0.08), bottom + dy - 0.8, depth, 0.24, 1.6, 0.25, 0xb1afa9)
      }
    }
  }

  for (const side of [false, true]) {
    for (const low of [true, false]) {
      const h = low ? 5 : 96
      const w = side ? 216 : 233
      const mid = side ? 108 : 111.5
      box(mid, 0, -2.5, w, h, 5, wall)
      box(mid, h, -2.5, w, 0.42, 5, cut)
      if (side) {
        cupboards(48, 138, 20, 6, low)
        if (!low) {
          // Surface-mounted conduit and utility outlet on the exposed return.
          box(25, 0, 0.42, 46, 4, 0.84, 0xb7b6b1)
          add(new T.CylinderGeometry(0.54, 0.54, 49, 10), 24, 71.5, 0.73, 0x9c9f9c)
          for (const y of [55, 88]) box(24, y, 0.84, 2.1, 0.75, 1.62, seam)
          box(24, 41, 1.1, 4.7, 6.2, 2.2, 0x939590)
          box(24, 41.3, 2.22, 4.15, 5.6, 0.46, 0xe7e6dd)
          for (const y of [43, 45.3]) {
            for (const x of [23.54, 24.46]) box(x, y, 2.48, 0.26, 0.69, 0.23, cut)
          }
        }
      } else {
        cupboards(0, 216, 22, 10, low)
      }
      finish(side, (eye, mode) => low === (mode === 'low' || (mode === 'auto' && (side ? eye.x : eye.z) < -0.06)))
    }
  }

  for (const low of [true, false]) {
    const h = low ? 5 : 96
    box(222, 0, 188, 12, h, 12, wall)
    box(222, h, 188, 12, 0.42, 12, cut)
    if (!low) {
      box(222, 0, 188, 12.1, 6, 12.1, 0xb2b0a9)
      box(222, 9, 188, 12.12, 4, 12.12, 0xd6ac57)
    }
    finish(false, (eye, mode) => low === (mode === 'low' || (mode === 'auto' && eye.x > 0.06)))
  }
  function update(eye, mode = 'auto') {
    for (const { mesh, show } of visible) mesh.visible = show(eye, mode)
  }
  update({ x: -0.62, z: 0.58 })
  return { group, update }
}
