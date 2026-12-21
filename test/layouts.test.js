import test from 'node:test'
import assert from 'node:assert/strict'
import { preset, makeItem, parseLayout, guestSwap } from '../src/catalog.js'
import { livingPlans, livingPreview } from '../src/living.js'
import { conflicts } from '../src/placement.js'

const spot=(x,z,w,d,floor=1)=>makeItem('custom',floor,x,z,0,{w,d,h:64})
const roundTrip=items=>parseLayout(JSON.stringify({version:1,items}))

test('all living rooms preserve the rest of each furnished home, circulation and sleeper space',()=>{
  for(const index of [0,1,2,3]){
    const home=preset(index)
    const original=structuredClone(home)
    for(const plan of livingPlans){
      const {items,added,issues}=livingPreview(home,plan)
      assert.deepEqual(added,[])
      assert.deepEqual(issues,[],plan.name)
      assert.deepEqual(home,original,'Preview left the original intact')
      assert.deepEqual(items.filter(p=>p.floor!==1||p.x>=185),home.filter(p=>p.floor!==1||p.x>=185))
      const sofa=items.find(p=>p.type==='sofa')
      assert.deepEqual(conflicts({...sofa,open:true},items),['Coffee table'])
      const extended=items.map(p=>p===sofa?{...sofa,open:true}:p)
      for(const area of [spot(141,48,36,90),spot(271,77,296,36),spot(473,166,40,90),spot(8,165,16,81)]){
        assert.deepEqual(conflicts(area,items),[],plan.name)
        assert.deepEqual(conflicts(area,extended),[],plan.name+' with sleeper open')
      }
      const next=roundTrip(items)
      assert.equal(next.length,home.length)
      for(const item of next)assert.deepEqual(conflicts(item,next),[],item.name)
    }
  }
})

test('the guest room fits a slim full bed and leaves the mirrored closet accessible',()=>{
  for(const index of [1,2]){
    const items=preset(index)
    assert.equal(items.filter(i=>i.type==='bed').length,2)
    assert.deepEqual(conflicts(spot(421,162,30,110,2),items),[])
    assert.deepEqual(conflicts(spot(437,86,36,40,2),items),[])
    assert.deepEqual(conflicts(spot(397,86,34,40,2),items),[])
  }
})

test('twin guest room adds six inches of closet space and swaps just the three bedside pieces',()=>{
  const items=roundTrip(preset(3))
  const bed=items.find(i=>i.name==='Twin bed')
  assert.equal(bed.w,42)
  assert.deepEqual(conflicts(spot(424,162,36,110,2),items),[])
  assert.equal(items.find(i=>i.type==='bike').floor,1)
  const full=guestSwap(items,bed)
  assert.equal(full.filter((i,j)=>i!==items[j]).length,3)
  assert.equal(full.find(i=>i.id===bed.id).name,'Full bed')
  const back=guestSwap(full,full.find(i=>i.id===bed.id))
  assert.deepEqual(back,items)
  for(const i of full)assert.deepEqual(conflicts(i,full),[])
  bed.x--
  assert.equal(guestSwap(items,bed),undefined)
})

test('weights retain their floor position while hidden and the bike has 24 inches around it',()=>{
  const items=roundTrip(preset(2))
  const weights=items.find(i=>i.type==='weights')
  const bench=items.find(i=>i.type==='gymbench')
  const bike=items.find(i=>i.type==='bike')
  const clearance=spot(bike.x,bike.z,bike.w+48,bike.d+48)
  assert.equal(bike.floor,1)
  assert.equal(weights.stowed,'1-0')
  assert.deepEqual(conflicts(spot(weights.x,weights.z,4,4),items),[])
  assert.deepEqual(conflicts(clearance,items.filter(i=>i!==bike)),[])
  delete weights.stowed
  Object.assign(bench,{x:222,z:156,angle:0})
  assert.deepEqual(conflicts(spot(weights.x,weights.z,4,4),items),[weights.name])
  assert.deepEqual(conflicts(clearance,items.filter(i=>i!==bike)),[])
  for(const i of items)assert.deepEqual(conflicts(i,items),[])
  assert.equal(roundTrip([{...bike,stowed:'1-0'}])[0].stowed,undefined)
  assert.equal(roundTrip([{...bench,stowed:'1-1'}])[0].stowed,'1-1')
})

test('living room previews keep edited finishes and sizes, warn on collisions and fill missing roles',()=>{
  const sofa=makeItem('sofa',1,100,140,180,{w:105,color:'#234567'})
  const box=makeItem('custom',1,111,185)
  const result=livingPreview([sofa,box],livingPlans[0])
  assert.equal(result.items[0].w,105)
  assert.equal(result.items[0].color,sofa.color)
  assert.deepEqual(result.items[1],box)
  assert.equal(result.added.length,8)
  assert.ok(result.issues.some(issue=>issue.includes(box.name)))
})
