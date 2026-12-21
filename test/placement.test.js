import test from 'node:test'
import assert from 'node:assert/strict'
import { conflicts, constrain, nearestWall } from '../src/placement.js'
import { preset, presets } from '../src/catalog.js'

const item = { id: 'a', name: 'Cabinet', type: 'custom', w: 20, d: 20, h: 30, lift: 0,
  floor: 1, x: 180, z: 130, angle: 0 }
const other = { ...item, id: 'b', name: 'End table' }
const sofa = { ...item, type: 'sofa', w: 115, d: 64.375, h: 41 }
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' ≈ ' + b)

test('clamps rotated bounds, including extended sleeper, without mutating the input', () => {
  const a = Object.freeze({ ...sofa, angle: 90, open: true, x: 490, z: 217 })
  const { x, z } = constrain(a)
  close(x, 495 - 95.625 + 64.375 / 2)
  close(z, 217 - 115 / 2)
  close(constrain({ ...item, x: -1, angle: 45 }).x, Math.sqrt(200))
  close(constrain({ ...item, type: 'coffee', x: -1, angle: 45 }).x, 10)
})

test('first-floor entry notch permits sliding past both edges and diagonal placements', () => {
  close(constrain({ ...item, x: 50, z: 20 }).z, 51)
  close(constrain({ ...item, x: 127, z: 20 }).x, 130)
  close(constrain({ ...item, x: 130, z: 50, angle: 45 }).z, 50)
  close(constrain({ ...item, x: 50, z: 20, floor: 2 }).z, 20)
  const inGap = { ...sofa, x: 115, z: 50, angle: 180, flipped: true }
  close(constrain(inGap).z, 50)
  assert.ok(constrain({ ...inGap, flipped: false }).z > 70)
})

test('reports architectural obstacles, including the corner fireplace, separately by floor', () => {
  assert.deepEqual(conflicts({ ...item, x: 20, z: 61 }, []), ['Fireplace'])
  assert.deepEqual(conflicts({ ...item, x: 40, z: 80 }, []), [])
  assert.deepEqual(conflicts({ ...item, x: 200, z: 20 }, []), ['Stairs'])
  assert.deepEqual(conflicts({ ...item, x: 345, z: 125 }, []), ['Pantry','Water heater'])
  assert.deepEqual(conflicts({ ...item, x: 225, z: 53, floor:2 }, []), ['Primary hall closet'])
  assert.deepEqual(conflicts({ ...item, x: 343, z: 165, w:29, d:27 }, []), [])
  assert.deepEqual(conflicts({ ...item, x: 225, floor: 2 }, []), [])
  assert.deepEqual(conflicts({ ...item, x: 250, floor: 2 }, []), ['Closet shelves'])
  assert.deepEqual(conflicts({ ...item, x: 191, floor: 2 }, []), ['Wall'])
  assert.deepEqual(conflicts({ ...item, x: 345, z: 125, floor: 2 }, []), [])
  assert.ok(conflicts({ ...item, w: 550 }, []).includes('Outside floor'))
})

test('chair fits next to folded chaise, but not after opening or flipping', () => {
  const chair = { ...other, x: 151, z: 152, name: 'Chair' }
  assert.deepEqual(conflicts(sofa, [sofa, chair]), [])
  assert.deepEqual(conflicts({ ...sofa, open: true }, [sofa, chair]), ['Chair'])
  assert.deepEqual(conflicts({ ...sofa, flipped: true }, [chair]), ['Chair'])
  const rotated = { ...sofa, angle: 90 }
  assert.deepEqual(conflicts(rotated, [{ ...chair, x: 202, z: 101 }]), ['Chair'])
})

test('mirrored corner desk keeps its open center accessible', () => {
  const desk = { ...item, type: 'cornerdesk', w: 60, d: 60 }
  const side = { ...other, x: 198, z: 148 }
  assert.deepEqual(conflicts(desk, [side]), ['End table'])
  assert.deepEqual(conflicts({ ...desk, flipped: true }, [side]), [])
})

test('allows rugs, tabletop lamps, other floors and tangency but flags penetration', () => {
  assert.deepEqual(conflicts(item, [item, { ...other, type: 'rug' }, { ...other, floor: 2 },
    { ...other, x: 200 }, { ...other, type: 'tablelamp', lift: 30 }]), [])
  assert.deepEqual(conflicts(item, [{ ...other, lift: 29 }]), ['End table'])
  assert.deepEqual(conflicts(item, [{ ...other, x: 198, z: 148, type: 'swivel' }]), [])
  assert.deepEqual(conflicts(item, [{ ...other, x: 198, z: 148 }]), ['End table'])
  assert.deepEqual(conflicts(item, [{ ...other, x: 204, angle: 45 }]), ['End table'])
})

