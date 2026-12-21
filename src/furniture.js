import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Each model is drawn at its nominal size, in inches. +Z faces the user.
const TAU = 2 * Math.PI
const vector = (x, y, z) => new T.Vector3(x, y, z)
const ink = '#302f2d', brass = '#b79059', walnut = '#815337', oak = '#bb885a'
const porcelain = '#fff7e7', linen = '#e9dfca', rust = '#af6040'
const sides = [-1, 1]
const tint = (color, light) => new T.Color(color).lerp(new T.Color(light > 0 ? 0xffffff : 0), Math.abs(light))

// Tiny, tileable material swatches shared across copies and catalog thumbnails.
const swatches = new Map()
function swatch(kind) {
  if (swatches.has(kind)) return swatches.get(kind)
  const n = kind === 'rug' ? 512 : kind === 'wood' ? 128 : 64
  const pixels = new Uint8Array(n * n * 4)
  let seed = 23
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      seed = seed * 16807 % 2147483647
      const noise = seed / 2147483647 - 0.5
      const x = i / n, y = j / n
      let v
      if (kind === 'wood') {
        const line = TAU * (y * 6 + 0.2 * Math.sin(TAU * (x + y)) + 0.05 * Math.sin(TAU * (2 * x - 3 * y)))
        v = 235 + 9 * Math.sin(line) + 7 * Math.cos(5 * line) + 13 * noise
      } else if (kind === 'rug') {
        const border = Math.min(x * 1.33, (1 - x) * 1.33, y, 1 - y)
        const diamond = Math.abs((x * 8) % 1 - 0.5) + Math.abs((y * 6) % 1 - 0.5)
        const stripe = Math.abs(border - 0.024) < 0.004 || Math.abs(border - 0.077) < 0.0025
        const braid = border > 0.035 && border < 0.063 && (i + j) % 7 < 4
        const medallion = border > 0.09 && (Math.abs(diamond - 0.5) < 0.035 || diamond < 0.08)
        v = 239 + noise * 38 + (j % 2) * 10 - (stripe ? 105 : braid ? 74 : medallion ? 38 : 0)
      } else {
        v = 233 + noise * 34 + 12 * ((i + j) % 2)
      }
      const at = (j * n + i) * 4
      pixels[at] = pixels[at + 1] = pixels[at + 2] = Math.min(v, 255)
      pixels[at + 3] = 255
    }
  }
  const map = new T.DataTexture(pixels, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  swatches.set(kind, map)
  return map
}

function material(surface) {
  const properties = {
    metal: { metalness: 0.4, roughness: 0.37 },
    glass: { roughness: 0.16 },
    shade: { emissive: '#ffe8ae', emissiveIntensity: 0.24 },
    leaf: { side: T.DoubleSide },
  }
  const mat = new T.MeshStandardMaterial({
    vertexColors: true, roughness: surface === 'wood' ? 0.61 : 0.92,
    ...properties[surface],
  })
  if (['cloth', 'wood', 'rug'].includes(surface)) mat.map = swatch(surface)
  return mat
}

// Project a subdivided cube onto a superellipsoid. Its analytical normals keep
// the crown of each cushion smoothly continuous through corners and edges.
function pillowGeometry(w, h, d, power) {
  const g = new T.BoxGeometry(2, 2, 2, 8, 8, 8)
  const { position, normal } = g.attributes
  const gradient = a => Math.sign(a) * Math.abs(a) ** (power - 1)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const r = 0.5 / ((Math.abs(x) ** power + Math.abs(y) ** power + Math.abs(z) ** power) ** (1 / power))
    position.setXYZ(i, w * x * r, h * y * r, d * z * r)
    normal.setXYZ(i, gradient(x) / w, gradient(y) / h, gradient(z) / d)
  }
  g.normalizeNormals()
  return g
}

class Assembly {
  constructor(color) {
    this.parts = new Map()
    this.c = color || oak
  }
  // Bake the transforms and colors into vertices. Each surface type costs
  // one draw call, even for dozens of leaves, spindles or upholstered pieces.
  add(g, x, y, z, color, surface = 'matte', rotation) {
    const { position, normal, uv } = g.attributes
    const base = new T.Color(color)
    const colors = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
    const wood = surface === 'wood'
    const fabric = surface === 'cloth'
    for (let i = 0; i < position.count; i++) {
      const px = position.getX(i), py = position.getY(i), pz = position.getZ(i)
      if (wood || fabric) {
        // Continuous projection keeps the threads aligned on rounded pieces.
        const u = px + pz * 0.48
        const v = py + pz * 0.85
        uv.setXY(i, u / (wood ? 26 : 7), v / (wood ? 12 : 7))
      }
      const shade = (wood || fabric ? 1.05 : 1) - 0.17 * Math.max(0, -normal.getY(i))
      colors.setXYZ(i, base.r * shade, base.g * shade, base.b * shade)
    }
    g.setAttribute('color', colors)
    if (!g.index) g.setIndex(Array.from({ length: position.count }, (_, i) => i))
    if (rotation) {
      if (rotation.isQuaternion) g.applyQuaternion(rotation)
      else g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
    }
    g.translate(x, y, z)
    if (!this.parts.has(surface)) this.parts.set(surface, [])
    this.parts.get(surface).push(g)
  }
  box(x, y, z, w, h, d, radius, color, surface, rotation) {
    const g = radius ? new RoundedBoxGeometry(w, h, d, radius > 1 ? 2 : 1, radius) : new T.BoxGeometry(w, h, d)
    this.add(g, x, y, z, color, surface, rotation)
  }
  pad(x, y, z, w, h, d, color, rotation, power = 5) {
    this.add(pillowGeometry(w, h, d, power), x, y, z, color, 'cloth', rotation)
  }
  ball(x, y, z, w, h, d, color, surface, rotation) {
    const g = new T.SphereGeometry(0.5, 20, 12).scale(w, h, d)
    this.add(g, x, y, z, color, surface, rotation)
  }
  disk(x, y, z, r, h, color, surface, top = r, segments = 32) {
    this.add(new T.CylinderGeometry(top, r, h, segments), x, y, z, color, surface)
  }
  lathe(x, y, z, profile, color, surface) {
    const g = new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 48)
    this.add(g, x, y, z, color, surface)
  }
  rod(a, b, r, color, surface, end = r, segments = 10) {
    const start = vector(...a), delta = vector(...b).sub(start)
    const length = delta.length()
    const mid = start.addScaledVector(delta, 0.5)
    const q = new T.Quaternion().setFromUnitVectors(vector(0, 1, 0), delta.normalize())
    this.add(new T.CylinderGeometry(end, r, length, segments), mid.x, mid.y, mid.z, color, surface, q)
  }
  build({ type, w, d, h, open }) {
    const group = new T.Group()
    const bounds = new T.Box3()
    for (const [surface, pieces] of this.parts) {
      const geometry = mergeGeometries(pieces)
      const mesh = new T.Mesh(geometry, material(surface))
      mesh.castShadow = type !== 'rug'
      mesh.receiveShadow = true
      geometry.computeBoundingBox()
      bounds.union(geometry.boundingBox)
      group.add(mesh)
    }
    const size = bounds.getSize(new T.Vector3())
    const center = bounds.getCenter(new T.Vector3())
    // Preserve back-edge alignment as the sleeper is opened. The table
    // heights refer to the top itself, excluding the books and centerpiece.
    if (type === 'sofa' && open) {
      size.z = 64.375
      center.z = bounds.min.z + size.z / 2
    }
    if (type === 'coffee') size.y = 18
    if (type === 'dining' || type === 'round') size.y = 30
    for (const { geometry } of group.children) {
      geometry.translate(-center.x, -bounds.min.y, -center.z)
      geometry.scale(w / size.x, h / size.y, d / size.z)
    }
    return group
  }
}

