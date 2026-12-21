import { constrain } from './placement.js'
import { gymBay } from './storage.js'

const pieces = [
  // Type, display name, category, width / depth / height in inches, finish, elevation, keywords
  ['sofa', 'HÄRLANDA', 'Seating', 115, 64.375, 41, '#adbe91', 0, 'IKEA harlanda sofa couch sectional sleeper chaise light green'],
  ['swivel', 'Swivel chair', 'Seating', 32, 32, 31, '#c57b53', 0, 'lounge armchair'],
  ['coffee', 'Coffee table', 'Tables', 34, 34, 18, '#ac7651'],
  ['side', 'Side table', 'Tables', 18, 18, 20, '#b48258', 0, 'couchside end'],
  ['dining', 'Dining table', 'Tables', 56, 32, 30, '#bd9064'],
  ['chair', 'Dining chair', 'Seating', 19, 21, 32, '#b48759'],
  ['round', 'Breakfast table', 'Tables', 34, 34, 30, '#b47b50', 0, 'round dining pedestal cafe kitchen nook'],
  ['cat', 'Cat tower', 'Decor', 26, 24, 65, '#d5bc9e', 0, 'pet tree cat scratcher'],
  ['bed', 'Queen bed', 'Bedroom', 64, 86, 44, '#bba994', 0, 'sleep mattress king full twin'],
  ['console', 'TV stand', 'Storage', 72, 17, 22, '#976442', 0, 'console tv table media'],
  ['mounted', 'Wall TV', 'Electronics', 57, 4, 32, '#242729', 32, 'wall-mounted television 65 mount'],
  ['tv', 'TV with feet', 'Electronics', 57, 11, 34, '#242729', 0, 'television screen 65 freestanding'],
  ['lamp', 'Floor lamp', 'Lighting', 16, 16, 62, '#efd9b7', 0, 'light'],
  ['cornerdesk', 'L-shaped desk', 'Office', 60, 54, 30, '#b88963', 0, 'corner office work computer l shaped desk'],
  ['desk', 'Writing desk', 'Office', 48, 24, 30, '#c2996b', 0, 'office work table'],
  ['bike', 'Peloton Bike', 'Fitness', 23, 59, 53, '#373a3b', 0, 'indoor cycling gym exercise'],
  ['weights', 'Adjustable weights', 'Fitness', 26, 23, 24, '#343539', 0, 'gym dumbbells exercise'],
  ['gymbench', 'Workout bench', 'Fitness', 18, 54, 18, '#373737', 0, 'exercise gym weights'],
  ['bench', 'Bench', 'Seating', 46, 17, 18, '#ccad83', 0, 'bedroom entry'],
  ['nightstand', 'Nightstand', 'Bedroom', 22, 18, 24, '#ad7c54', 0, 'bedside table'],
  ['tablelamp', 'Table lamp', 'Lighting', 12, 12, 18, '#f1d4ad', 0, 'light nightstand bedside'],
  ['pendant', 'Pendant light', 'Lighting', 20, 20, 32, '#e0b576', 64, 'ceiling lamp'],
  ['plant', 'Potted tree', 'Decor', 32, 32, 70, '#497a42', 0, 'plant'],
  ['rug', 'Area rug', 'Decor', 108, 84, .5, '#dfcfb5', 0, 'carpet'],
  ['bookshelf', 'Bookcase', 'Storage', 36, 14, 72, '#956544', 0, 'shelves shelf bookshelf'],
  ['dresser', 'Dresser', 'Storage', 56, 20, 34, '#af805b', 0, 'bedroom chest'],
  ['bins', 'Storage bins', 'Storage', 30, 19, 36, '#8c9c94', 0, 'boxes garage tubs'],
  ['washer', 'Washer', 'Laundry', 27, 29, 39, '#efefec', 0, 'washing machine appliance'],
  ['dryer', 'Dryer', 'Laundry', 27, 29, 39, '#efefec', 0, 'tumble dry appliance'],
  ['bistro', 'Bistro table', 'Outdoor', 26, 26, 28, '#37433b', 0, 'patio garden dining'],
  ['patiochair', 'Patio chair', 'Outdoor', 18, 20, 32, '#343d36', 0, 'garden bistro seating'],
  ['planter', 'Planter', 'Outdoor', 32, 12, 25, '#bc714c', 0, 'patio garden plants'],
  ['custom', 'Custom item', 'Other', 36, 24, 30, '#92a69d', 0, 'box placeholder block size'],
]
export const catalog = pieces.map(([type, name, category, w, d, h, color, lift = 0, tags = '']) =>
  ({ type, name, category, w, d, h, color, lift, tags }))
