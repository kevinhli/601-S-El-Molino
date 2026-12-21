import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { parseLayout, preset } from '../src/catalog.js'
import { buildFurniture } from '../src/furniture.js'
import { adjacentWallMount, conflicts, fireplaceMount, isFireplaceMount, nearestWall } from '../src/placement.js'

const home = preset()
const tv = home.find(i => i.type === 'mounted' && i.floor === 1)

test('a mantel comparison survives save and returns to the TV stand wall', () => {
  const above = { ...tv, ...fireplaceMount(tv) }
  assert.equal(isFireplaceMount(tv), false)
  assert.equal(isFireplaceMount(above), true)
  assert.equal(above.lift + above.h / 2, 70)
  assert.deepEqual(conflicts(above, home), [])
  const [saved] = parseLayout(JSON.stringify({ version: 1, items: [above] }))
  assert.equal(isFireplaceMount(saved), true)
  assert.deepEqual({ ...above, ...adjacentWallMount(above) }, tv)
  assert.equal(nearestWall(above).angle, 0)
})

test('the angled TV model fits across the diagonal and the bracket touches its face', () => {
  const item = { ...tv, w: 68, h: 40, d: 6 }
  const target = fireplaceMount(item)
  const model = buildFurniture(item)
  model.rotation.y = target.angle * Math.PI / 180
  model.position.set(target.x, target.lift, target.z)
  model.updateMatrixWorld()
  const v = new Vector3()
  let gap = Infinity
  for (const mesh of model.children) {
    const vertices = mesh.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      v.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld)
      gap = Math.min(gap, (v.x + v.z - 91) / Math.SQRT2)
      assert.ok(v.x >= 0 && v.z >= 41 && v.y > 45.25 && v.y <= 96)
    }
  }
  assert.ok(Math.abs(gap) < 0.001)
})

test('comparison rejects oversized screens and warns on manually lowering the TV through the shelf', () => {
  for (const changes of [{ w: 71 }, { h: 43 }, { floor: 2 }, { type: 'tv' }]) {
    assert.equal(fireplaceMount({ ...tv, ...changes }), null)
  }
  assert.equal(adjacentWallMount({ ...tv, w: 70.5 }), null)
  assert.deepEqual(conflicts({ ...tv, ...fireplaceMount(tv), lift: 40 }, []), ['Fireplace'])
})