function sofa(m, { flipped, open }) {
  const c = m.c, side = flipped ? -1 : 1
  const trim = tint(c, -0.14)
  for (const s of sides) {
    for (const z of [4, 34]) m.disk(53 * s, 1.2, z, 1.45, 2.4, walnut, 'wood')
    // Upholstered arms with a rolled top, and slipcover hems at the foot.
    m.box(53.75 * s, 13.4, 19.3125, 7.5, 23, 38.625, 1.3, c, 'cloth')
    m.box(53.75 * s, 24.3, 19.4, 7.5, 4.8, 38.4, 2.25, c, 'cloth')
    m.box(53.75 * s, 2.85, 19.4, 7.52, 0.22, 38.55, 0.1, trim, 'cloth')
    m.disk((33 + 13 * s) * side, 1.3, 60, 1.3, 2.6, walnut, 'wood')
  }
  m.box(0, 17.6, 3.8, 100, 31.4, 7.6, 1.6, trim, 'cloth')
  for (const [x, width, depth] of [[-17, 65.9, 38.625], [33, 33.9, 64.375]]) {
    m.box(x * side, 7.35, (depth + 6) / 2, width, 10.9, depth - 6, 1.2, trim, 'cloth')
    m.box(x * side, 2.95, (depth + 6) / 2, width, 0.3, depth - 5.9, 0.12, tint(c, -0.25), 'cloth')
  }
  m.pad(33 * side, 16.4, 35.6875, 34, 8.5, 57.375, c, null, 8)
  if (!open) {
    for (const x of [-33.5, -0.5]) m.pad(x * side, 16.4, 22.8125, 33, 8.5, 31.625, c, null, 7)
  } else {
    for (const x of [-47 * side, 13 * side]) {
      for (const z of [51, 86]) m.rod([x, 0, z], [x, 12, z + 1.5], 0.72, ink, 'metal')
    }
    m.box(-17 * side, 12, 64.8, 65, 1.4, 60, 0.6, ink, 'metal')
    m.box(-17 * side, 16.2, 55.3125, 66, 7.2, 80.625, 2.5, porcelain, 'cloth')
    m.pad(-17 * side, 20.3, 75.4, 66, 1.8, 40, c, null, 10)
    m.pad(-17 * side, 21.3, 58, 66, 1.9, 7, tint(c, 0.2))
    for (const x of [-33, -1]) m.pad(x * side, 22.5, 27, 29, 6, 17, porcelain)
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 24.6
    m.pad(x * side, 29.4, 10, 26, 23.2, 10, tint(c, i % 2 ? 0.015 : 0.04),
      [-0.22, -0.025 * side, (i % 2 ? 1 : -1) * 0.035], 4.2)
  }
  m.pad(42 * side, 27, 19, 16.2, 17, 6.8, linen, [-0.3, -0.42 * side, -0.16 * side], 3.6)
  if (!open) {
    m.pad(-42 * side, 27.8, 18.4, 17, 17, 6.8, porcelain, [-0.28, 0.48 * side, 0.15 * side], 3.6)
    m.pad(-34.5 * side, 25, 22, 15, 12, 6, '#c37f57', [-0.24, 0.32 * side, 0.07 * side], 3.7)
  }
}