export const byType = Object.fromEntries(catalog.map(p => [p.type, p]))
export const uid = () => Math.random().toString(36).slice(2, 12)
export function makeItem(type, floor, x, z, angle=0, changes={}) {
  const {name,w,d,h,color,lift} = byType[type]
  return {id:uid(), type, name, w, d, h, color, lift, floor, x, z, angle, flipped:false, open:false, ...changes}
}

export const presets = [
  { name:'Hosting', description:'Face the fireplace and TV, seat six for dinner and keep the window clear. Both desks share the loft, leaving a separate workout room.' },
  { name:'Overnight guests', description:'A full bed and dresser in the guest room, a loft gym and a desk on each floor.' },
  { name:'Guest room + downstairs gym', description:'A full bed, a 30″ closet aisle and two loft desks. Select the Peloton to take the weights out from under the stairs.' },
  { name:'Twin guest room + gym', description:'A twin bed, slim nightstand and 36″ closet aisle. Keep both loft desks and the first-floor gym. Opens upstairs.',floor:2 },
  { name:'Empty home', description:'Start with just the walls, stairs and built-ins.' },
]

// One shared dresser and rug. The slim full needs a shelf behind the bed
// while the narrower twin leaves space for a small stand on the window side.
function guestSet(twin){
  return twin?[
    makeItem('bed',2,463,175.5,180,{w:42,d:81,name:'Twin bed',color:'#8da69d'}),
    makeItem('nightstand',2,489.5,206,180,{w:10,d:18,h:24,name:'Slim nightstand'}),
    makeItem('tablelamp',2,489.5,209,180,{w:8,d:8,h:13,lift:24})
  ]:[
    makeItem('bed',2,464,168.5,180,{w:56,d:79,name:'Full bed',color:'#8da69d'}),
    makeItem('custom',2,464,212.5,180,{name:'Headboard shelf',w:56,d:9,h:1.5,lift:44,color:'#a77852'}),
    makeItem('tablelamp',2,444,212.5,180,{w:8,d:8,h:13,lift:45.5})
  ]
}

// Offer the shortcut only when all three original pieces are in position.
// Custom rooms still use the general bed size and placement controls.
export function guestSwap(items,bed){
  if(bed.type!=='bed'||bed.floor!==2||bed.x<406)return
  const twin=bed.w===42
  const current=guestSet(twin).map(sample=>items.find(i=>
    ['type','floor','x','z','w','d','h','lift','angle'].every(key=>i[key]===sample[key])))
  if(current[0]!==bed||!current.every(Boolean))return
  const next=guestSet(!twin)
  return items.map(i=>{
    const pos=current.indexOf(i)
    return pos<0?i:{...next[pos],id:i.id,color:i.color}
  })
}