test('wall mounting accounts for screen width, depth, orientation, floor and windows', () => {
  const tv = { ...item, type: 'mounted', lift: 36, w: 57, d: 4, h: 32 }
  assert.deepEqual(nearestWall({ ...tv, z: 190 }), { x: 180, z: 214.75, angle: 180 })
  assert.deepEqual(nearestWall({ ...tv, x: 303 }), { x: 321.75, z: 132.5, angle: 270 })
  assert.deepEqual(nearestWall({ ...tv, x: 270, z: 150, floor: 2 }), { x: 266.25, z: 150, angle: 90 })
  assert.deepEqual(nearestWall({ ...tv, x: 60, z: 50 }), { x: 78.5, z: 43.25, angle: 0 })
  assert.deepEqual(conflicts({ ...tv, ...nearestWall({ ...tv, x: 303 }) }, []), [])
})

test('outdoor pieces stay on one terrace, clear of steps, porch and planting beds', () => {
  const table = { ...item, floor: 3, type: 'bistro', x: -66, z: 0, angle: 45 }
  assert.deepEqual(constrain(table), { x: -56, z: 10 })
  assert.deepEqual(constrain({ ...table, x: 55, z: 86 }), { x: -10, z: 86 })
  assert.deepEqual(constrain({ ...table, x: 192, z: 40 }), { x: 192, z: 104 })
  assert.deepEqual(constrain({ ...table, x: 260, z: 222 }), { x: 203, z: 207 })
  assert.deepEqual(conflicts({ ...table, x: 80, z: 20 }, []), ['Outside floor'])
  assert.deepEqual(conflicts({ ...table, x: 192, z: 150, h: 115 }, []), [])
  assert.deepEqual(nearestWall(table), { x: -56, z: 10, angle: 45 })
})

test('outdoors prioritizes a large enough terrace when only one can fit a piece', () => {
  const planter = { ...item, floor: 3, type: 'planter', x: 180, z: 200, w: 64 }
  assert.deepEqual(constrain(planter), { x: -32, z: 94 })
  const long = { ...planter, x: -40, z: 20, w: 110, angle: 90 }
  close(constrain(long).x, 166)
  close(constrain(long).z, 149)
  const large = { ...planter, w: 104 }
  assert.deepEqual(conflicts({ ...large, ...constrain(large) }, []), ['Outside floor'])
})

test('garage has independent boundaries, rear and side cupboards, and no TV snap', () => {
  const bins = { ...item, floor: 4, type: 'bins', angle: 90, w: 30, x: 430, z: 218 }
  assert.deepEqual(nearestWall(bins), { x: 206, z: 201, angle: 90 })
  assert.deepEqual(conflicts({ ...bins, x: 52, z: 22 }, []), ['Rear cupboards'])
  assert.deepEqual(conflicts({ ...bins, x: 15, z: 105 }, []), ['Side cupboards'])
  assert.deepEqual(conflicts({ ...bins, x: 15, z: 195 }, []), [])
  assert.deepEqual(conflicts({ ...bins, x: 30, z: 37 }, []), [])
  assert.deepEqual(conflicts(bins, []), ['Outside floor'])
})

test('starter layouts have no overlapping furniture or fixture warnings', () => {
  presets.forEach(({ name }, index) => {
    const layout = preset(index)
    for (const piece of layout) {
      assert.deepEqual(conflicts(piece, layout), [], name + ' / ' + piece.name)
    }
  })
})

test('hosting faces the TV beside the hearth and keeps the window and traffic routes open', () => {
  const furniture = preset().filter(p=>p.floor===1)
  const find = type => furniture.find(p=>p.type===type)
  const tv=find('mounted'), consoleTable=find('console'), couch=find('sofa')
  assert.equal(couch.angle,180)
  assert.equal(tv.angle,0)
  assert.equal(consoleTable.x,tv.x)
  assert.ok(consoleTable.x-consoleTable.w/2>=50 && consoleTable.x+consoleTable.w/2<=120)
  assert.ok(Math.abs(couch.x-tv.x)<tv.w/2)
  assert.equal(furniture.filter(p=>p.type==='chair' && p.x<324).length,6)
  const extended=furniture.map(p=>p===couch?{...p,open:true}:p)
  assert.deepEqual(conflicts(extended.find(p=>p.type==='sofa'),extended),['Coffee table'])

  // Use virtual boxes to check clear floor area in inches. Flat rugs are walkable.
  for (const [x,z,w,d] of [
    [141,48,36,90],    // inside the entry
    [271,77,296,36],   // across the stairs and coat closet into the kitchen
    [473,166,40,90],   // patio slider
    [8,165,16,81],     // along the picture window
  ]) assert.deepEqual(conflicts({...item,x,z,w,d,h:60,id:'aisle'},extended),[])
  const atWindow=furniture.filter(p=>p.x<40 && p.z>=125)
  assert.ok(atWindow.some(p=>p.type==='side'))
  assert.ok(atWindow.every(p=>p.h+p.lift<=32))
})