function swivel(m) {
  const c = m.c
  m.disk(0, 0.7, 0, 10.3, 1.4, ink, 'metal')
  m.disk(0, 2.1, 0, 11.5, 1.9, walnut, 'wood')
  m.lathe(0, 0, 0, [[0, 3], [13.5, 3], [14.8, 3.45], [15.4, 4.65], [15.65, 11], [14, 13], [0, 13]], tint(c, -0.14), 'cloth')
  m.lathe(0, 0, 2.8, [[0, 11], [10, 11], [12, 11.5], [12.85, 12.5], [13, 14.5], [12.4, 16.3], [11.6, 16.95], [9, 17.5], [0, 17.9]], c, 'cloth')
  // Wrap a padded back around the seat, descending into both armrests.
  const g = new T.PlaneGeometry(1, 1, 44, 10)
  const { position, uv } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i) * 2 - 1
    const a = -u * 2.22, edge = Math.abs(u) ** 12
    const h = 31.8 - 8 * u * u - 1.5 * edge
    const path = [[12, 7], [15.6, 6], [16, 10], [16, h - 4], [15.7, h - 1.2], [14.9, h - 0.3],
      [13.8, h], [12.4, h - 0.45], [11.6, h - 1.9], [11.4, 14], [12, 7]]
    let [r, y] = path[Math.round(10 * uv.getY(i))]
    r = 13.7 + (r - 13.7) * (1 - edge)
    y += (14 - y) * edge ** 3
    position.setXYZ(i, r * Math.sin(a), y, -r * Math.cos(a))
  }
  g.computeVertexNormals()
  m.add(g, 0, 0, 0, c, 'cloth')
  m.pad(0, 21.7, -5.9, 17.4, 10.3, 5.3, tint(c, 0.1), [-0.35, -0.05, 0.07], 3.8)
}

function coffee(m) {
  m.lathe(0, 0, 0, [[0, 0], [10.6, 0], [11, 0.5], [11, 1], [9, 1.45], [6.4, 15.8], [12, 16], [0, 16]], tint(m.c, -0.15), 'wood')
  for (let j = 0; j < 36; j++) {
    const a = TAU * j / 36
    const point = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]
    m.rod(point(8.8, 1.35), point(6.4, 15.9), 0.56, m.c, 'wood', 0.42, 6)
  }
  m.lathe(0, 0, 0, [[0, 15.8], [16.2, 15.8], [17.65, 16.25], [18, 17], [17.8, 17.8], [17.4, 18], [0, 18]], m.c, 'wood')
  m.box(-5.4, 18.45, 1.5, 9.5, 0.9, 12.2, 0.09, '#636b60', 'cloth', [0, 0.08, 0])
  m.box(-5, 19.28, 2, 8.2, 0.78, 11, 0.08, linen, 'cloth', [0, -0.12, 0])
  m.box(-5.2, 19.68, 0.6, 4.7, 0.05, 5.9, 0, '#ae7950', 'cloth', [0, -0.12, 0])
  m.lathe(6, 18, -3, [[0, 0], [1.9, 0], [2.1, 0.45], [3.8, 1.1], [4.2, 2.2], [3.9, 2.2], [3.4, 1.35], [1.8, 0.8], [0, 0.75]], porcelain)
}

function dining(m) {
  for (const s of sides) {
    for (const t of sides) {
      m.rod([s * 31.3, 0, t * 15.2], [s * 27.5, 28.5, t * 12.6], 1.2, m.c, 'wood', 1.98, 8)
    }
    m.box(0, 27.2, 12.6 * s, 56, 3, 1.6, 0.16, tint(m.c, -0.1), 'wood')
    m.box(27.4 * s, 27.2, 0, 1.6, 3, 25, 0.16, tint(m.c, -0.1), 'wood')
  }
  m.box(0, 29, 0, 68, 2, 36, 0.95, m.c, 'wood')
  m.box(0, 30.05, 0, 50, 0.12, 10.5, 0.04, '#ded0af', 'cloth')
  for (const s of sides) {
    m.box(23 * s, 30.115, 0, 0.36, 0.02, 10.45, 0, '#967456')
    m.box(22 * s, 30.115, 0, 0.18, 0.02, 10.45, 0, '#967456')
  }
  m.lathe(0, 30.1, 0, [[0, 0], [2.2, 0], [4.5, 0.8], [5.1, 1.78], [4.85, 1.9], [4.2, 1.28], [2, 0.35], [0, 0.3]], '#f7ecdb')
  for (let i = 0; i < 5; i++) {
    const a = TAU * i / 5
    m.ball(2.43 * Math.sin(a), 31.4, 2.43 * Math.cos(a), 2.7, 2.2, 2.4, ['#c7a43e', '#9c9b4e', '#d8b754'][i % 3])
  }
}

function breakfast(m) {
  // A pedestal keeps the two chairs clear of table legs in the kitchen.
  m.lathe(0, 0, 0, [[0,0],[10,0],[10.6,.7],[10.4,1.4],[8,2],[4,4],[3,7],
    [2.5,25],[4.5,27],[9,28.4],[0,28.4]], tint(m.c,-.1), 'wood')
  m.lathe(0, 0, 0, [[0,28],[15.8,28],[17,29],[17,29.7],[16.65,30],[0,30]], m.c, 'wood')
  for (const s of sides) {
    const x=s*3,z=s*8
    m.disk(x,30.16,z,3.6,.32,linen)
    m.lathe(x,30.28,z,[[0,0],[1.45,0],[1.9,2.9],[1.65,2.9],[1.35,.5],[0,.5]],porcelain)
    m.disk(x,32.78,z,1.65,.1,'#533725')
    m.add(new T.TorusGeometry(.86,.21,8,16),x+s*1.93,31.8,z,porcelain)
  }
}

function chair(m) {
  const c = m.c
  for (const s of sides) {
    for (const t of sides) {
      m.rod([s * 8.5, 0, t * 8.6], [s * 7, 17.1, t * 6.5], 0.62, c, 'wood', 0.95)
    }
    m.rod([s * 7, 16.8, -6.6], [s * 8.1, 31, -8], 0.88, c, 'wood', 0.74)
  }
  m.box(0, 16.9, 0.7, 18.5, 1.2, 17.8, 0.55, c, 'wood')
  m.pad(0, 18, 0.8, 18, 2.2, 17.6, linen, null, 6)
  // Bentwood back rail and narrow central slat.
  m.rod([0, 17.4, -7.4], [0, 29.6, -10], 0.65, c, 'wood')
  const rail = new T.BoxGeometry(18.9, 4.8, 1.22, 18, 1, 1)
  const p = rail.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.033 * p.getX(i) ** 2)
  rail.computeVertexNormals()
  m.add(rail, 0, 29.6, -10.1, c, 'wood', [-0.08, 0, 0])
}