export function preset(index=0) {
  const items=[]
  if (index===4) return items
  const downstairsGym=index===2||index===3
  let level=1
  const add = (type,x,z,angle=0,changes={})=>items.push(makeItem(type,level,x,z,angle,changes))
  // Keep the picture window at x=0 open. The TV shares the fireplace end
  // of the room, on the 70-inch wall between the hearth and the entry.
  add('rug',109,144,0,{w:144,d:108,color:'#e7d9c1'})
  add('sofa',98,182,180)
  add('coffee',114,142)
  add('swivel',165,116,305)
  add('side',26,191)
  add('plant',23,193,0,{name:'Tabletop plant',w:9,d:9,h:12,lift:20})
  add('lamp',171,203)
  add('console',86,51,0,{w:60,d:16,h:20})
  add('mounted',86,43.25,0,{lift:28})
  add('rug',216,70,0,{name:'Hall runner',w:144,d:28,color:'#adb399'})
  if (!index) {
    // Three seats per side keep the ends free for serving and for walking
    // through to the kitchen without going between a chair and the table.
    add('rug',242,155,0,{w:108,d:108,color:'#cbb9a2'})
    add('dining',242,155,0,{w:76,d:36})
    for(const x of [217,242,267]){
      add('chair',x,124)
      add('chair',x,186,180)
    }
    add('cat',309,200,270)
    add('plant',310,121,0,{w:24,d:24,h:59})
    // Face the breakfast chairs across the table rather than into either
    // the sliding door or the laundry bay.
    add('round',425,161)
    add('chair',425,131)
    add('chair',425,191,180)
  } else if (downstairsGym) {
    // Keep the bike 24 inches clear on all sides. The weights remember their
    // workout position while put away. The bench parks flat against the wall.
    add('rug',282,157,0,{name:'Bike mat',w:36,d:72,h:.25,color:'#59605b'})
    add('bike',282,157)
    add('weights',200,116,0,{stowed:gymBay.weights.key})
    add('gymbench',214,205,90)
    add('dining',421,160,0,{w:64,d:32})
    for(const x of [400,421,442]){
      add('chair',x,131)
      add('chair',x,189,180)
    }
  } else {
    add('cat',307,122,270)
    add('plant',208,197)
    add('cornerdesk',294,184,270)
    add('chair',281,176,90)
    add('dining',425,161)
    for (const x of [411,439]){
      add('chair',x,132)
      add('chair',x,190,180)
    }
  }
  add('pendant',downstairsGym?421:425,downstairsGym?160:161,0,{w:17,d:17,color:'#ba8854'})
  level=2
  const bedCenter=index===1?103:94
  add('rug',bedCenter,147,0,{w:120,d:96})
  add('bed',bedCenter,172,180)
  for (const x of [bedCenter-47,bedCenter+47]) {
    add('nightstand',x,206,180)
    add('tablelamp',x,206,180,{lift:24})
  }
  if(index!==1){
    add('bench',94,118,0,{color:'#ad9075'})
    add('cornerdesk',351,185,270)
    add('chair',341,173,90)
    add('desk',278,135,90,{w:42,d:22})
    add('chair',302,135,270)
    if(downstairsGym)add('cat',283,199,180)
    else add('plant',283,199,0,{w:25,d:25,h:52})
  }
  if(!index){
    add('rug',450,193,0,{name:'Bike mat',w:72,d:36,h:.25,color:'#59605b'})
    add('bike',450,193,270)
    add('weights',478,83)
    add('gymbench',460,137)
  } else if(index===1) {
    add('desk',16,157,90)
    add('chair',40,153,270)
    add('bike',300,154,180)
    add('weights',361,124,270)
    add('gymbench',353,182)
  }
  if(index){
    add('rug',451,162,0,{name:'Guest room rug',w:82,d:95,color:'#ded0b8'})
    items.push(...guestSet(index===3))
    add('dresser',484,94,270,{name:'Guest dresser',w:40,d:19,h:31})
    add('plant',484,86,0,{name:'Dresser plant',w:12,d:12,h:15,lift:31})
  }
  level=3
  add('bistro',-43,50)
  add('patiochair',-43,23,0)
  add('patiochair',-43,77,180)
  add('plant',200,204,0,{w:20,d:20,h:41})
  add('planter',172,208,0,{w:20,d:11,h:16})
  level=4
  add('bins',44,36,0)
  return items
}

export function sizeLabel(inches) {
  const eighths = Math.round(inches*8)
  return (Math.floor(eighths/8) || '') + ['', '⅛','¼','⅜','½','⅝','¾','⅞'][eighths%8] + '″'
}
export function feet(n) {
  n = Math.round(n)
  return n < 12 ? n+'″' : Math.floor(n/12)+'′ '+(n%12)+'″'
}
export const dimensions = i => sizeLabel(i.w)+' × '+sizeLabel(i.open && i.type==='sofa' ? i.d*95.625/64.375 : i.d)
export const clamp = (v, lo, hi) => Math.min(hi,Math.max(lo,v))

export function parseLayout(json){
  const data=JSON.parse(json)
  if(data?.version !== 1 || !Array.isArray(data.items) || data.items.length>500) throw Error('Invalid layout')
  return data.items.map(v=>{
    if(typeof v.type!=='string' || !Object.hasOwn(byType, v.type) || ![1,2,3,4].includes(v.floor) || typeof v.name!=='string' ||
      ![v.x,v.z,v.w,v.d,v.h,v.angle,v.lift].every(Number.isFinite) ||
      typeof v.color!=='string' || !/^#[0-9a-f]{6}$/i.test(v.color) || v.w<1 || v.d<1 || v.h<.125 || v.w>495 || v.d>495 || v.h>150 || v.lift<0 || v.lift>150)
      throw Error('Invalid piece')
    const item = makeItem(v.type, v.floor, v.x, v.z, v.angle%360, {
      name:v.name.slice(0,50), w:v.w, d:v.d, h:v.h, color:v.color, lift:v.lift,
      flipped:!!v.flipped, open:!!v.open
    })
    if(v.floor===1 && v.stowed && v.stowed===gymBay[v.type]?.key)item.stowed=v.stowed
    return Object.assign(item,constrain(item))
  })
}
