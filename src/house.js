import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Architectural dimensions are inches. X runs from the picture window to the patio,
// Z from the staircase wall to the opposite party wall. Y=0 is finished floor level.
const PI = Math.PI
const WHITE = 0xfffdf7, PLASTER = 0xf5efe5, CAP = 0x625951, LINE = 0xbfb4a3
const OAK = 0xb08050, CHERRY = 0x884e32, EDGE = 0xab6945, DARK = 0x332c27
const STEEL = 0xa9b1b2, BLACK = 0x252627, BRASS = 0xc7a063

function randomSeries(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function texture(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'), width, height)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

// Render planks, grain, grout and contact shadows once, in plan coordinates.
function floorMap(upstairs) {
  const rand = randomSeries(upstairs ? 41 : 212)
  return texture(2048, 1024, (ctx, width, height) => {
    ctx.scale(4, 4)
    ctx.fillStyle = upstairs ? '#a68a68' : '#906443'
    ctx.fillRect(0, 0, width / 4, height / 4)
    const boards = upstairs
      ? ['#c9ad91', '#c7ac90', '#bfa488', '#d1b59b', '#c6a989', '#cdb498']
      : ['#ae7749', '#bc8456', '#bf895e', '#b67c4f', '#bb885e', '#c69166', '#b77e50']
    const depth = upstairs ? 7 : 3.5
    for (let z = 0; z < 220; z += depth) {
      for (let x = -rand() * 74; x < 500;) {
        const length = 40 + rand() * 52
        ctx.fillStyle = boards[Math.floor(rand() * boards.length)]
        ctx.fillRect(x, z, length - 0.15, depth - 0.14)
        const knot = rand() * length
        const bend = rand() * 0.6
        for (let i = 0; i < 14; i++) {
          const y = z + 0.3 + rand() * (depth - 0.9)
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.bezierCurveTo(x + knot, y - bend, x + knot, y + bend, x + length, y)
          ctx.strokeStyle = rand() < 0.55 ? '#552a1317' : '#fff4d922'
          ctx.lineWidth = 0.05 + rand() * 0.26
          ctx.stroke()
        }
        x += length
      }
    }
    function tile(x, z, w, d, size, palette) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, z, w, d)
      ctx.clip()
      ctx.fillStyle = '#9e8970'
      ctx.fillRect(x, z, w, d)
      ctx.translate(x + w / 2, z + d / 2)
      ctx.rotate(Math.PI / 4)
      const radius = Math.hypot(w, d) / 2
      for (let i = -radius; i < radius; i += size) {
        for (let j = -radius; j < radius; j += size) {
          ctx.fillStyle = palette[Math.floor(rand() * palette.length)]
          ctx.fillRect(i, j, size - 0.28, size - 0.28)
        }
      }
      ctx.restore()
    }
    const marble = ['#ece6dc', '#e8e4dc', '#edeae5', '#eee8dd']
    if (upstairs) {
      tile(0, 0, 189, 64, 12, marble)
      tile(380, 0, 115, 64, 12, marble)
    } else {
      const kitchenTile = ['#dabfa1', '#d7b596', '#d3b697', '#debea2']
      tile(360, 0, 135, 217, 14, kitchenTile)
      tile(328, 145, 30, 68, 14, kitchenTile)
      tile(297, 0, 66, 54, 12, marble)
    }
    const contacts = upstairs ? [
      [0, 0, 40, 62], [41, 0, 60, 20], [0, 62, 74, 4], [134, 62, 55, 4],
      [189, 108, 75, 4], [244, 112, 20, 105], [189, 108, 4, 36], [189, 176, 4, 41],
      [189, 0, 108, 41], [340, 0, 40, 62],
      [380, 0, 32, 62], [413, 0, 43, 20], [380, 107, 26, 110], [455, 62, 40, 4]
    ] : [
      [0, 0, 120, 41], [162, 0, 135, 41], [297, 0, 4, 54], [359, 0, 4, 54],
      [297, 50, 19, 4], [344, 50, 19, 4], [305, 4, 11, 20],
      [324, 104, 36, 41], [324, 145, 4, 72], [324, 213, 36, 4],
      [364, 0, 30, 57], [364, 0, 131, 25], [470, 25, 25, 94]
    ]
    ctx.shadowColor = '#331f114d'
    ctx.fillStyle = '#48321f'
    for (const blur of [16, 42]) {
      ctx.shadowBlur = blur
      for (const r of [[-8, 0, 8, 217], [495, 0, 8, 217], [0, -8, 495, 8], [0, 217, 495, 8], ...contacts]) {
        ctx.fillRect(...r)
      }
    }
  })
}