function side(m) {
  m.lathe(0, 0, 0, [[0, 0], [6, 0], [6.35, 0.6], [6.35, 1.5], [4, 4], [2.9, 9], [2.6, 14], [4, 18], [0, 18]], tint(m.c, -0.09), 'wood')
  m.lathe(0, 0, 0, [[0, 17.6], [7.7, 17.6], [8.8, 18.1], [9, 19.45], [8.6, 20], [0, 20]], m.c, 'wood')
}

function bed(m, { w }) {
  const c = m.c
  for (const s of sides) {
    for (const t of sides) m.disk(s * 27, 2.5, t * 38, 1.48, 5, walnut, 'wood', 1.8)
  }
  m.box(0, 8.5, 0, 63, 9, 86, 1.7, tint(c, -0.22), 'cloth')
  m.box(0, 24.5, -40, 64, 39, 6, 2.7, c, 'cloth')
  m.box(0, 17.8, 2.2, 60, 10, 78, 2, '#ece6d9', 'cloth')
  m.box(0, 22.45, 10, 64, 5.9, 66, 2.8, porcelain, 'cloth')
  m.pad(0, 25.2, -14.9, 63, 3.6, 11.7, '#f6efdf', null, 7)
  const single=w<=46
  for (const s of single?[0]:sides) {
    m.pad(14.6 * s, 29.1, -30, single?43:29.2, 17.2, 8.3, linen, [-0.39, -0.03 * s, 0], 4.2)
    m.pad(14.3 * s, 27.6, -23, single?40:28.6, 12.7, 7.1, porcelain, [-0.57, -0.065 * s, -0.04 * s], 3.9)
  }
  m.pad(0, 28.8, -17.7, 28, 10.5, 6.8, c, [-0.44, 0, 0], 4)
  // Folded blanket at the foot, with a fine contrasting selvedge.
  m.box(0, 25.8, 26, 64, 2.3, 19, 1.1, c, 'cloth')
  for (const s of sides) {
    m.box(s * 31.4, 23.8, 26, 1.2, 4.5, 18.9, 0.5, c, 'cloth')
    for (const z of [7.6, 6.6]) m.box(0, 26.92, 26 + s * z, 62, 0.08, 0.32, 0, tint(c, 0.42), 'cloth')
  }
}

function cabinet(m, { type }) {
  const c = m.c
  const [w, h, d, rows, cols] = {
    nightstand: [22, 24, 18, 2, 1], dresser: [56, 34, 20, 3, 2], console: [72, 22, 17, 1, 3],
  }[type]
  const body = h - 5
  for (const s of sides) {
    for (const t of sides) {
      m.rod([s * (w / 2 - 1.9), 0, t * (d / 2 - 1.7)], [s * (w / 2 - 2.7), 5.2, t * (d / 2 - 2.3)],
        0.75, tint(c, -0.25), 'wood', 1.1)
    }
  }
  m.box(0, 5 + body / 2, -0.7, w, body, d - 1.4, 0.4, c, 'wood')
  for (const s of sides) m.box(0, 5 + body / 2 + s * (body / 2 - 0.42), 0, w, 0.84, d, 0.18, c, 'wood')
  const width = (w - 1.4) / cols, height = (body - 2) / rows
  m.box(0, 5 + body / 2, d / 2 - 1.45, w - 1, body - 1.6, 0.45, 0, tint(c, -0.65), 'wood')
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const x = (j - (cols - 1) / 2) * width, y = (i + 0.5) * height + 6
      if (type === 'console') {
        m.box(x, y, d / 2 - 1.02, width - 0.25, height - 0.1, 0.46, 0, tint(c, -0.25), 'wood')
        for (let k = 0; k < 17; k++) {
          m.box(x + (k - 8) * width / 17, y, d / 2 - 0.45, width / 23, height - 0.15, 0.9, 0, c, 'wood')
        }
      } else {
        m.box(x, y, d / 2 - 0.85, width - 0.24, height - 0.24, 0.9, 0.14, c, 'wood')
        m.box(x, y + 0.6, d / 2 - 0.26, width * 0.23, 0.43, 0.52, 0.17, brass, 'metal')
      }
    }
  }
}

function tv(m, { type }) {
  const mounted = type === 'mounted'
  const y = mounted ? 16 : 18
  m.box(0, y, 0, 57, 32, 1.35, 0.29, m.c, 'metal')
  m.box(0, y, 0.65, 56.2, 31.12, 0.15, 0.07, '#20242a', 'glass')
  m.box(0, y - 15.78, 0.72, 1.18, 0.14, 0.09, 0, '#b6b4b1', 'metal')
  m.box(0, y - 5, -1.1, 34, 18, 1, 0.45, ink, 'metal')
  if (mounted) {
    m.box(0, y - 4, -2.85, 26, 9, 0.8, 0.15, ink, 'metal')
    for (const s of sides) m.box(s * 9, y - 4, -2, 2, 16, 1.2, 0.15, ink, 'metal')
  } else {
    for (const s of sides) {
      for (const t of sides) m.rod([s * 18, 2.5, 0], [s * 21, 0.23, 5.5 * t], 0.37, m.c, 'metal')
    }
  }
}

