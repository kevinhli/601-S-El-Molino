import { constrain } from './placement.js'

const pieces = [
  // Type, display name, category, width / depth / height in inches, finish, elevation, keywords
  ['sofa', 'HÄRLANDA', 'Seating', 115, 64.375, 41, '#adbe91', 0, 'IKEA harlanda sofa couch sectional sleeper chaise light green'],
  ['swivel', 'Swivel chair', 'Seating', 32, 32, 31, '#c57b53', 0, 'lounge armchair'],
  ['coffee', 'Coffee table', 'Tables', 34, 34, 18, '#ac7651'],
  ['side', 'Side table', 'Tables', 18, 18, 20, '#b48258', 0, 'couchside end'],
  ['dining', 'Dining table', 'Tables', 56, 32, 30, '#bd9064'],
  ['chair', 'Dining chair', 'Seating', 19, 21, 32, '#b48759'],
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
  { name:'Hosting', description:'A clear path behind the sofa, dining for four, both desks in the loft and a separate workout room. The pullout doubles as a guest bed.' },
  { name:'Overnight guests', description:'A full bed in the second bedroom. The gym moves into the loft, the L-shaped desk goes downstairs and the smaller desk fits in the primary bedroom.' },
  { name:'Empty home', description:'Start with just the walls, stairs and built-ins.' },
]
export function preset(index=0) {
  const items=[]
  if (index===2) return items
  let level=1
  const add = (type,x,z,angle=0,changes={})=>items.push(makeItem(type,level,x,z,angle,changes))
  add('rug',153,149,0,{w:164,d:114,color:'#e7d9c1'})
  add('sofa',170,111)
  add('coffee',151,150)
  add('swivel',72,153,116)
  add('side',95,103)
  add('lamp',242,86)
  add('console',168,206,180)
  add('mounted',168,213,180)
  add('plant',24,191)
  add('cat',35,109,30)
  if (!index) {
    add('bookshelf',314,149,270)
    add('plant',300,196,0,{w:28,d:28,h:58})
  } else {
    add('cornerdesk',294,184,270)
    add('chair',281,176,90)
  }
  add('dining',423,161,90)
  for (const z of [147,175]){
    add('chair',394,z,90)
    add('chair',452,z,270)
  }
  level=2
  add('rug',103,157,0,{w:116,d:96})
  add('bed',103,172,180)
  for (const x of [55,151]) {
    add('nightstand',x,206,180)
    add('tablelamp',x,206,180,{lift:24})
  }
  if(!index){
    add('plant',22,195)
    add('cornerdesk',345,187,180,{flipped:true})
    add('chair',331,174,0)
    add('desk',278,145,90,{w:42,d:22})
    add('chair',301,145,270)
    add('bike',447,139)
    add('weights',422,197)
    add('gymbench',473,183)
  } else {
    add('desk',16,157,90)
    add('chair',40,153,270)
    add('bed',450,176,180,{w:58,d:79,name:'Full bed',color:'#9aa899'})
    add('bike',300,154,180)
    add('weights',361,124,270)
    add('gymbench',353,182)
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
    return Object.assign(item,constrain(item))
  })
}
