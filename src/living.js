import { preset } from './catalog.js'
import { conflicts, fireplaceMount, adjacentWallMount } from './placement.js'

// X, Z and rotation for the front seating group. The dining space starts
// beyond x=185. Leave the entry and the route along the stairs unobstructed.
export const livingPlans = [
  {name:'Beside the fireplace', tv:'entry', note:'A low screen straight ahead. The chaise sits on the window side.',
    sofa:[98,182,180], coffee:[114,142], swivel:[165,116,305], side:[26,191], lamp:[171,203], rug:[109,144]},
  {name:'Facing the mantel',tv:'mantel',note:'Turn the sectional toward the corner and watch from across the rug.',
    sofa:[106,151,222], coffee:[91,103], swivel:[33,141,85], side:[55,198], lamp:[170,182], rug:[100,149]},
  {name:'TV on the long wall',tv:'long',note:'Float the sofa with its back to the entry. The long wall gives the TV more room.',
    sofa:[117,128,0],coffee:[95,166],swivel:[48,171,99],side:[46,128],lamp:[65,204],rug:[119,162]},
  {name:'Window lounge',tv:'mantel',note:'Face the picture window. The sofa back separates conversation from dining.',
    sofa:[143,156,270],coffee:[98,134],swivel:[48,128,75],side:[26,192],lamp:[51,207],rug:[94,153]},
  {name:'Chaise by the dining area',tv:'entry',note:'Switch the chaise to the other end to open up the window side.',
    sofa:[86,182,180],flipped:true,coffee:[59,143],swivel:[154,115,310],side:[26,161],lamp:[158,204],rug:[92,149]},
]

// Use the person's own pieces in preference to the starter set. Match one
// per role, leaving duplicate pieces, other rooms and storage untouched.
export function livingPreview(items, plan){
  const samples=preset().filter(i=>i.floor===1 && i.x<185)
  const result=items.slice(), group=[], added=[]
  for(const sample of samples){
    const type=sample.type
    const index=items.findIndex(i=>i.floor===1 && i.x<185 && !i.stowed &&
      (i.type===type || (i.type==='tv' && type==='mounted')) &&
      (type!=='plant'||(i.w<=14&&i.d<=14)))
    const piece={...(items[index]??sample)}
    let target=plan[type]
    if(type==='sofa'){
      piece.flipped=!!plan.flipped
      piece.open=false
    }
    if(type==='plant'){
      target=[plan.side[0]-3,plan.side[1]+2]
      const table=group.find(i=>i.type==='side')
      piece.lift=table.lift+table.h
    }
    if(type==='console')target=plan.tv==='long'?[113,216-piece.d/2,180]:[86,43+piece.d/2]
    if(type==='mounted'){
      if(piece.type==='tv')Object.assign(piece,{type,name:sample.name,d:sample.d,h:Math.max(1,piece.h-2)})
      const mount=plan.tv==='mantel'?fireplaceMount(piece):plan.tv==='entry'?adjacentWallMount(piece):
        {x:113,z:216.75-piece.d/2,angle:180,lift:28}
      if(!mount)return {blocked:'This screen is too large for the modeled wall.'}
      Object.assign(piece,mount)
    } else {
      const [x,z,angle=0]=target
      Object.assign(piece,{x,z,angle})
    }
    if(index===-1){result.push(piece);added.push(piece.name)}
    else result[index]=piece
    group.push(piece)
  }
  if(result.length>500)return {blocked:'Remove a few pieces to make room.'}
  const issues=group.flatMap(i=>conflicts(i,result).map(name=>i.name+' and '+name))
  return {items:result,added,issues}
}

// Plan thumbnails use the same positions as the interactive room.
export function livingDiagram(plan){
  const [x,z,a]=plan.sofa
  const [cx,cz]=plan.coffee,[sx,sz]=plan.swivel
  const [rx,rz,ra=0]=plan.rug
  const screen={entry:'M57 45H114',mantel:'M7 88L47 48',long:'M85 212H142'}[plan.tv]
  return `<svg viewBox="-4 34 194 188" width="66" aria-hidden="true">
    <path d="M1 216V41H186V216Z" fill="#e8dac7"/>
    <path d="M1 216V41H120 M162 41H186 M1 216H186" fill="none" stroke="#a29583" stroke-width="4"/>
    <path d="M1 125V206" stroke="#83b3bd" stroke-width="6"/>
    <path d="M0 41H50L0 91Z" fill="#a8947e"/>
    <rect x="${rx-72}" y="${rz-54}" width="144" height="108" transform="rotate(${-ra} ${rx} ${rz})" fill="#faf4e8"/>
    <path d="${screen}" stroke="#253434" stroke-width="9" stroke-linecap="round"/>
    <g transform="translate(${x} ${z}) rotate(${-a}) scale(${plan.flipped?-1:1} 1)">
      <path d="M-57 -32H57V7H50V32H16V7H-57Z" fill="#83a281" stroke="#597957" stroke-linejoin="round" stroke-width="3"/>
      <path d="M-47 -21H47" stroke="#d0e1ba" stroke-width="5"/>
    </g>
    <circle cx="${cx}" cy="${cz}" r="17" fill="#b88c61"/><circle cx="${sx}" cy="${sz}" r="16" fill="#c87854"/>
  </svg>`
}