function lamp(m, { type }) {
  const c = m.c
  if (type === 'pendant') {
    m.disk(0, 31.3, 0, 2.3, 1.4, ink, 'metal')
    m.disk(0, 20.4, 0, 0.13, 22, ink)
    m.disk(0, 10.1, 0, 1.1, 2.8, brass, 'metal')
    m.lathe(0, 0, 0, [[9.7, 0], [10, 0], [9.9, 1.1], [8.8, 4], [6.9, 6.3], [3.8, 8.4], [1.8, 9], [0, 9]], c, 'shade')
    m.disk(0, 0.16, 0, 9.8, 0.18, porcelain, 'shade')
    return
  }
  const floor = type === 'lamp'
  const r = floor ? 8 : 6, y = floor ? 50 : 10, h = floor ? 12 : 8
  if (floor) {
    m.disk(0, 0.4, 0, 5.7, 0.8, ink, 'metal')
    m.disk(0, 1.05, 0, 5.5, 0.57, brass, 'metal', 4.9)
    m.disk(0, 27.5, 0, 0.5, 53, brass, 'metal')
    m.disk(0, 3, 0, 0.9, 4.5, ink, 'metal')
  } else {
    m.lathe(0, 0, 0, [[0, 0], [2.9, 0], [3, 0.5], [3.6, 1.4], [3.9, 4], [3.5, 6.3], [2.4, 7.9], [1.5, 8.5], [1.5, 9.3], [0, 9.3]], linen)
    m.disk(0, 10, 0, 1.1, 1.9, brass, 'metal')
  }
  m.lathe(0, y, 0, [[r, 0], [r * 0.8, h], [r * 0.8 - 0.14, h], [r - 0.14, 0], [r, 0]], c, 'shade')
  m.disk(0, y + 0.3, 0, r * 0.99, 0.08, porcelain, 'shade')
  m.ball(0, y + h * 0.43, 0, 4.6, 5.8, 4.6, porcelain, 'shade')
}

function cat(m) {
  const c = m.c
  m.box(0, 1, 0, 26, 2, 24, 0.8, c, 'cloth')
  const post = (x, z, start, end) => {
    m.disk(x, (start + end) / 2, z, 1.8, end - start, '#ccac7f', 'cloth', 1.8, 16)
    for (let y = start + 1; y < end; y += 1.4) {
      m.disk(x, y, z, 1.84, 0.26, '#b89366', 'cloth', 1.84, 12)
    }
  }
  post(-8.5, -7, 2, 14)
  post(-8.5, 4.6, 2, 14)
  post(6.7, -4, 2, 28.5)
  m.box(-3.7, 14.4, -1, 18.5, 1.7, 18, 0.75, c, 'cloth')
  m.box(-3.7, 21.8, -1, 16.1, 13.6, 16.4, 1.7, c, 'cloth')
  m.rod([-3.7, 21.4, 7.2], [-3.7, 21.4, 7.45], 4.9, tint(c, -0.87), 'cloth', 4.85, 32)
  m.box(0, 29.1, -1, 25.8, 1.8, 18.4, 0.7, c, 'cloth')
  post(-5.3, -3.1, 30, 44)
  post(4.9, -4, 30, 60.5)
  m.disk(-5.3, 44.3, -3.1, 7.7, 1.7, c, 'cloth')
  m.lathe(4.9, 60.1, -4, [[0, 0], [7, 0], [8, 0.8], [8, 4], [7.2, 4.9], [6.3, 4.4], [5.9, 2.5], [0, 2]], c, 'cloth')
  m.disk(10.5, 54.8, -0.7, 0.09, 11, walnut)
  m.ball(10.5, 49, -0.7, 2.8, 2.8, 2.8, rust, 'cloth')
}

// Fiddle-leaf fig with individual curved blades and a raised central vein.
function plant(m) {
  const pot = '#dec7ab'
  m.lathe(0, 0, 0, [[0, 0], [6, 0], [6.6, 0.65], [7.9, 12.7], [8.15, 13], [8.15, 14.5], [7.6, 14.5], [7.4, 13], [0, 12.5]], pot)
  m.disk(0, 13.1, 0, 7.45, 0.4, '#50372b')
  const stems = [
    [[0, 13, 0], [0.9, 33, 1.8], [-1, 55, 0], [0, 63, 0]],
    [[0.4, 26, 1], [5.1, 34, 3.8], [6.3, 44, 4.8]],
    [[0, 36, 1], [-5.8, 40, -3.5], [-6.2, 49, -3.8]],
  ]
  for (const [k, points] of stems.entries()) {
    for (let j = 1; j < points.length; j++) {
      m.rod(points[j - 1], points[j], 1 / (j + k * 0.5), walnut, 'wood', 1 / (j + k * 0.5 + 1))
    }
    const count = k === 0 ? 13 : 8
    const path = new T.CatmullRomCurve3(points.map(p => vector(...p)))
    for (let j = 0; j < count; j++) {
      const ratio = j / (count - 1)
      const start = path.getPoint(0.52 + 0.48 * ratio)
      const angle = j * 2.399 + k * 4.1, lift = 0.23 + 0.73 * ratio
      const length = (k ? 10 : 13) - 2 * ratio
      const { x, y, z } = start
      const g = new T.PlaneGeometry(1, 1, 4, 7)
      const { position, uv } = g.attributes
      for (let i = 0; i < position.count; i++) {
        const a = uv.getX(i) * 2 - 1, t = uv.getY(i)
        const spread = Math.sin(t * Math.PI) ** 0.65 * (1 - 0.18 * Math.sin(t * 3 * Math.PI))
        const height = t * lift + 0.23 * Math.sin(t * Math.PI) - 0.30 * t ** 4
        position.setXYZ(i, a * spread * 3.75, length * height + Math.abs(a) * spread, t * length * (1.13 - lift * 0.5))
      }
      g.computeVertexNormals()
      const color = tint(m.c, [-0.26, -0.08, 0.075, -0.18, 0.025][j % 5])
      m.add(g, x, y, z, color, 'leaf', [0, angle, 0])
      const p = vector().fromBufferAttribute(position, 17)
      m.rod([x, y, z], p.toArray(), 0.11, tint(color, 0.15), 'matte', 0.03, 4)
    }
  }
}

function rug(m) {
  m.box(0, 0.25, 0, 107, 0.5, 84, 0, m.c, 'rug')
  for (const s of sides) {
    for (let i = 0; i < 64; i++) {
      m.box(s * 53.65, 0.16, i * 1.29 - 40.6, 0.7, 0.2, 0.7, 0, tint(m.c, 0.14), 'cloth')
    }
  }
}