function graniteMap() {
  const rand = randomSeries(699)
  const map = texture(256, 256, (ctx, width, height) => {
    ctx.fillStyle = '#45413d'
    ctx.fillRect(0, 0, width, height)
    const colors = ['#221e1c', '#92887e', '#272527', '#c2b7a4', '#5a5349']
    for (let i = 0; i < 15000; i++) {
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)]
      ctx.globalAlpha = rand() * 0.55
      ctx.fillRect(rand() * width, rand() * height, 1 + rand() * 2, rand() * 3)
    }
  })
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

export function buildHouse(floor) {
  const upstairs = floor === 2
  const group = new THREE.Group()
  group.name = upstairs ? 'Second floor' : 'First floor'
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.14
  })
  const floorMat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: floorMap(upstairs), roughness: 0.8
  })
  const stone = new THREE.MeshStandardMaterial({
    vertexColors: true, map: graniteMap(), roughness: 0.38
  })
  const views = []
  const batches = new Map()
  let layer = group
  let frame = new THREE.Matrix4()

  // Model each fixture in a local frame, facing its positive Z direction.
  function at(x, z, angle, draw) {
    const old = frame
    frame = old.clone().multiply(new THREE.Matrix4().makeRotationY(angle).setPosition(x, 0, z))
    draw()
    frame = old
  }
  function add(geometry, x, y, z, color, material = solid) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.translate(x, y, z).applyMatrix4(frame)
    const pos = g.attributes.position
    const rgb = new Float32Array(pos.count * 3)
    const c = new THREE.Color(color)
    for (let i = 0; i < pos.count; i++) {
      c.toArray(rgb, 3 * i)
      if (material === solid && pos.getY(i) >= 0 && pos.getY(i) < 34) {
        const occlusion = 0.73 + 0.27 * pos.getY(i) / 34
        for (let j = i * 3; j < i * 3 + 3; j++) rgb[j] *= occlusion
      }
      if (material === floorMat) g.attributes.uv.setXY(i, pos.getX(i) / 512, 1 - pos.getZ(i) / 256)
      if (material === stone) g.attributes.uv.setXY(i, pos.getX(i) / 30, pos.getZ(i) / 30)
    }
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
    if (!batches.has(layer)) batches.set(layer, new Map())
    const materials = batches.get(layer)
    if (!materials.has(material)) materials.set(material, [])
    materials.get(material).push(g)
  }
  // All boxes are specified by horizontal center and bottom elevation.
  function box(x, y, z, w, h, d, color, material) {
    if (w > 0 && h > 0 && d > 0) add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, color, material)
  }
  function oval(x, y, z, w, h, d, color, top = 1) {
    add(new THREE.CylinderGeometry(top, 1, h, 24).scale(w / 2, 1, d / 2), x, y + h / 2, z, color)
  }
  function pitched(x, y, z, w, h, d, angle, color) {
    add(new THREE.BoxGeometry(w, h, d).rotateZ(angle), x, y, z, color)
  }
  function view(active, draw) {
    layer = new THREE.Group()
    group.add(layer)
    views.push({ layer, active })
    draw()
    layer = group
  }

  function floorPiece(x, z, w, d) {
    add(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), x + w / 2, 0, z + d / 2, 0xffffff, floorMat)
  }
  function slab(x, z, w, d) {
    box(x + w / 2, -6, z + d / 2, w, 5.9, d, 0xe1d9ce)
    box(x + w / 2, -7, z + d / 2, w, 1, d, CAP)
  }
  if (upstairs) {
    for (const draw of [floorPiece, slab]) {
      const p = draw === slab ? 5 : 0
      draw(-p, -p, 191 + p, 41 + p)
      draw(297, -p, 198 + p, 41 + p)
      draw(-p, 41, 495 + 2 * p, 176 + p)
    }
  } else {
    slab(-5, 36, 120, 186)
    slab(115, -5, 385, 227)
    floorPiece(0, 41, 120, 176)
    floorPiece(120, 0, 375, 217)
    box(360, 0, 79, 1, 0.3, 50, BRASS)
  }

  function door(x, w, h) {
    box(x, 0, 0, w, h, 1.8, 0xf2eae0)
    for (const side of [-1, 1]) {
      for (const [y, height] of [[5, 25], [36, h - 41]]) {
        box(x, y, side, w - 8, height, 0.4, LINE)
        box(x, y + 1, side * 1.18, w - 10, height - 2, 0.5, WHITE)
      }
      box(x + w / 2 - 4, 34, side * 1.4, 2.2, 5, 1.2, DARK)
      box(x + w / 2 - 5, 36, side * 2.2, 4, 0.7, 1.5, BRASS)
    }
  }

  // Wall opening tuple = [start, end, sill, kind]. Local Z points indoors.
  function wall(x, z, yaw, length, openings = [], outside = false) {
    const depth = outside ? 5 : 4
    function create(height) {
      function span(start, end, y = 0, top = height) {
        const w = end - start, mid = (end + start) / 2
        box(mid, y, 0, w, top - y, depth, PLASTER)
        if (y === 0) {
          box(mid, 0, 0, w, 4, depth + 1.3, WHITE)
          box(mid, 4, 0, w, 0.5, depth + 0.8, WHITE)
        }
        if (top === height) {
          if (height > 70) {
            box(mid, height - 4, 0, w, 3.8, depth + 2, WHITE)
            box(mid, height - 2, 0, w, 1.8, depth + 3.5, WHITE)
          }
          box(mid, height - 0.25, 0, w, 0.45, depth + 0.1, CAP)
        }
      }
      let cursor = 0
      for (const [start, end, sill, kind] of openings) {
        const w = end - start, mid = (start + end) / 2
        span(cursor, start)
        cursor = end
        const window = kind === 'glass' || kind === 'slider' || kind === 'frosted'
        if (height < 10 && window) {
          // Preserve the window and patio-door positions even in a plan view.
          box(mid, 0, 0, w, height, depth, WHITE)
          box(mid, height, 0, w, 0.3, 2.5, 0x96b6c4)
          box(mid, height, 0, 1, 0.4, depth, WHITE)
          continue
        }
        if (sill >= height) {
          span(start, end)
          continue
        }
        if (sill > 0) span(start, end, 0, sill)
        if (height > 82) span(start, end, 82, height)
        const head = Math.min(82, height)
        if (height < 10) {
          box(mid, 0, 0, w, 0.45, depth, LINE)
          continue
        }
        for (const px of [start, end]) box(px, sill, 0, 2.25, head - sill, depth + 1.6, WHITE)
        if (head < height) box(mid, head - 1, 0, w + 2, 2, depth + 1.6, WHITE)
        if (kind === 'door') door(mid, w - 1.9, head)
        if (window) {
          const trim = kind === 'slider' || x < 0 ? BLACK : WHITE
          box(mid, sill, 0, w, head - sill, 0.45, 0xbad8e4, glass)
          for (const px of [start + 1, end - 1]) box(px, sill, 0, 1.4, head - sill, 2.8, trim)
          box(mid, sill, 0, w + 3, 1.6, depth + 1, trim)
          box(mid, head - 1.4, 0, w, 1.4, 2, trim)
          if (kind === 'frosted') {
            box(mid, sill + 1.6, 0, w - 3, 43, 0.5, 0xd6e0d7)
            box(mid, sill + 44, 0, w, 1.6, 2, trim)
          } else if (kind === 'glass' && x < 0) {
            box(mid, sill + 30, 0, w, 1.5, 2, trim)
            box(mid, sill + 30, 0, 1.5, head - sill - 30, 2, trim)
          } else box(mid, sill, 0, 1.75, head - sill, 2, trim)
          if (kind === 'slider') box(mid + 2, 32, 1.5, 0.85, 9, 1.5, DARK)
        }
      }
      span(cursor, length)
    }
    at(x, z, yaw, () => {
      const near = eye => outside && -Math.sin(yaw) * eye.x - Math.cos(yaw) * eye.z > 0.06
      view((eye, mode) => mode === 'low' || (mode === 'auto' && near(eye)), () => create(5))
      view((eye, mode) => mode === 'auto' && !near(eye), () => create(outside ? 82 : 42))
      view((_, mode) => mode === 'full', () => create(96))
    })
  }
  wall(-5, upstairs ? -2.5 : 38.5, 0, upstairs ? 505 : 120, [], true)
  wall(500, 219.5, PI, 505, [], true)
  if (upstairs) {
    wall(-2.5, 217, PI / 2, 217, [[12, 93, 10, 'glass'], [165, 209, 21, 'frosted']], true)
    wall(497.5, 0, -PI / 2, 217, [[9, 52, 44, 'glass'], [124, 205, 23, 'glass']], true)
  } else {
    wall(-2.5, 217, PI / 2, 176, [[11, 92, 6, 'glass']], true)
    wall(117.5, 41, PI / 2, 41, [[2, 38, 0, 'door']], true)
    wall(115, -2.5, 0, 385, [], true)
    wall(497.5, 0, -PI / 2, 217, [[31, 79, 40, 'glass'], [132, 205, 0, 'slider']], true)
  }

  function fireplace(h) {
    const z = upstairs ? 66 : 41
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.lineTo(50, 0)
    shape.lineTo(0, -50)
    shape.closePath()
    const wedge = depth => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).rotateX(-PI / 2)
    add(wedge(h), 0, 0, z, PLASTER)
    add(wedge(0.4), 0, h, z, CAP)
    if (upstairs || h < 10) return
    at(25, z + 25, PI / 4, () => {
      box(0, 0, 3, 60, 5, 12, 0x8f6044)
      for (let i = 0; i < 6; i++) box(-25 + i * 10, 5, 3, 9.8, 1, 12, 0x655f55)
      box(0, 3, 0, 55, 40, 2, 0xc6b29d)
      box(0, 3, 1, 38, 30, 2, BLACK)
      box(0, 5, 2, 34, 25, 0.3, 0x171614)
      for (const side of [-1, 1]) {
        box(side * 23.5, 3, 2, 8, 38, 5, WHITE)
        box(side * 23.5, 36, 3, 9, 4, 5, PLASTER)
        box(side * 11, 5, 3, 1, 6, 1, DARK)
      }
      for (let i = 0; i < 3; i++) pitched(0, 7 + i * 2, 3, 26 - i * 4, 2, 2, (i - 1) * 0.08, 0x6f4429)
      box(0, 34, 2, 39, 9, 3, PLASTER)
      box(0, 40, 3, 56, 3, 6, WHITE)
      box(0, 43, 3, 59, 2.25, 9, 0x5c3928)
    })
  }
  for (const [mode, height] of [['low', 5], ['auto', upstairs ? 42 : 58], ['full', 96]]) {
    // Keep a wall behind the entire screen when the surrounding walls cut away.
    view((_, current, mantelTV) => (!upstairs && mantelTV ? 'full' : current) === mode, () => fireplace(height))
  }

  function stairs() {
    const rise = 103 / 15, run = 9, y0 = upstairs ? -103 : 0
    for (let i = upstairs ? 3 : 0; i < 15; i++) {
      const x = 162 + run * (i + 0.5), h = (i + 1) * rise
      box(x, y0, 20.5, run, h - 1.1, 40.9, WHITE)
      box(x - 0.45, y0 + h - 1.1, 20.5, run + 0.9, 1.1, 41, 0x955931)
      box(x - 4.9, y0 + h, 20.5, 0.9, 0.08, 41, 0x5f402d)
      // Center runner wraps the riser, leaving the wood ends exposed.
      box(x - 0.6, y0 + h, 20.5, run + 1, 0.28, 29, 0xbeae8a)
      box(x - 5.1, y0 + h - rise, 20.5, 0.4, rise, 29, 0xa69473)
      box(x - 4.8, y0 + h + 0.28, 20.5, 0.8, 0.03, 29, 0x98835b)
    }
    if (upstairs) {
      box(244, 0, 39, 106, 36, 4, WHITE)
      box(244, 36, 39, 106, 1.5, 4.5, PLASTER)
      pitched(272, 16, 36, 61, 2.4, 2.6, Math.atan2(rise, run), 0x6d4129)
      view((eye, mode) => mode === 'full' || (mode === 'auto' && eye.z >= -0.06), () => {
        for (const x of [202, 228, 254, 280, 306, 332]) {
          box(x, 5, 0.6, 24, 24, 1, WHITE)
          box(x, 6.2, 1, 21.5, 21.5, 0.6, PLASTER)
        }
        box(265, 32, 0.8, 150, 1.6, 1.6, WHITE)
      })
      return
    }
    // Concealed double doors and tall coat closet integrated into white paneling.
    const slope = Math.atan2(rise, run)
    function panel(x, y, w, h) {
      box(x, y, 41.4, w, h, 0.6, 0xd4cbbf)
      box(x, y + 0.6, 41.8, w - 1.2, h - 1.2, 0.55, WHITE)
      box(x, y + 1.8, 42.1, w - 3.6, h - 3.6, 0.3, PLASTER)
    }
    panel(181, 5, 14, 8)
    panel(200, 5, 16, 20)
    for (const h of [5, 75, 96]) {
      view((_, mode) => h === (mode === 'low' ? 5 : mode === 'auto' ? 75 : 96), () => {
        box(254, 0, 40, 86, h, 2, WHITE)
        box(254, h, 40, 86, 0.3, 2, CAP)
        if (h < 10) return
        for (const x of [222, 243]) {
          box(x, 4, 41.1, 21, 36, 0.25, LINE)
          box(x, 4.3, 41.25, 20.4, 35.4, 0.2, PLASTER)
          panel(x, 6, 17, 30)
        }
        panel(232.5, 43, 37, 26)
        box(275, 3, 41.1, 39, 68, 0.25, LINE)
        box(275, 3.4, 41.25, 38.2, 67.2, 0.2, WHITE)
        panel(275, 6, 33, 30)
        panel(275, 43, 33, 26)
        if (h > 80) for (const x of [232.5, 275]) panel(x, 74, 35, 18)
      })
    }
    box(229.5, 0, 41, 135, 4, 1.5, WHITE)
    for (let i = 0; i <= 10; i++) {
      const x = 164 + i * run / 2
      const y = (x - 162) * rise / run
      const w = i % 10 === 0 ? 3 : 1.3
      box(x, y, 39, w, 36, w, 0x805334)
    }
    pitched(186.5, 36 + 24.5 * rise / run, 39, 61, 2.5, 3, slope, 0x6d4129)
    view((eye, mode) => mode === 'full' || (mode === 'auto' && eye.z >= -0.06), () => {
      box(141, 34, 1, 42, 2, 2, WHITE)
      box(141, 6, 0.6, 32, 22, 1, WHITE)
      box(141, 7, 1, 30, 20, 0.6, PLASTER)
      for (const x of [173, 193, 213]) {
        const base = (x - 162) * rise / run
        for (const y of [10, 29]) pitched(x, base + y, 0.7, 21, 1.3, 1.2, slope, WHITE)
        for (const dir of [-1, 1]) box(x + dir * 8, base + 10 + dir * 8 * rise / run, 0.7, 1.3, 19, 1.2, WHITE)
      }
      pitched(191, 35 + 29 * rise / run, 1, 73, 2, 2, slope, WHITE)
    })
  }
  stairs()

  function cabinetFace(x, y, z, w, h, handle = 0, color = CHERRY) {
    const trim = color === CHERRY ? EDGE : color === 0x6d3625 ? 0x854936 : WHITE
    box(x, y, z, w - 0.25, h - 0.25, 0.85, color)
    for (const s of [-1, 1]) {
      box(x + s * (w / 2 - 1), y + 0.25, z + 0.5, 1.55, h - 0.5, 0.4, trim)
      box(x, y + h / 2 + s * (h / 2 - 1.1) - 0.75, z + 0.5, w - 3.5, 1.5, 0.4, trim)
    }
    if (handle === 0) box(x, y + h / 2, z + 1.1, 5.5, 0.6, 1, DARK)
    else box(x + handle * (w / 2 - 2), y + h * 0.62, z + 1.1, 0.6, 5, 1, DARK)
  }
  function tap(x, y, z) {
    oval(x, y, z, 1.4, 8, 1.4, STEEL)
    box(x, y + 7, z + 3, 1.2, 1.1, 7, STEEL)
    for (const dx of [-3, 3]) oval(x + dx, y, z, 1.25, 2, 1.25, STEEL)
  }
  function kitchen() {
    // Refrigerated storage, range, dishwasher and wraparound counters.
    at(379, 25, 0, () => {
      box(0, 0, 14, 30, 71, 28, 0x9fa6a6)
      box(0, 3, 29, 30, 43, 2, STEEL)
      box(0, 47, 29, 30, 24, 2, STEEL)
      box(0, 46, 29, 30, 1, 2, BLACK)
      box(6, 50, 30.3, 10, 16, 0.6, BLACK)
      box(6, 51, 30.7, 8, 10, 0.3, CAP)
      box(6, 50, 30.8, 9, 1, 1.6, STEEL)
    })
    function base(length) {
      box(length / 2, 0, 11, length, 4, 22, DARK)
      box(length / 2, 4, 11.6, length, 30, 23.2, CHERRY)
      box(length / 2, 34, 12.5, length, 2, 25, 0xffffff, stone)
    }
    function cabinet(x, width) {
      cabinetFace(x, 27, 23.5, width, 7)
      for (const s of [-1, 1]) cabinetFace(x + s * width / 4, 4, 23.5, width / 2, 23, -s)
    }
    at(363, 0, 0, () => {
      base(132)
      cabinet(38, 18)
      cabinet(92.5, 31)
      box(62, 5, 24, 30, 29, 2, STEEL)
      box(62, 8, 25.1, 26, 18, 0.3, BLACK)
      box(62, 23, 26, 27, 1.25, 2, STEEL)
      box(62, 36, 12.5, 30, 0.5, 25, BLACK)
      for (const dx of [-7, 7]) {
        for (const dz of [-5.6, 5.6]) {
          oval(62 + dx, 36.5, 12.5 + dz, 9, 0.45, 9, STEEL)
          oval(62 + dx, 36.96, 12.5 + dz, 8, 0.4, 8, DARK)
        }
      }
      for (let i = 0; i < 5; i++) box(52 + i * 5, 29, 26, 2, 2, 1, BLACK)
      view((eye, mode) => mode === 'full' || (mode === 'auto' && eye.z >= -0.06), () => {
        box(66, 55, 6, 132, 26, 12, CHERRY)
        for (let i = 0; i < 7; i++) cabinetFace(9.5 + i * 18.8, 55, 12, 18.8, 26, i % 2 ? -1 : 1)
        box(62, 54, 10, 32, 3, 20, STEEL)
        box(62, 57, 13, 31, 16, 4, STEEL)
        box(60, 59, 15.1, 23, 12, 0.4, BLACK)
        box(74, 59, 15.5, 1, 12, 1, DARK)
      })
    })
    at(495, 25, -PI / 2, () => {
      base(94)
      cabinet(6, 12)
      cabinet(30, 36)
      cabinet(83, 22)
      box(60, 4, 24, 24, 30, 1.5, STEEL)
      box(60, 30, 25, 19, 1, 1.5, BLACK)
      box(30, 36, 13, 33, 0.5, 18, 0xd5d9d7)
      for (const dx of [-7.8, 7.8]) {
        box(30 + dx, 36.55, 13, 14.6, 0.1, 16, STEEL)
        oval(30 + dx, 36.7, 13, 3.25, 0.1, 3.25, CAP)
      }
      tap(30, 36, 2.5)
    })
  }

  function vanity(x, width, primary) {
    const tint = primary ? 0x6d3625 : 0xf0e2c7
    box(x, 1, 9, width - 2, 5, 17, DARK)
    box(x, 5, 9.25, width, 28, 18.5, tint)
    const leaves = width > 50 ? 4 : 2
    for (let i = 0; i < leaves; i++) {
      cabinetFace(x + ((i + 0.5) / leaves - 0.5) * width, 5, 19, width / leaves, 28, i % 2 ? -1 : 1, tint)
    }
    box(x, 33, 10.5, width, 2, 21, primary ? 0xa79077 : 0xcebb9d)
    oval(x, 35, 11, 17, 0.75, 13, WHITE)
    oval(x, 35.8, 11, 14, 0.1, 10, 0xd9e1e0)
    oval(x, 35.9, 10, 1.7, 0.1, 1.7, STEEL)
    tap(x, 35, 3)
    view((eye, mode) => mode === 'full' || (mode === 'auto' && eye.z >= -0.06), () => {
      if (primary) {
        add(new THREE.CylinderGeometry(17, 17, 1, 36).rotateX(PI / 2), x, 58, 1, BLACK)
        add(new THREE.CylinderGeometry(16, 16, 0.25, 36).rotateX(PI / 2), x, 58, 1.6, 0xbdcdce)
      } else {
        box(x, 40, 0.8, 28, 34, 1, 0x674231)
        box(x, 41, 1.35, 26, 32, 0.2, 0xc1d1d3)
      }
      for (const s of [-1, 1]) {
        const lamp = x + s * (width / 2 - 3)
        box(lamp, 61, 2, 2, 4, 4, BRASS)
        oval(lamp, 56, 4, 5, 6, 5, primary ? DARK : WHITE, 0.78)
      }
    })
  }
  function toilet(x) {
    box(x, 3, 5, 17, 26, 8, WHITE)
    box(x, 29, 5, 18, 1.4, 9, WHITE)
    oval(x, 30.45, 5, 1.7, 0.3, 1.7, STEEL)
    oval(x, 0, 17, 11, 10, 15, WHITE)
    oval(x, 7, 18, 11, 9, 15, WHITE, 1.44)
    oval(x, 16, 18, 16, 1, 22, LINE)
    oval(x, 17, 18, 16.4, 1, 22.5, WHITE)
  }

  function bathrooms() {
    wall(0, 64, 0, 189, [[74, 134, 0, 'open']])
    wall(191, 0, -PI / 2, 62)
    wall(146, 0, -PI / 2, 31)
    wall(380, 64, 0, 115, [[39, 75, 0, 'open']])
    wall(378, 0, -PI / 2, 62)
    vanity(71, 60, true)
    vanity(434.5, 43, false)
    toilet(168)
    toilet(474)
    // Bedroom two has the tub and curtain. The primary has a glass enclosure.
    box(396, 0, 31, 32, 18, 62, WHITE)
    box(396, 18, 31, 26, 0.1, 56, 0xd5dedc)
    box(396, 18.1, 31, 23, 0.1, 52, 0xe5edeb)
    oval(396, 18.25, 10, 2.75, 0.3, 2.75, STEEL)
    tap(396, 18, 2)
    box(20, 0, 31, 40, 3, 62, 0xe9dfcf)
    box(20, 3, 31, 36, 0.2, 58, 0xd9cebf)
    oval(20, 3.2, 31, 3, 0.25, 3, STEEL)
    box(20, 3, 8, 39, 17, 16, 0xe4d4bf)
    box(20, 20, 8.5, 39, 1.5, 17, WHITE)
    view((_, mode) => mode !== 'low', () => {
      box(39.5, 3, 31, 0.5, 71, 62, 0xb8d4d9, glass)
      for (const z of [1, 31, 61]) box(39.5, 3, z, 1, 71, 1, STEEL)
      box(39.5, 74, 31, 1, 1, 62, STEEL)
      box(40.5, 33, 34, 1, 12, 1, STEEL)
      for (const [x, z, side] of [[396, 1.5, 1], [20, 60.5, -1]]) {
        oval(x, 39, z, 1, 35, 1, STEEL)
        box(x, 73, z + side * 3.5, 1, 1, 8, STEEL)
        oval(x, 72, z + side * 7, 6, 1.4, 6, STEEL)
      }
      box(411, 74, 31, 1, 1, 62, STEEL)
      for (let i = 0; i < 7; i++) {
        const x = 410 - i % 2
        oval(x, 17, 2 + i * 1.4, 3, 56, 2.3, i % 2 ? 0x8c8580 : 0xa79e95)
      }
    })
  }

  function closets(h) {
    // Walk-in wardrobe: open oak hanging bays either side of white shelving.
    box(252, 0, 164.5, 16, 4, 105, DARK)
    for (const z of [113, 147, 182, 216]) box(252, 0, z, 16, h, 1.5, OAK)
    for (let y = 4; y < h; y += 14) box(252, y, 164.5, 16, 1.25, 34, WHITE)
    if (h > 10) {
      box(252, 5.25, 164.5, 14, 10, 24, 0xcdb19a)
      box(244.8, 11, 164.5, 0.5, 1.6, 7, DARK)
      for (let i = 0; i < 3; i++) box(252, 19.5 + i * 3, 164.5, 13, 2.9, 18, i === 1 ? 0xb6bcb0 : PLASTER)
      const fabrics = [0x899b95, 0x9f6e58, 0xfff8ef, 0x4f5961, 0xd0aa89, 0x848785]
      for (const z of [130, 199]) {
        box(259, 4, z, 1, h - 4, 33, 0x987045)
        box(252, 4, z, 16, 1.25, 33, OAK)
        const bar = Math.min(h - 2, 68)
        box(252, bar, z, 1.25, 1.25, 33, BRASS)
        if (h > 70) box(252, 73, z, 16, 1.25, 33, OAK)
        for (let i = 0; i < 6; i++) {
          const length = Math.min(bar - 9, 29 + (i % 3) * 2)
          const center = z + i * 3.7 - 9
          box(252, bar - 4, center, 0.6, 4, 0.6, BRASS)
          box(252, bar - 4 - length, center, 14, length, 3.2, fabrics[i])
          box(252, bar - 4, center, 7, 1, 2.4, fabrics[i])
        }
      }
    }
    // Open upper-landing linen shelves face the top of the stair flight.
    box(358, 0, 60, 36, h, 4, PLASTER)
    box(358, h, 60, 36, 0.3, 4, CAP)
    box(374.5, 0, 29, 3, h, 58, WHITE)
    box(358, 0, 29, 36, 2, 58, 0xdab895)
    for (let y = 11; y < h; y += 13) box(358, y, 29, 30, 1.2, 57, WHITE)
    if (h > 10) at(341, 15, -PI / 2, () => door(0, 28, Math.min(81, h)))
    // Both bedroom reach-ins have gold-trimmed mirrored sliding panels.
    box(393, 0, 162, 25, h, 110, 0xe2d8c9)
    box(224.5, 0, 53, 71, h, 24, 0xe2d8c9)
    if (h > 10) {
      function mirror(width) {
        for (const side of [-1, 1]) {
          box(side * width / 2, 0, -0.55, width, h, 0.9, BRASS)
          box(side * width / 2, 1.3, -0.05, width - 2.5, h - 2.6, 0.3, 0xbacaca)
          box(side * 2, h / 2 - 4, 0.4, 0.8, 8, 0.8, BRASS)
        }
      }
      at(406, 162, PI / 2, () => mirror(54))
      at(224.5, 66, 0, () => mirror(35.5))
    }
  }
  function laundry(h) {
    box(326, 0, 160.5, 4, h, 113, PLASTER)
    box(326, h, 160.5, 4, 0.3, 113, CAP)
    for (const z of [143, 215]) {
      box(344, 0, z, 32, h, 4, PLASTER)
      box(344, h, z, 32, 0.3, 4, CAP)
    }
    // Narrow pantry faces the short hall. The adjacent louvered bay contains
    // the water heater, not another section of usable storage.
    box(338.5, 0, 122.5, 1, h, 37, PLASTER)
    box(349.5, 0, 106, 21, h, 4, PLASTER)
    box(332, 0, 127, 10, h, 28, 0xb4b4a1)
    for (let y = 3; y < h; y += 12) box(333, y, 111, 10, 1, 12, WHITE)
    box(349.5, 0, 124, 21, 1, 33, LINE)
    const tank = Math.min(h, 56)
    oval(349, 1, 124, 18, tank, 18, 0xeeeae3)
    for (const y of [9, 30, 52]) {
      if (y < h) oval(349, y, 124, 18.3, 1.25, 18.3, STEEL)
    }
    if (h <= 10) return
    for (const x of [344, 354]) oval(x, tank + 1, 124, 0.8, 8, 0.8, 0xb46e41)
    oval(349, tank + 1, 124, 3, Math.max(h - tank, 5), 3, STEEL)
    at(360, 124.5, PI / 2, () => {
      cabinetFace(0, 1, -0.7, 34, h - 2, -1, PLASTER)
      for (let y = 6; y < h - 6; y += 2.2) box(0, y, 0.1, 27, 1.6, 0.5, WHITE)
    })
    // Leave the appliance space clear, including the wire rack at actual height.
    for (const z of [147, 211]) box(359, 0, z, 2, h, 4, WHITE)
    if (h > 70) box(359, 81, 179, 2, h - 81, 68, WHITE)
    for (const z of [158, 162]) {
      box(329, 32, z, 2, 3, 2, STEEL)
      oval(330, 35, z, 1.5, 0.75, 1.5, z === 158 ? 0xbf653e : 0x578399)
    }
    box(329, 28, 189, 1, 5, 3, WHITE)
    oval(331, 0, 201, 4, 7, 4, STEEL)
    for (let z = 154; z <= 204; z += 2) box(334, 65, z, 12, 0.38, 0.35, WHITE)
    for (const x of [329, 339]) box(x, 64, 179, 0.6, 1.2, 50, WHITE)
    for (const z of [157, 201]) {
      box(328, 31, z, 1.1, 34, 1.2, STEEL)
      pitched(334, 60, z, 14, 0.8, 0.8, PI / 5, WHITE)
    }
    box(324, 0, 160.5, 1.2, 4.25, 113, WHITE)
  }
  if (upstairs) {
    bathrooms()
    wall(191, 108, -PI / 2, 109, [[36, 68, 0, 'open']])
    wall(193, 110, 0, 67)
    wall(262, 108, -PI / 2, 109)
    wall(382, 107, -PI / 2, 110)
    for (const [mode, h] of [['low', 5], ['auto', 41], ['full', 84]]) {
      view((_, current) => current === mode, () => closets(h))
    }
  } else {
    kitchen()
    wall(299, 0, -PI / 2, 50)
    wall(361, 0, -PI / 2, 50)
    wall(297, 52, 0, 66, [[19, 47, 0, 'open']])
    toilet(311)
    oval(349, 27, 10, 10, 7, 11, STEEL, 1.7)
    oval(349, 34, 10, 15.5, 0.25, 17, 0x807870)
    oval(349, 34.3, 10, 2, 0.2, 2, STEEL)
    tap(349, 34, 2)
    view((eye, mode) => mode === 'full' || (mode === 'auto' && eye.z >= -0.06), () => {
      box(349, 45, 1, 20, 28, 1, BRASS)
      box(349, 46, 1.6, 18, 26, 0.3, 0xbdcdce)
    })
    for (const [mode, h] of [['low', 5], ['auto', 42], ['full', 96]]) {
      view((_, current) => current === mode, () => laundry(h))
    }
  }

  // Batch all the independently modeled detail by material and visibility.
  for (const [target, materials] of batches) {
    for (const [material, parts] of materials) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material)
      mesh.castShadow = material !== glass && material !== floorMat
      mesh.receiveShadow = material !== glass
      target.add(mesh)
      for (const part of parts) part.dispose()
    }
  }
  batches.clear()
  function update(eye, mode = 'auto', mantelTV = false) {
    for (const view of views) view.layer.visible = view.active(eye, mode, mantelTV)
  }
  update({ x: -0.4, z: 0.52 })
  return { group, update }
}
