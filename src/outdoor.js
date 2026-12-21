import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Two separate site-plan details at the same scale as the indoor floors.
// Both furniture areas are at Y=0. The porch door is six risers above that.
const TAUPE = 0xab9784, STUCCO = 0xf0e3d2, TRIM = 0xfffaf0, CAP = 0x67594e
const IRON = 0x323332, BRASS = 0xc6924e, SOIL = 0x654834
const PI = Math.PI
const up = new THREE.Vector3(0, 1, 0)

export function buildOutdoor() {
  const group = new THREE.Group()
  group.name = 'Front porch and rear patio'
  let seed = 4601
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const pick = a => a[Math.floor(random() * a.length)]
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.1
  })
  const layers = []
  function layer(active, draw) {
    const batch = new Map()
    function add(geo, x, y, z, color, material = solid) {
      const g = (geo.index ? geo.toNonIndexed() : geo).translate(x, y, z)
      const rgb = new Float32Array(g.attributes.position.count * 3)
      const c = new THREE.Color(color)
      for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i)
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
      if (!batch.has(material)) batch.set(material, [])
      batch.get(material).push(g)
    }
    function box(x, y, z, w, h, d, color, material) {
      add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, color, material)
    }
    function rod(a, b, radius, color, tip = radius) {
      const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
      const g = new THREE.CylinderGeometry(tip, radius, dir.length(), 8)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()))
      add(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, color)
    }
    draw({ add, box, rod })
    const part = new THREE.Group()
    for (const [material, list] of batch) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material)
      mesh.castShadow = mesh.receiveShadow = material !== glass
      part.add(mesh)
      for (const geometry of list) geometry.dispose()
    }
    group.add(part)
    layers.push({ part, active })
  }

  layer(() => true, ({ box }) => {
    const tile = [0xad593b, 0xb96547, 0xbb6347, 0xca7152, 0xb1674d, 0xc97b58]
    function terrace(x, z, w, d, y = 0) {
      box(x + w / 2, -38, z + d / 2, w, y + 37, d, TAUPE)
      const nx = Math.round(w / 11), nz = Math.round(d / 11)
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          box(x + (ix + 0.5) * w / nx, y - 1.01, z + (iz + 0.5) * d / nz,
            w / nx - 0.24, 1.01, d / nz - 0.24, pick(tile))
        }
      }
    }
    function tread(x, z, w, d, i, alongX) {
      const top = (alongX ? i + 1 : i - 5) * 6
      box(x, -38, z, w, top + 36, d, 0xa45338)
      box(x, top - 2, z, w, 2, d, pick(tile))
      box(x - (alongX ? w / 2 - 0.5 : 0), top, z - (alongX ? 0 : d / 2 - 0.5),
        alongX ? 1 : w, 0.08, alongX ? d : 1, 0xd99374)
      for (let j = 1; j < 5; j++) {
        box(x + (alongX ? 0 : (j / 5 - 0.5) * w), top, z + (alongX ? (j / 5 - 0.5) * d : 0),
          alongX ? w : 0.28, 0.1, alongX ? 0.28 : d, 0x955942)
      }
    }
    terrace(-66, 0, 66, 104)
    terrace(60, 0, 60, 58, 36)
    terrace(156, 94, 57, 123)
    terrace(156, 0, 57, 34, -30)
    for (let i = 0; i < 6; i++) {
      tread(5 + i * 10, 29, 10, 58, i, true)
      tread(184.5, 39 + i * 10, 57, 10, i, false)
    }
    box(245, -22, 108.5, 54, 2, 217, SOIL)
    box(245, -38, 108.5, 54, 16, 217, TAUPE)
    box(-33, -38, 108, 66, 40, 8, SOIL)
  })

  layer((_, mode) => mode !== 'low', ({ rod, box }) => {
    // Black metal handrails, with returns around both ends of the upper landings.
    for (let i = 0; i <= 16; i++) {
      const x = 3 + i * 7, y = Math.min(36, 0.6 * x + 4)
      rod([x, y - 6, 1], [x, y + 34, 1], i % 8 === 0 ? 1 : 0.55, IRON)
    }
    rod([1, 38.6, 1], [54, 70, 1], 1.1, IRON)
    rod([54, 70, 1], [120, 70, 1], 1.1, IRON)
    rod([1, 8.6, 1], [54, 40, 1], 0.65, IRON)
    rod([54, 40, 1], [120, 40, 1], 0.65, IRON)
    rod([158, 3, 34], [158, 33, 94], 1.2, IRON)
    for (const z of [34, 94]) rod([158, -32, z], [158, z === 34 ? 3 : 33, z], 0.85, IRON)
    for (let i = 0; i <= 18; i++) {
      const z = i * 104 / 18
      box(-67, -2, z, 1, 39, 1, IRON)
      rod([-67, 37, z], [-67, 40, z], 1, IRON, 0.01)
    }
    for (const y of [4, 33]) box(-67, y, 52, 1.6, 1.5, 105, IRON)
  })

  function variants(visible, draw) {
    for (const full of [true, false]) {
      layer((eye, mode) => (mode === 'full' || (mode === 'auto' && visible(eye))) === full,
        primitives => draw(primitives, full))
    }
  }
  variants(eye => eye.x < 0.08, ({ box, rod }, full) => {
    const h = full ? 96 : 4
    box(122.5, -38, 29, 5, 74 + h, 58, 0xb47c63)
    box(122.5, 36 + h, 29, 5, 0.5, 58, CAP)
    box(119.5, 36, 20, 2, 1, 37, TAUPE)
    if (!full) return
    for (let row = 0; row < 32; row++) {
      for (let z = -4 * (row % 2); z < 58; z += 8) {
        const z0 = Math.max(0, z), z1 = Math.min(58, z + 8)
        box(119.6, 36 + row * 3, (z0 + z1) / 2, 1, 2.66, z1 - z0 - 0.3,
          pick([0x9d5442, 0x934b3a, 0xad6750, 0x985a48]))
      }
    }
    box(118.5, 36, 20, 1.7, 82, 39, TRIM)
    box(117, 36, 20, 2, 80, 35, IRON)
    for (const z of [12, 28]) {
      for (const [y, height] of [[41, 26], [73, 30], [106, 7]]) {
        box(116, y, z, 1, height, 13, 0x202122)
        box(115.6, y + 1.3, z, 1, height - 2.6, 10.5, 0x424342)
      }
    }
    box(115.4, 69, 34, 1, 8, 2.5, BRASS)
    rod([115, 72, 34], [113, 72, 34], 1.3, BRASS)
    box(117, 90, 48, 5, 5, 5, IRON)
    box(113, 87, 48, 6, 12, 6, 0xffdb99)
    for (const y of [86, 99]) box(113, y, 48, 8, 1, 8, IRON)
    for (const z of [45, 51]) box(110, 87, z, 0.65, 12, 0.65, IRON)
  })

  variants(eye => eye.z < 0.08, ({ box }, full) => {
    for (let i = 0; i <= 6; i++) {
      const h = full ? 132 : Math.min(36, 6 * (i + 1)) + 5
      const x = i === 6 ? 92.5 : 5 + 10 * i, width = i === 6 ? 65 : 10
      box(x, -38, 60.5, width, h + 38, 5, STUCCO)
      box(x, h, 60.5, width, 0.55, 5, CAP)
    }
  })

  variants(eye => eye.x > -0.08, ({ box }, full) => {
    const h = full ? 96 : 4
    box(153.5, -38, 108.5, 5, 38, 217, STUCCO)
    for (const [z, length] of [[15.5, 31], [105.5, 53], [211, 12]]) {
      box(153.5, 0, z, 5, h, length, STUCCO)
      box(153.5, h, z, 5, 0.4, length, CAP)
    }
    for (const [z, w, base] of [[55, 48, 40], [168.5, 73, 0]]) {
      if (!full) {
        box(153.5, 0, z, 5, 4, w, TRIM)
        box(153.5, 4, z, 2, 0.55, w, IRON)
        continue
      }
      if (base) box(153.5, 0, z, 5, base, w, STUCCO)
      box(153.5, 82, z, 5, 14, w, STUCCO)
      box(153.5, 96, z, 5, 0.4, w, CAP)
      box(153.5, base, z, 0.75, 82 - base, w, 0xb3c9ce, glass)
      for (const edge of [-w / 2, 0, w / 2]) box(153.5, base, z + edge, 3, 82 - base, 2, IRON)
      for (const y of [base, 80]) box(153.5, y, z, 3.5, 2, w, IRON)
      if (!base) box(155.5, 31, z + 2, 2, 10, 1.4, IRON)
    }
  })
  variants(eye => eye.x < 0.08, ({ box }, full) => {
    const h = full ? 37 : 4
    box(215.5, -38, 108.5, 5, h + 38, 217, STUCCO)
    box(215.5, h, 108.5, 6, 1.5, 217, TRIM)
  })
  variants(eye => eye.z < 0.08, ({ box }, full) => {
    const h = full ? 37 : 4
    box(184.5, -38, 219.5, 67, 38 + h, 5, STUCCO)
    box(184.5, h, 219.5, 67, 1.5, 6, TRIM)
  })

  // Seeded boxwood and olive foliage in one instanced draw.
  const leaves = []
  function foliage(x, y, z, w, h, d, count, colors) {
    for (let i = 0; i < count; i++) {
      const az = random() * 2 * PI, v = random() * 2 - 1
      const r = Math.sqrt(1 - v * v), k = Math.cbrt(random())
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(random() * PI, az, v))
      m.scale(new THREE.Vector3(2 + random(), 1 + random(), 2 + random() * 2))
      m.setPosition(x + w * k * r * Math.cos(az), y + h * k * v, z + d * k * r * Math.sin(az))
      leaves.push([m, new THREE.Color(pick(colors)).multiplyScalar(0.8 + v * 0.27)])
    }
  }
  layer(() => true, ({ rod, box }) => {
    const greens = [0x577a46, 0x718d4e, 0x4f713d, 0x5e8448, 0x8a9b59]
    const sage = [0x8f9f6d, 0x657f59, 0x6e8a63, 0xa1b486, 0x58734a]
    for (let i = 0; i < 6; i++) {
      const z = 18 + i * 36, y = 29 + random() * 12
      rod([249, -20, z], [248, y, z], 2.5, 0x7a5535, 1.3)
      for (let j = 0; j < 4; j++) {
        const a = j * PI / 2 + random()
        const x1 = 248 + 9 * Math.cos(a), z1 = z + 8 * Math.sin(a)
        rod([248, y - 23, z], [x1, y, z1], 1.3, 0x755031, 0.55)
        foliage(x1, y + (j % 2) * 8, z1, 10, 14, 10, 115, i % 2 ? greens : sage)
      }
    }
    box(233, -20, 108.5, 13, 16, 212, 0x4d6734)
    for (let i = 0; i < 15; i++) foliage(232, -5, 8 + i * 14.3, 10, 11, 8, 125, greens)
    box(-33, 2, 109, 62, 20, 9, 0x436137)
    for (let i = 0; i < 6; i++) foliage(-60 + i * 10.8, 16, 109, 6, 11, 5, 105, greens)
  })
  const plants = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshStandardMaterial({ roughness: 0.96, flatShading: true }), leaves.length)
  leaves.forEach(([matrix, color], i) => {
    plants.setMatrixAt(i, matrix)
    plants.setColorAt(i, color)
  })
  plants.castShadow = plants.receiveShadow = true
  group.add(plants)
  function update(eye, mode = 'auto') {
    for (const { part, active } of layers) part.visible = active(eye, mode)
  }
  update({ x: -0.4, z: 0.52 })
  return { group, update }
}