function desk(m, { type, flipped, w, d }) {
  const corner = type === 'cornerdesk', sign = flipped ? -1 : 1
  const width = corner ? w : 48, depth = corner ? Math.min(d * 0.46, 25) : 24
  const retWidth = Math.min(w * 0.42, 23), retDepth = d - depth
  const r = Math.min(0.9, width / 22, depth / 11)
  const foot = (x, z) => m.box(x, 14.1, z, r * 1.8, 28.2, r * 1.8, 0.08, ink, 'metal')
  m.box(0, 29, depth / 2, width, 2, depth, r * 0.3, m.c, 'wood')
  for (const s of sides) {
    const x = s * (width / 2 - r * 2.5)
    foot(x, r * 2.5)
    foot(x, depth - r * 2.5)
    m.box(x, 1, depth / 2, r * 1.8, 1.5, depth - r * 3.4, r * 0.09, ink, 'metal')
  }
  m.box(0, 26.4, r * 2.6, width - r * 5, 3.4, r, 0, ink, 'metal')
  if (corner) {
    const xc = sign * (width - retWidth) / 2
    m.box(xc, 29, depth + retDepth / 2, retWidth, 2, retDepth, r * 0.3, m.c, 'wood')
    for (const s of sides) foot(xc + s * (retWidth / 2 - 2.5 * r), d - r * 2.5)
    m.box(xc, 1, d - r * 2.5, retWidth - r * 3.4, 1.5, r * 1.8, r * 0.09, ink, 'metal')
  } else {
    m.box(10.5, 25.6, 13, 18.5, 4.8, 20, 0.21, tint(m.c, -0.13), 'wood')
    m.box(10.5, 25.6, 23, 6, 0.4, 0.6, 0.15, ink, 'metal')
  }
}

function bookshelf(m) {
  const c = m.c
  m.box(0, 36, -6.72, 36, 72, 0.56, 0, tint(c, -0.36), 'wood')
  for (const s of sides) m.box(s * 17.45, 36, 0, 1.1, 72, 14, 0.12, c, 'wood')
  const colors = ['#aea994', '#596654', '#e8d3a6', '#a4513d', '#eadaba', '#4d4040', '#8f9781']
  for (let j = 0; j <= 5; j++) {
    const y = 1.3 + 14 * j
    m.box(0, y, 0, 34, 1.4, 14, 0.12, c, 'wood')
    if (j === 5) break
    const sign = j % 2 ? -1 : 1
    const count = [19, 9, 11, 19, 7][j]
    for (let i = 0; i < count; i++) {
      const h = 8.5 + ((i * 3 + j) % 7) * 0.48
      const x = sign * (-15.79 + i * 1.72)
      m.box(x, y + 0.7 + h / 2, 0, 1.65, h, 8.4, 0, colors[(i + j * 2) % colors.length], 'cloth')
      m.box(x, y + h - 1.1, 4.21, 1.55, 0.22, 0.05, 0, brass)
    }
    if (count < 15) {
      m.lathe(sign * 9, y + 0.7, 0, [[0, 0], [2.4, 0], [3.8, 2.1], [3.6, 4.9], [1.4, 7.3], [1.4, 8.9], [0, 8.9]], j === 2 ? rust : linen)
    }
  }
}

function bench(m) {
  for (const s of sides) {
    for (const t of sides) m.rod([s * 20, 0, t * 7], [s * 18.7, 13.8, t * 5.7], 0.9, walnut, 'wood', 1.3)
  }
  m.box(0, 13, 0, 45, 1.8, 16.6, 0.5, walnut, 'wood')
  m.pad(0, 15.95, 0, 46, 4.1, 17, m.c, null, 9)
  for (const s of sides) m.box(17.6 * s, 16, 0, 1.8, 4.15, 17, 1.4, '#926041', 'cloth')
}

function bike(m) {
  const c = m.c, red = '#d33232', steel = '#8a8b89'
  // Stabilizers and sloping frame.
  for (const s of sides) {
    m.box(0, 1.8, s * 21.5, 23, 2.35, 3.15, 0.62, c, 'metal')
    for (const t of sides) m.disk(t * 10, 0.5, s * 21.5, 1.23, 1, ink)
  }
  m.box(0, 3.3, 0, 3.8, 2.1, 44, 0.49, c, 'metal')
  m.rod([0, 4, 21], [0, 27, -14.5], 1.9, c, 'metal', 2.2)
  m.rod([0, 4, -7], [0, 24, 12], 1.65, c, 'metal', 1.95)
  m.rod([0, 24, 12], [0, 35, 18], 1.08, steel, 'metal')
  m.rod([0, 21, 10], [0, 28, 14.1], 1.85, c, 'metal')
  m.box(0, 35.1, 17, 2, 1.4, 12, 0.42, c, 'metal')
  m.ball(0, 37.1, 19.8, 8.4, 2.8, 7.6, ink, 'cloth')
  m.ball(0, 37.1, 15.2, 4.4, 2.4, 10.2, ink, 'cloth')
  m.disk(0, 24.2, -1.8, 1.16, 3.2, c, 'metal')
  m.disk(0, 26.2, -1.8, 1.5, 1.3, red, 'matte', 1.7)
  // Flywheel and belt drive.
  const axle = (x, y, z, r, width, color) =>
    m.rod([x - width / 2, y, z], [x + width / 2, y, z], r, color, 'metal', r, 40)
  axle(0, 14.5, -16, 10.8, 2.4, c)
  axle(0, 14.5, -16, 9.72, 2.63, red)
  axle(0, 14.5, -16, 9.18, 2.85, ink)
  axle(0, 14.5, -16, 2.5, 4.2, steel)
  m.rod([2.4, 14.5, -16], [2.4, 12.5, 4.4], 1.5, c, 'metal', 2.5)
  axle(0, 12.5, 4.4, 4.45, 5.8, c)
  for (const s of sides) {
    m.rod([s * 2.3, 14.5, -16], [s * 1.8, 28, -13], 0.98, c, 'metal', 1.4)
    m.rod([s * 3.1, 12.5, 4.4], [s * 3.1, 12.5 + 5.3 * s, 4.4 + 2.35 * s], 0.62, ink, 'metal')
    m.box(4.9 * s, 12.5 + 5.3 * s, 4.4 + 2.35 * s, 3.8, 1.04, 3.7, 0.32, ink)
    m.box(4.9 * s, 12.9 + 5.3 * s, 4.4 + 2.35 * s, 2.5, 0.52, 1.45, 0.14, red)
  }
  m.rod([0, 27, -13], [0, 39, -16], 1.25, steel, 'metal')
  m.rod([0, 38.9, -16], [0, 40, -26], 0.86, c, 'metal')
  m.rod([0, 40, -26], [0, 46, -26.5], 0.9, c, 'metal')
  m.rod([-8.3, 39, -16], [8.3, 39, -16], 0.82, ink)
  for (const s of sides) {
    m.rod([8.3 * s, 39, -16], [8.3 * s, 43.4, -22], 0.93, ink)
    m.rod([8.3 * s, 43.4, -22], [5 * s, 44.2, -22.6], 0.93, ink)
  }
  m.box(0, 47.4, -26.2, 20.4, 11.95, 1.24, 0.54, c, 'metal', [-0.39, 0, 0])
  m.box(0, 47.66, -25.55, 19.5, 11, 0.16, 0.07, '#171d25', 'glass', [-0.39, 0, 0])
}

function weights(m) {
  const c = m.c, red = '#b82a27'
  m.box(0, 4, 0, 19, 1.8, 1.8, 0.36, c, 'metal')
  for (const s of sides) {
    m.box(s * 10.6, 1, 0, 2.4, 2, 22.7, 0.47, c, 'metal')
    m.rod([10.6 * s, 1, 0], [7 * s, 15.5, 0], 1.5, c, 'metal', 1.55, 6)
    m.box(7 * s, 15.7, 0, 3, 1.25, 21, 0.21, c, 'metal')
    const z = s * 5.8
    m.box(0, 16.7, z, 26, 1.3, 10.7, 0.55, tint(c, -0.32), 'metal')
    m.rod([-10, 20.2, z], [10, 20.2, z], 0.74, '#999791', 'metal')
    for (const t of sides) {
      for (let i = 0; i < 6; i++) {
        const r = 3.4 + Math.sin(i / 5 * Math.PI) * 0.79
        const x = (3.3 + 1.19 * i) * t
        m.rod([x, 20.2, z], [x + t, 20.2, z], r, i === 0 ? red : c, 'metal', r, 16)
      }
      m.rod([10.5 * t, 20.2, z], [11.6 * t, 20.2, z], 2.68, red, 'metal', 2.55, 16)
      m.rod([11.6 * t, 20.2, z], [12 * t, 20.2, z], 2.1, ink, 'metal', 2.1, 16)
    }
  }
}

function gymbench(m) {
  for (const s of sides) {
    m.box(0, 1.3, 21 * s, 18, 2.6, 2.4, 0.38, ink, 'metal')
    m.rod([0, 1.6, 21 * s], [0, 13.6, 15 * s], 1.6, ink, 'metal', 1.65, 6)
  }
  m.box(0, 13.35, 0, 3.5, 3.3, 45, 0.3, ink, 'metal')
  m.box(0, 16.4, -9.45, 12.4, 3.2, 35.1, 0.94, m.c, 'cloth')
  m.box(0, 16.4, 18, 13.2, 3.2, 18, 0.94, m.c, 'cloth')
  m.rod([-3.4, 13.5, 8.5], [3.4, 13.5, 8.5], 0.79, '#c53626', 'metal')
}

function bistro(m) {
  m.lathe(0, 0, 0, [[0, 0], [7.9, 0], [8.4, 0.32], [8.2, 0.74], [3, 1.45],
    [1.65, 2], [1.22, 3.1], [1.22, 24.4], [1.6, 25.6], [4.5, 26.9], [0, 26.9]], tint(m.c, -0.15), 'metal')
  m.lathe(0, 0, 0, [[0, 26.8], [12.4, 26.8], [12.85, 26.97], [13, 27.5], [12.9, 27.9], [12.4, 28], [0, 28]], m.c, 'metal')
}

function patiochair(m) {
  const c = m.c
  for (const s of sides) {
    const x = 7.8 * s
    m.rod([x, 0.27, 8.5], [x, 17.2, -6.9], 0.47, c, 'metal')
    m.rod([x * 0.91, 0.27, -7.6], [x * 0.91, 17.2, 8.5], 0.47, c, 'metal')
    m.rod([x, 17, -6.85], [x, 31.6, -9.6], 0.47, c, 'metal')
    m.rod([x, 17.1, -7.1], [x, 17.1, 9], 0.45, c, 'metal')
    m.rod([x, 8.7, 0.8], [x + s * 0.61, 8.7, 0.8], 0.33, '#918b78', 'metal')
  }
  m.rod([-7.8, 3.1, 5.94], [7.8, 3.1, 5.94], 0.39, c, 'metal')
  m.rod([-7.1, 3.1, -4.92], [7.1, 3.1, -4.92], 0.39, c, 'metal')
  for (let j = 0; j < 6; j++) m.box(0, 17.85, -5.4 + j * 2.75, 18, 0.53, 2.3, 0.22, c, 'metal')
  for (let j = 0; j < 3; j++) m.box(0, 24.4 + j * 3.14, -7.74 - j * 0.59, 18, 2.55, 0.52, 0.21, c, 'metal', [-0.18, 0, 0])
}

function planter(m) {
  const trough = new RoundedBoxGeometry(30.7, 10.7, 10.6, 1, 0.44)
  const p = trough.attributes.position
  for (let i = 0; i < p.count; i++) {
    const inset = (5.35 - p.getY(i)) / 10.7
    p.setX(i, p.getX(i) * (1 - 0.08 * inset))
    p.setZ(i, p.getZ(i) * (1 - 0.23 * inset))
  }
  trough.computeVertexNormals()
  m.add(trough, 0, 5.35, 0, tint(m.c, -0.07))
  m.box(0, 10.6, 0, 32, 2.25, 12, 0.36, m.c)
  m.box(0, 11.67, 0, 30.4, 0.19, 10.4, 0.09, '#564137')
  // Rosettes of narrow leaves, spreading from three crowns inside the trough.
  const greens = ['#7d9652', '#456b40', '#628143', '#526a34', '#88a15f']
  for (let j = 0; j < 3; j++) {
    for (let k = 0; k < 17; k++) {
      const g = new T.PlaneGeometry(1, 1, 2, 6)
      const { position, uv } = g.attributes
      const height = (13.5 - 0.36 * k) * (j === 1 ? 1 : 0.87)
      for (let i = 0; i < position.count; i++) {
        const v = uv.getY(i), u = uv.getX(i) * 2 - 1
        const spread = Math.sin(Math.PI * v) ** 0.65
        const rise = height * v - (k / 16) * 4.1 * v ** 3
        position.setXYZ(i, 1.45 * spread * u, rise + Math.abs(u) * 0.45 * spread, v ** 1.5 * (1 + k * 0.3))
      }
      g.computeVertexNormals()
      m.add(g, (j - 1) * 9.5, 11.54, 0, greens[(k + j) % greens.length], 'leaf', [0, k * 2.4 + j, 0])
    }
  }
}

function bins(m) {
  const lid = tint(m.c, -0.49)
  for (let j = 0; j < 3; j++) {
    const y = j * 12
    m.box(0, y + 5.43, 0, 28.6, 10.86, 17.8, 0.95, m.c)
    m.box(0, y + 11.2, 0, 30, 1.6, 19, 0.53, lid)
    for (const s of sides) {
      m.box(s * 14.57, y + 10, 0, 0.85, 2.9, 6.5, 0.33, ink)
      m.box(9.4 * s, y + 5.6, 8.97, 0.73, 9.5, 0.56, 0.19, m.c)
    }
    m.box(0, y + 6.3, 8.93, 7.7, 3.4, 0.22, 0.1, lid)
    m.box(0, y + 6.3, 9.05, 6.96, 2.65, 0.1, 0, linen)
  }
}

function laundry(m, { type, color }) {
  const c = color || '#f6f6f2', chrome = '#b8bfc0', rubber = '#383e40'
  const washing = type === 'washer'
  for (const s of sides) {
    for (const t of sides) m.disk(11.5 * s, 0.5, 11.4 * t - 1, 0.94, 1, rubber)
  }
  m.box(0, 19.5, -1, 27, 37.2, 27, 0.57, c)
  m.box(0, 38, -1, 26.7, 0.4, 26.8, 0.1, chrome)
  m.box(0, 38.58, -1, 27, 0.84, 27, 0.28, c)
  m.box(0, 34.8, 12.49, 26.8, 6.3, 0.24, 0.11, chrome)
  m.box(0, 34.87, 12.62, 26.8, 6.01, 0.41, 0.2, c)
  const disc = (x, y, z, r, d, finish) => m.rod([x, y, z], [x, y, z + d], r, finish, 'metal', r, 40)
  // Chrome bezel, recessed gasket and smoked convex window.
  disc(0, 18.3, 12.44, 10.9, 0.52, rubber)
  disc(0, 18.3, 12.95, 10.72, 0.72, washing ? chrome : c)
  disc(0, 18.3, 13.65, 9.45, 0.25, rubber)
  disc(0, 18.3, 13.86, 8.57, 0.16, '#757e82')
  m.ball(0, 18.3, 13.9, 16.3, 16.3, 1.2, washing ? '#273139' : '#414a50', 'glass')
  m.box(washing ? 9.86 : -9.86, 18.3, 13.7, 0.67, 4.1, 0.48, 0.23, chrome, 'metal')
  if (washing) {
    m.box(-8.65, 34.93, 12.83, 8.38, 4.6, 0.19, 0.09, chrome)
    m.box(-8.65, 34.93, 12.96, 8, 4.22, 0.2, 0.09, c)
    m.box(-8.65, 33.68, 13.08, 5.75, 0.72, 0.13, 0.06, '#91989a')
    m.box(9.25, 4.43, 12.51, 5.28, 4.39, 0.14, 0.06, chrome)
    m.box(9.25, 4.43, 12.6, 4.84, 3.97, 0.13, 0.06, c)
  } else {
    for (let j = 0; j < 4; j++) m.box(-7.8, 3.4 + j * 0.61, 12.53, 8.8, 0.28, 0.13, 0.06, '#888c89')
  }
  disc(0, 34.96, 12.8, 2.08, 0.26, rubber)
  disc(0, 34.96, 13.03, 1.85, 0.88, chrome)
  m.box(0, 36.26, 13.94, 0.16, 0.89, 0.14, 0.04, ink)
  m.box(8.33, 35.15, 12.85, 8.47, 2.71, 0.21, 0.1, rubber, 'glass')
  for (let i = 0; i < 4; i++) m.box(5.29 + 2 * i, 33, 12.88, 1.28, 0.49, 0.2, 0.09, chrome, 'metal')
}

const builders = {
  round: breakfast,
  washer: laundry, dryer: laundry,
  bistro, patiochair, planter, bins,
  sofa, swivel, coffee, side, dining, chair, bed, bench, cat, plant, rug, desk,
  cornerdesk: desk, nightstand: cabinet, console: cabinet, dresser: cabinet,
  lamp, tablelamp: lamp, pendant: lamp, bookshelf, tv, mounted: tv, bike, weights, gymbench,
  custom: m => m.box(0, 0, 0, 1, 1, 1, 0.013, m.c),
}

export function buildFurniture(item) {
  const model = new Assembly(item.color)
  builders[item.type](model, item)
  return model.build(item)
}
