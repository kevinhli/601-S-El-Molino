import './style.css'
import { createElement, Undo2,Redo2,CloudCheck,Box,PanelsTopLeft,CircleHelp,FolderOpen,Download,ChevronDown,PanelLeftClose,PanelLeftOpen,Armchair,Layers,Search,RotateCw,Copy,Trash2,Layers2,BoxSelect,Maximize,MousePointer2,Hand,Ruler,Tags,Minus,Plus,Scan,Check,ArrowLeft,X,FlipHorizontal2,BedDouble,FileJson,Image,Upload,Archive,Focus,ArrowRightLeft,House,Trees,CarFront,Eye,SquareDashed } from 'lucide'
import { createView } from './view.js'
import { storage, gymBay } from './storage.js'
import { catalog, byType, makeItem, preset, presets, dimensions, sizeLabel, uid, clamp, parseLayout, guestSwap } from './catalog.js'
import { conflicts, constrain, nearestWall, fireplaceMount, isFireplaceMount, adjacentWallMount } from './placement.js'
import { livingPlans, livingPreview, livingDiagram } from './living.js'

const $=s=>document.querySelector(s)
const act=a=>$('[data-action="'+a+'"]')
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icons={Undo2,Redo2,CloudCheck,Box,PanelsTopLeft,CircleHelp,FolderOpen,Download,ChevronDown,PanelLeftClose,PanelLeftOpen,Armchair,Layers,Search,RotateCw,Copy,Trash2,Layers2,BoxSelect,Maximize,MousePointer2,Hand,Ruler,Tags,Minus,Plus,Scan,Check,ArrowLeft,X,FlipHorizontal2,BedDouble,FileJson,Image,Upload,Archive,Focus,ArrowRightLeft,House,Trees,CarFront,Eye,SquareDashed}
const icon=(key,size=18)=>createElement(icons[key],{width:size,height:size,'stroke-width':1.8,'aria-hidden':'true'}).outerHTML
for (const i of document.querySelectorAll('i')){
  const key=i.textContent
  i.outerHTML=icon(key, key==='ChevronDown'?15:['Box','PanelsTopLeft','CloudCheck','Armchair','Layers'].includes(key)?17:19)
}
const previews=import.meta.glob('./thumbs/*.webp',{query:'?url',import:'default',eager:true})
const thumb=i=>previews['./thumbs/'+i.type+'.webp']
const floorNames=['','First floor','Second floor','Outdoors','Garage']
const wallNames={auto:'Cutaway',full:'Full walls',low:'Low walls'}
const categories=['All categories',...new Set(catalog.map(i=>i.category))]
const draftKey='el-molino-layout-v1',savedKey='el-molino-snapshots-v1'
const menu=$('#menu'),modal=$('#dialog'),library=$('#library'),panel=$('#inspector'),search=$('#search')
let floor=1, selection=null, plan=false, walls='auto', placed=false, category=0, rooms=false, tool='select', storing=false
let items=preset(), notes={}, saved=[], drag=null, timer, menuButton
let comparison=null
const past=[], future=[]
const active=()=>items.find(i=>i.id===selection)
const pack=()=>JSON.stringify({version:1,items,notes})
function unpack(json){
  const list=parseLayout(json),incoming=JSON.parse(json).notes
  notes={}
  for(const {key} of Object.values(storage).flat()){
    if(typeof incoming?.[key]==='string') notes[key]=incoming[key].slice(0,1500)
  }
  items=list
}
function notify(message){
  const el=$('#toast')
  el.textContent=message;el.hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>el.hidden=true,3100)
}
try {
  const draft=localStorage.getItem(draftKey)
  if(draft)unpack(draft)
  const list=JSON.parse(localStorage.getItem(savedKey)||'[]')
  if(Array.isArray(list))saved=list.filter(s=>s && typeof s.name==='string'&&typeof s.json==='string')
} catch { notify('Could not load saved changes. Use Export for backups.') }
function persist(){
  try{localStorage.setItem(draftKey,pack())}
  catch{$('#saved').textContent='Save unavailable';notify('Local save failed. Export a layout file to keep edits.')}
}
function remember(){
  past.push({json:pack(),floor})
  if(past.length>80)past.shift()
  future.length=0
}
function timeTravel(from,to){
  if(!from.length)return
  to.push({json:pack(),floor})
  const last=from.pop()
  unpack(last.json);floor=last.floor
  selection=null;storing=false
  setTool('select');refresh()
}
function edit(fn){
  remember()
  fn()
  refresh()
}
function bad(i){return conflicts(i,items)}
function clampItem(i){ Object.assign(i,constrain(i)) }
function tabletopItem(i){
  return i.type==='tablelamp'||i.type==='tv'||(i.type==='plant'&&Math.max(i.w,i.d)<=14)
}
function supportingTable(i){
  if(!tabletopItem(i))return
  return items.find(o=>{
    if(o.floor!==i.floor||o.id===i.id||!['nightstand','console','dresser','desk','side','coffee','dining','bistro','round','custom'].includes(o.type))return false
    const a=o.angle*Math.PI/180,x=i.x-o.x,z=i.z-o.z
    return Math.abs(x*Math.cos(a)-z*Math.sin(a))<o.w/2 && Math.abs(z*Math.cos(a)+x*Math.sin(a))<o.d/2
  })
}
function surface(i){
  if(!tabletopItem(i))return
  const support=supportingTable(i)
  i.lift=support?support.lift+support.h:0
}
function carry(table){
  return items.filter(i=>i.lift===table.h+table.lift && supportingTable(i)===table)
    .map(i=>({i,x:i.x-table.x,z:i.z-table.z,angle:i.angle}))
}
function moveContents(contents,table,rotation=0){
  const r=rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
  for(const {i,x,z,angle} of contents){
    i.x=table.x+c*x+s*z
    i.z=table.z+c*z-s*x
    i.angle=(angle+rotation+360)%360
    i.lift=Math.min(150,table.lift+table.h)
    clampItem(i)
  }
}
function place(i,auto=true){
  clampItem(i)
  if(i.type==='mounted')Object.assign(i,nearestWall(i))
  surface(i)
  if(!auto||!bad(i).length)return
  const start={...i}
  // Try nearby points in expanding rings so clicks usually land in an open spot.
  for(let r=10;r<440;r+=10){
    for(let k=0;k<24;k++){
      const angle=k*Math.PI/12
      const p={...start,x:Math.round(start.x+r*Math.cos(angle)),z:Math.round(start.z+r*Math.sin(angle))}
      clampItem(p)
      if(p.type==='mounted')Object.assign(p,nearestWall(p))
      surface(p)
      if(!bad(p).length){Object.assign(i,p);return}
    }
  }
}
function addItem(type,pos){
  const laundry=!pos && floor===1 && ['washer','dryer'].includes(type)
  const at=pos || (laundry?{x:343,z:type==='washer'?162:196}:floor===3?{x:-40,z:52}:view.center())
  const i=makeItem(type,floor,Math.round(at.x),Math.round(at.z),laundry?90:0)
  place(i,!pos)
  if(!pos && ['tv','tablelamp'].includes(type)){
    const support=items.find(o=>o.floor===floor && (type==='tv'?o.type==='console':o.type==='nightstand') && !bad({...i,x:o.x,z:o.z,lift:o.h+o.lift,angle:o.angle}).length)
    if(support)Object.assign(i,{x:support.x,z:support.z,lift:support.h+support.lift,angle:support.angle})
  }
  edit(()=>{items.push(i);select(i.id)})
}
function setTool(t){
  tool=t
  view.setTool(t)
  for(const name of ['select','pan','measure'])act(name).setAttribute('aria-pressed',t===name)
  if(t!=='select'){
    selection=null;storing=false
    updatePanel()
  }
  hint(0)
}
function hint(n){
  const el=$('#hint')
  el.hidden=tool!=='measure'
  el.textContent=['Pick two floor points to measure','Pick the end point','Measure again or press Esc to finish'][n]
}
let view
try {
  view=createView($('#view'),{
    select(id){if(tool==='select')select(id)},
    start(id){
      const i=items.find(i=>i.id===id)
      drag={...i,contents:carry(i)}
      remember()
      selection=id;storing=false
      view.setPins([])
    },
    move(dx,dz,free){
      const i=active()
      if(!i || !drag)return
      i.x=Math.round(drag.x+dx);i.z=Math.round(drag.z+dz)
      clampItem(i)
      if(!free)surface(i)
      if(!free&&i.type==='mounted')Object.assign(i,nearestWall(i))
      moveContents(drag.contents,i)
      view.sync(floor,items)
      view.select(i,bad(i).length>0)
    },
    end(){drag=null;refresh()},
    measure:hint
  })
} catch(err) {
  $('#stage').innerHTML='<p class="empty">This planner needs WebGL 2. Enable hardware acceleration and reopen it in Chrome, Edge or Safari.</p>'
  throw err
}
function select(id){
  selection=id||null;storing=false
  if(id){
    setTool('select')
    document.body.classList.remove('folded')
    panel.scrollTop=0
  }
  updatePanel()
}
function refresh(save=true){
  $('#floor').textContent=floorNames[floor]
  act('compare').hidden=floor!==1
  act('undo').disabled=!past.length
  act('redo').disabled=!future.length
  view.sync(floor,items)
  renderCatalog()
  updatePanel()
  if(save)persist()
}
function moveTo(f){
  floor=f;selection=null
  setTool('select')
  category=placed?0:floor===3?categories.indexOf('Outdoor'):floor===4?categories.indexOf('Storage'):0
  search.value=''
  refresh(false)
}
function renderCatalog(){
  const here=items.filter(i=>i.floor===floor&&!i.stowed)
  const query=search.value.trim().toLowerCase()
  const matches=(placed?here:catalog).filter(i=>{
    const src=byType[i.type]
    return (!category||src.category===categories[category])&&
      (i.name+' '+src.name+' '+src.category+' '+src.tags).toLowerCase().includes(query)
  })
  act('catalog').setAttribute('aria-pressed',!placed)
  act('placed').setAttribute('aria-pressed',placed)
  $('#count').textContent=here.length
  $('#category').textContent=categories[category]
  $('#total').textContent=matches.length+(matches.length===1?' item':' items')
  const grid=$('#catalog')
  grid.classList.toggle('placed',placed)
  grid.innerHTML=matches.map(i=>`<button class="tile" data-action="${placed?'pick':'add'}" data-value="${placed?i.id:i.type}" draggable="${!placed}" title="${placed?'Edit ':'Add '}${escapeHTML(i.name)}">
    <div class="preview"><img src="${thumb(i)}" alt="" draggable="false">${icon('Plus',14)}</div>
    <b>${escapeHTML(i.name)}</b><small>${dimensions(i)}</small></button>`).join('')||
    '<p class="empty">'+(placed&&!here.length?'No furniture here yet.':'No matching furniture.')+'<br><button class="text" data-action="catalog">Browse all furniture</button></p>'
}
search.oninput=renderCatalog
$('#catalog').addEventListener('dragstart',e=>{
  const target=e.target.closest('[data-action="add"]')
  if(!target)return e.preventDefault()
  e.dataTransfer.setData('application/x-molino',target.dataset.value)
  e.dataTransfer.effectAllowed='copy'
})
$('#view').ondragover=e=>e.preventDefault()
$('#view').ondrop=e=>{
  e.preventDefault()
  const type=e.dataTransfer.getData('application/x-molino')
  if(Object.hasOwn(byType,type))addItem(type,view.groundAt(e))
}
function button(action,label,symbol,cls='outline',value=''){
  return `<button class="${cls}" data-action="${action}" data-value="${value}">${symbol?icon(symbol,16):''}${label}</button>`
}
function top(title){
  return `<div class="section-heading"><h2>${title}</h2><button data-action="close" title="Close">${icon('X')}</button></div>`
}
function previewLiving(index){
  const plan=livingPlans[index]
  const preview=plan?livingPreview(items,plan):{items}
  if(preview.blocked)return notify(preview.blocked)
  comparison={index,...preview}
  $('#toast').hidden=true
  view.setComparing(true)
  view.sync(1,preview.items)
  view.living(reverseView())
  updatePanel()
}
function reverseView(){
  return comparison.items.some(p=>p.type==='mounted'&&p.floor===1&&p.x<185&&p.angle===180)
}
function endComparison(apply=false){
  const preview=comparison
  comparison=null
  view.setComparing(false)
  if(apply && preview.index>=0){
    edit(()=>{items=preview.items})
    notify(livingPlans[preview.index].name+' applied. Undo to restore.')
  }else{
    view.sync(floor,items)
    view.reset()
    updatePanel()
  }
}
function comparePanel(){
  const {index,added=[],issues=[]}=comparison
  const plan=livingPlans[index]
  const previous=panel.querySelector('.arrangements')
  const option=(label,j,diagram='')=>`<button data-action="variant" data-value="${j}" aria-pressed="${index===j}">${diagram}<span>${label}</span>${index===j?icon('Check',15):''}</button>`
  panel.innerHTML=top('Living room')+`<div class="arrangements">
    ${option('Your current layout',-1)}
    ${livingPlans.map((p,j)=>option(p.name,j,livingDiagram(p))).join('')}
  </div>
  <div class="compare-info">
    <p class="fine">${plan?plan.note:'Preview sofa and TV positions. Other rooms stay as they are.'}</p>
    ${plan?.tv==='mantel'?'<p class="fine">High screen. Verify heat limits and wall support before mounting.</p>':''}
    ${added.length?'<p class="fine">Includes '+added.length+' missing starter '+(added.length===1?'piece':'pieces')+'.</p>':''}
    ${issues.length?'<div class="warn">Check overlap between '+escapeHTML(issues[0])+'.</div>':''}
    <div class="row">${button('cancel-compare','Cancel')}<button class="primary" data-action="apply-living" ${plan?'':'disabled'}>Apply layout</button></div>
  </div>`
  const list=panel.querySelector('.arrangements')
  list.scrollTop=previous?.scrollTop||0
  list.scrollLeft=previous?.scrollLeft||0
  const active=list.querySelector('[aria-pressed=true]')
  active.scrollIntoView({block:'nearest',inline:'nearest'})
  if(previous)active.focus({preventScroll:true})
}
function equipmentCard(piece){
  const bay=gymBay[piece.type], bench=piece.type==='gymbench'
  const pose=bench && benchTarget(piece)
  const status=piece.stowed?bay.title+(bench?' · folded':''):'On the first floor'
  const label=piece.stowed?(bench?'Take out bench':'Take out weights'):(bench?'Try folded in coat closet':'Store under stairs')
  return `<div class="gear">
    <div><img src="${thumb(piece)}" alt=""><div><b>${escapeHTML(piece.name)}</b><small>${status}</small></div></div>
    ${pose?button('bench-position',pose.angle===0?'Pull bench out':'Park by wall','ArrowRightLeft','outline',piece.id):''}
    ${button('stow',label,piece.stowed?'ArrowRightLeft':'Archive','outline',piece.id)}
    <p class="fine">${bench?'Closet preview assumes a folding bench that fits under the rod.':'Check the sill, interior and base support for the '+dimensions(piece)+' × '+sizeLabel(piece.h)+' set.'}</p></div>`
}
function benchTarget(piece){
  if(piece.stowed)return
  const {x,z,angle}=piece
  if(x===214&&z===205&&angle===90)return {x:222,z:156,angle:0}
  if(x===222&&z===156&&angle===0)return {x:214,z:205,angle:90}
}
function gymControls(i){
  if(i.floor!==1)return ''
  const equipment=items.filter(p=>p.floor===1 && gymBay[p.type] && (i.type==='bike'||p===i))
  return equipment.length?'<section><h3>Workout gear</h3>'+equipment.map(equipmentCard).join('')+'</section>':''
}
function storagePanel(){
  panel.innerHTML=top('Storage ideas')+
    '<p class="fine">Edit the suggestions for '+floorNames[floor].toLowerCase()+'. Confirm sizes and access on site.</p>'+
    storage[floor].map((p,index)=>`<section id="note-${index}">
    <button class="note-title" data-action="note" data-value="${index}"><b>${index+1}</b>${p.title}</button>
    <p class="fine">${p.caption}</p>
    ${items.filter(o=>o.floor===1&&gymBay[o.type]===p).map(equipmentCard).join('')}
    <textarea data-key="${p.key}" aria-label="${p.title} contents" maxlength="1500" rows="4">${escapeHTML(notes[p.key]??p.text)}</textarea>
    ${p.title==='Laundry shelf'&&!items.some(i=>i.floor===1&&byType[i.type].category==='Laundry')?button('laundry','Try washer and dryer','Plus'):''}</section>`).join('')+
    button('reset-notes','Restore suggestions',null,'text')
}
function updatePanel(){
  const i=active(), issues=i?bad(i):[]
  library.hidden=!!i||storing||!!comparison
  panel.hidden=!library.hidden
  panel.classList.toggle('compare',!!comparison)
  act('compare').setAttribute('aria-pressed',!!comparison)
  act('storage').setAttribute('aria-pressed',storing)
  view.setPins(storing?storage[floor]:[])
  view.select(i,issues.length>0)
  view.setRooms(!storing&&!comparison&&rooms)
  if(comparison){comparePanel();return}
  if(storing){storagePanel();return}
  if(!i)return
  const previous=panel.querySelector('[data-sel]')?.dataset.sel
  const expanded=previous===i.id&&panel.querySelector('details')?.open
  const field=(key,label)=>`<label>${label}<input type="number" step="any" data-key="${key}" value="${+i[key].toFixed(3)}"></label>`
  const restore=byType[i.type]
  const colors=[...new Set([restore.color,'#eee2ca','#c0a580','#946443','#a9bc96','#cc8158','#688390','#414743'])].slice(0,6)
  const options=[]
  if(i.type==='sofa')options.push(button('sleeper',i.open?'Fold sleeper':'Open sleeper','BedDouble'),button('flip','Switch chaise side','FlipHorizontal2'))
  if(i.type==='cornerdesk')options.push(button('flip','Switch desk return','FlipHorizontal2'))
  if(['tv','mounted'].includes(i.type))options.push(button('mount',i.type==='mounted'?'Switch to TV with feet':'Mount on nearest wall','ArrowRightLeft'))
  if(i.type==='mounted')options.push(button('snap','Snap to wall','Scan'))
  if(i.type==='mounted'&&floor===1){
    const above=isFireplaceMount(i)
    options.unshift(button('mantel',above?'Move beside fireplace':'Try above fireplace','ArrowRightLeft'))
    options.push(`<p class="fine">Screen center · ${sizeLabel(i.lift+i.h/2)} above floor. ${above?'High for seated viewing. This preview cannot verify heat clearance or mounting support.':'Check usable wall width and mounting support on site.'}</p>`)
  }
  if(guestSwap(items,i)){
    const twin=i.w===42
    options.push(button('guest-swap',twin?'Try full bed + shelf':'Try twin + nightstand','ArrowRightLeft'),
      `<p class="fine">${twin?'36':'30'}″ along the mirrored closet. Switch the bed, bedside surface and lamp together.</p>`)
  }
  if(i.type==='bed')options.push(`<select id="bedsize" aria-label="Bed size"><option value="">Choose a frame size</option>${['Twin','Full','Queen','King'].map(n=>'<option>'+n+'</option>').join('')}</select>`)
  panel.innerHTML=`<div class="section-heading" data-sel="${i.id}">${button('back',placed?'On floor':'Catalog','ArrowLeft','back')}<button title="Focus on item" data-action="focus">${icon('Focus')}</button></div>
    <div class="detail-head"><img src="${thumb(i)}" alt=""><div><input data-key="name" value="${escapeHTML(i.name)}" aria-label="Item name" maxlength="50"><small>${dimensions(i)}</small></div></div>
    ${i.type==='sofa'?'<p class="fine">IKEA sleeper sofa with chaise</p>':''}
    ${issues.length?`<div class="warn">Overlaps ${escapeHTML(issues.join(', '))}.${i.type==='sofa'&&items.some(o=>o.type==='coffee'&&bad(o).includes(i.name))?button('clear-table','Move coffee table aside'):''}</div>`:''}
    <div class="edit-options">${options.join('')}</div>
    ${gymControls(i)}
    <section><h3>Dimensions <span>in inches</span></h3>
      <div class="fields">${field('w','Width')}${field('d','Depth')}${field('h','Height')}</div>
      ${i.type==='sofa'?'<p class="fine actions">Depth includes the chaise with the sleeper folded.</p>':''}
    </section>
    <section><h3>Finish</h3><div class="swatches">
      ${colors.map(c=>`<button title="${c}" data-action="color" data-value="${c}" class="${c===i.color?'active':''}" style="background:${c}"></button>`).join('')}
      <input aria-label="Custom color" type="color" data-key="color" value="${i.color}"></div></section>
    <section><h3>Position</h3>
      <div class="fields">${field('lift','Lift (in)')}${field('angle','Angle (°)')}<button class="outline turn" data-action="rotate" title="Rotate 45°">${icon('RotateCw',16)}45°</button></div>
      <details ${expanded?'open':''}><summary>Placement & floor</summary><div class="fields">${field('x','X (in)')}${field('z','Z (in)')}</div>
      <select id="destination" aria-label="Move to floor">${floorNames.slice(1).map((n,j)=>`<option value="${j+1}" ${j+1===floor?'selected':''}>${n}</option>`).join('')}</select></details>
    </section>
    <section><div class="row">${button('copy','Duplicate','Copy')}${button('remove','Delete','Trash2','danger outline')}</div>
    ${button('defaults','Reset size and finish',null,'text actions')}</section>`
}
function change(patch){
  const i=active()
  if(i)edit(()=>{
    const contents=carry(i), angle=i.angle
    if(isFireplaceMount(i)&&patch.d!==undefined && !patch.type){
      const pose=fireplaceMount({...i,...patch})
      if(pose)Object.assign(patch,{x:pose.x,z:pose.z})
    }
    Object.assign(i,patch);clampItem(i)
    moveContents(contents,i,i.angle-angle)
  })
}
panel.addEventListener('change',e=>{
  const t=e.target,key=t.dataset.key
  if(t.tagName==='TEXTAREA'){
    remember();notes[key]=t.value;persist();act('undo').disabled=false;act('redo').disabled=true;return
  }
  const i=active()
  if(!i)return
  if(t.id==='destination'){
    edit(()=>{floor=i.floor=+t.value;place(i)})
  }else if(t.id==='bedsize'&&t.value){
    const [w,d]={Twin:[42,81],Full:[58,81],Queen:[64,86],King:[80,86]}[t.value]
    change({w,d,name:t.value+' bed'})
  }else if(key==='name')change({name:t.value.trim()||byType[i.type].name})
  else if(key==='color')change({color:t.value})
  else if(key && t.value!==''){
    const min={x:-66,z:0,lift:0,angle:-360,h:.125}[key]??1
    const max={lift:150,angle:360,h:150}[key]??495
    change({[key]:clamp(+t.value,min,max)})
  }else updatePanel()
})

function popup(anchor, options,selected,callback){
  if(menuButton===anchor&&!menu.hidden){menu.hidden=true;return}
  menuButton=anchor
  menu.innerHTML=options.map(([value,label,symbol],index)=>button('option',escapeHTML(label)+(value===selected?icon('Check',14):''),symbol,selected===value?'current':'',index)).join('')
  menu.hidden=false
  const r=anchor.getBoundingClientRect()
  menu.style.left=clamp(r.left,6,window.innerWidth-menu.offsetWidth-8)+'px'
  menu.style.top=clamp(r.bottom+6,6,window.innerHeight-menu.offsetHeight-8)+'px'
  menu.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    menu.hidden=true
    callback(options[+b.dataset.value][0])
  }
}
function showDialog(html){
  modal.innerHTML=html
  if(!modal.open)modal.showModal()
}
function showLayouts(){
  showDialog(top('Layouts')+`<button class="living-link" data-action="compare">${icon('ArrowRightLeft')}Compare living room layouts</button>
    <p>Save a copy of the whole home, including storage notes. Copies stay in this browser. Export a file to move between devices.</p>
    <form class="save-line" id="save-form"><input placeholder="Layout name" required maxlength="60" aria-label="Layout name"><button class="primary">Save copy</button></form>
    ${saved.length?'<h3>Saved layouts</h3>':''}
    ${saved.map((s,j)=>`<div class="named">${button('load-copy',escapeHTML(s.name),'FolderOpen','',j)}<button class="danger" title="Delete copy" data-action="delete-copy" data-value="${j}">${icon('Trash2',16)}</button></div>`).join('')}
    <h3>Whole home</h3>
    ${presets.map((p,j)=>button('preset',p.name+'<small>'+p.description+'</small>',null,'scenario',j)).join('')}
    <p class="actions">Opening a layout replaces the current arrangement. Undo restores it.</p>`)
  $('#save-form').onsubmit=e=>{
    e.preventDefault()
    const input=e.target.querySelector('input')
    if(!input.value.trim())return
    const updated=[{name:input.value.trim(),json:pack()},...saved]
    try{
      localStorage.setItem(savedKey,JSON.stringify(updated))
      saved=updated;showLayouts()
    }catch{input.setCustomValidity('Storage unavailable. Export a layout file instead.');input.reportValidity()}
  }
}
function help(){
  showDialog(top('Using El Molino')+`
    <p>Add a piece from the catalog or drag it onto a floor. Select it to edit the size, finish and height above the floor. Use On floor to find hidden pieces.</p>
    <div class="shortcuts">
      <span>Orbit</span><span>Drag empty space in 3D</span>
      <span>Pan</span><span>Right-drag or drag with the hand tool</span>
      <span>Zoom</span><span>Scroll or pinch · 0 resets the view</span>
      <span>Move</span><span>Drag an item or use arrow keys for 1″ steps</span>
      <span>Rotate</span><span>R turns 45° · Shift R turns back</span>
      <span>Measure</span><span>M, then choose two points on the floor</span>
      <span>Room labels</span><span>L shows plan dimensions</span>
      <span>Duplicate</span><span>Ctrl / ⌘ D</span>
      <span>Undo</span><span>Ctrl / ⌘ Z · Shift to redo</span>
      <span>Exit tool</span><span>Esc</span>
    </div>
    <h3>Planning for guests</h3>
    <p>Choose Compare on the first floor to preview five living rooms. Try each in 3D or 2D. Apply layout moves the seating group, folds the sleeper and adds any missing starter pieces. You can undo it.</p>
    <p>Hosting seats six in the living area and two at the kitchen table. Select the HÄRLANDA to open the sleeper, then use Move coffee table aside. Choose a guest layout and select the upstairs guest bed to swap a slim full and shelf for a twin and nightstand. Both downstairs gym layouts keep the two desks in the loft.</p>
    <p>Select the first-floor Peloton or open Storage to take out and put away equipment. Check the cupboard opening, sill, inside depth and base support. Only try the tall closet if your bench folds for storage. Allow <a href="https://www.onepeloton.com/bike-redesign" target="_blank" rel="noreferrer">24 inches around the bike</a>.</p>
    <p>Select a first-floor Wall TV to compare mounting positions. The mantel view is illustrative. Check wall width, heat limits and support with an installer. <a href="https://www.samsung.com/us/support/answer/ANS10006945/" target="_blank" rel="noreferrer">TV mounting guidance</a></p>
    <p>These layouts assume the fireplace is off. Before using it, check the fireplace instructions and keep anything that can burn <a href="https://www.usfa.fema.gov/prevention/home-fires/prevent-fires/heating/" target="_blank" rel="noreferrer">at least 3 feet away</a>. The planner checks overlaps only.</p>
    <p>Drag a TV or small lamp over a supported table to set its height. A mounted TV snaps to nearby walls. Hold Alt while dragging to bypass snapping.</p>
    <h3>How close is the model?</h3>
    <p>Room labels follow the supplied plan. Walls, fittings, door openings, outdoor spaces and garage sizes are estimates based on the plan, an indoor walkthrough and the <a target="_blank" rel="noreferrer" href="https://www.redfin.com/CA/Pasadena/601-S-El-Molino-Ave-91106/home/7189268">listing photos</a>. The front and rear outdoor areas are shown together for convenience.</p>
    <p>Frames include more than the mattress. The <a href="https://www.ikea.com/us/en/files/pdf/c3/90/c3902ea7/harlanda_june_2022_np.pdf#page=3" target="_blank" rel="noreferrer">IKEA sleeper</a> starts at 115″ wide and opens to 95⅝″ deep. The <a href="https://www.onepeloton.com/bike-redesign" target="_blank" rel="noreferrer">Peloton</a> uses the Original Bike dimensions.</p>
    <p>Orange outlines indicate possible overlaps. These checks cover approximate footprints and heights. Check actual clearances, door swings, access and space for exercise on site.</p>`)
}
function download(url,name){
  const link=document.createElement('a')
  link.href=url;link.download='el-molino-'+name;link.click()
}
$('#load').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try{
    if(file.size>1500000)throw Error()
    const data=await file.text()
    parseLayout(data)
    edit(()=>{unpack(data);select(null)})
    notify('Layout imported')
  }catch{notify('Choose a valid El Molino layout file.')}
}
function run(action,value,b){
  if(comparison && !['compare','variant','apply-living','cancel-compare','close','walls','option','2d','3d','fit','plus','minus','full'].includes(action))endComparison()
  const i=active()
  switch(action){
    case 'compare':
      if(modal.open)modal.close()
      if(comparison){endComparison();break}
      document.body.classList.remove('folded')
      storing=false;moveTo(1)
      previewLiving(-1)
      break
    case 'variant':previewLiving(+value);break
    case 'apply-living':endComparison(true);break
    case 'cancel-compare':endComparison();break
    case 'undo':timeTravel(past,future);break
    case 'redo':timeTravel(future,past);break
    case 'expand':document.body.classList.remove('folded');break
    case 'collapse':document.body.classList.add('folded');break
    case 'help':help();break
    case 'layouts':showLayouts();break
    case 'preset':
      modal.close()
      edit(()=>{items=preset(+value);notes={};storing=false;moveTo(presets[value].floor||1);view.reset()})
      notify(presets[value].name+' layout loaded')
      break
    case 'load-copy':{
      modal.close()
      const data=saved[value].json
      try{parseLayout(data);edit(()=>{unpack(data);select(null)})}catch{notify('Unable to load that layout.')}
      break
    }
    case 'delete-copy':{
      const updated=saved.filter((_,j)=>j!==+value)
      if(!confirm('Delete the saved copy “'+saved[value].name+'”?'))break
      localStorage.setItem(savedKey,JSON.stringify(updated))
      saved=updated;showLayouts();break
    }
    case 'export':
      popup(b,[['json','Export layout','FileJson'],['png','Save view as PNG','Image'],['import','Import layout','Upload']],null,mode=>{
        if(mode==='import')$('#load').click()
        else if(mode==='json')download('data:application/json;charset=utf-8,'+encodeURIComponent(pack()),'layout.json')
        else download(view.image(),floorNames[floor].toLowerCase().replace(' ','-')+'.png')
      })
      break
    case 'floor':popup(b,floorNames.slice(1).map((name,j)=>[j+1,name,['House','Layers2','Trees','CarFront'][j]]),floor,moveTo);break
    case 'storage':
      storing=!storing
      document.body.classList.remove('folded')
      selection=null;setTool('select');updatePanel();panel.scrollTop=0
      break
    case 'note':{
      const n=$('#note-'+value)
      n.scrollIntoView({block:'nearest'})
      panel.querySelectorAll('.focused').forEach(el=>el.classList.remove('focused'))
      n.classList.add('focused')
      n.querySelector('textarea').focus({preventScroll:true})
      break
    }
    case 'reset-notes':edit(()=>{for(const p of storage[floor])delete notes[p.key]});break
    case 'bench-position':case 'stow':{
      const piece=items.find(o=>o.id===value)
      if(!piece||piece.floor!==1||!gymBay[piece.type])return
      const moving=action==='bench-position'
      const next={...piece}
      if(moving)Object.assign(next,benchTarget(piece))
      else if(piece.stowed)delete next.stowed
      else next.stowed=gymBay[piece.type].key
      if(!next.stowed && bad(next).length){
        if(!moving)place(next)
        if(bad(next).length)return notify('Clear some floor space first.')
      }
      edit(()=>{
        items[items.indexOf(piece)]=next
        if(selection===piece.id && next.stowed){selection=null;storing=true;panel.scrollTop=0}
      })
      if(!moving)notify(next.stowed?'Stored in '+gymBay[piece.type].title.toLowerCase()+'. Open Storage to take it out.':piece.name+' back on the floor')
      break
    }
    case 'laundry':
      edit(()=>{
        const washer=makeItem('washer',1,343,162,90)
        items.push(washer,makeItem('dryer',1,343,196,90));select(washer.id)
      })
      break
    case 'walls':
      popup(b,Object.entries(wallNames).map(([key,name],j)=>[key,name,['BoxSelect','Box','SquareDashed'][j]]),walls,mode=>{
        walls=mode;view.setWalls(mode);$('#wall').textContent=wallNames[mode]
      });break
    case '2d':case '3d':
      plan=action==='2d'
      act('2d').setAttribute('aria-pressed',plan)
      act('3d').setAttribute('aria-pressed',!plan)
      act('walls').hidden=plan
      view.setPlan(plan)
      if(comparison)view.living(reverseView())
      hint(0);break
    case 'fit':view.reset();hint(0);break
    case 'plus':case 'minus':view.changeZoom(action==='plus'?1.18:1/1.18);break
    case 'full':
      if(document.fullscreenElement)document.exitFullscreen()
      else document.documentElement.requestFullscreen?.().catch(()=>notify('Full screen is unavailable in this browser'))
      break
    case 'select':case 'pan':case 'measure':setTool(tool===action?'select':action);break
    case 'rooms':
      rooms=!rooms
      if(rooms){select(null);setTool('select')}
      view.setRooms(rooms);b?.blur();act('rooms').setAttribute('aria-pressed',rooms);break
    case 'category':popup(b,categories.map((c,j)=>[j,c]),category,n=>{category=n;renderCatalog();$('#catalog').scrollTop=0});break
    case 'placed':case 'catalog':
      placed=action==='placed';category=0;search.value='';renderCatalog();$('#catalog').scrollTop=0;break
    case 'add':addItem(value);break
    case 'pick':select(value);break
    case 'close':if(modal.open){modal.close();break}if(comparison){endComparison();break}select(null);break
    case 'back':select(null);break
    case 'focus':view.focus(i);break
    case 'remove':if(i)edit(()=>{items=items.filter(o=>o.id!==i.id);select(null)});break
    case 'copy':
      if(i)edit(()=>{
        const dupe={...i,id:uid(),x:i.x+10,z:i.z+10}
        place(dupe);items.push(dupe);select(dupe.id)
      });break
    case 'rotate':if(i)change({angle:(i.angle+(value==='reverse'?45:315))%360});break
    case 'flip':change({flipped:!i.flipped});break
    case 'sleeper':change({open:!i.open});break
    case 'guest-swap':{
      const next=guestSwap(items,i)
      if(!next)break
      if(next.some((piece,j)=>piece!==items[j]&&conflicts(piece,next).length))return notify('Clear the space beside the guest bed first.')
      edit(()=>{items=next})
      break
    }
    case 'color':change({color:value});break
    case 'defaults':{
      const {w,h,d,color}=byType[i.type];change({w,h,d,color});break
    }
    case 'mount':{
      const type=i.type==='tv'?'mounted':'tv'
      const tv={...i,type,d:byType[type].d,lift:byType[type].lift,name:byType[type].name}
      if(type==='mounted')Object.assign(tv,nearestWall(tv))
      else{
        const stand=items.find(o=>o.floor===floor&&o.type==='console'&&o.w>=tv.w&&o.d>=tv.d)
        if(isFireplaceMount(i)&&stand)Object.assign(tv,{x:stand.x,z:stand.z,angle:stand.angle})
        clampItem(tv);surface(tv)
        if(bad(tv).length)place(tv)
      }
      change(tv);break
    }
    case 'mantel':{
      const pose=isFireplaceMount(i)?adjacentWallMount(i):fireplaceMount(i)
      if(!pose)return notify('This TV does not fit the modeled wall.')
      const hits=bad({...i,...pose})
      if(hits.length)return notify('Position blocked by '+hits.join(', '))
      change(pose)
      break
    }
    case 'snap':change(nearestWall(i));break
    case 'clear-table':
      edit(()=>{
        for(const t of items.filter(o=>o.type==='coffee'&&o.floor===floor&&bad(o).includes(i.name))){
          // Park beyond the chaise so the aisle at the foot of the bed stays open.
          const a=i.angle*Math.PI/180
          const u=(i.flipped?-1:1)*i.w*.33
          const v=i.d/2+Math.max(t.w,t.d)/2+11
          const p={...t,x:i.x+u*Math.cos(a)+v*Math.sin(a),z:i.z-u*Math.sin(a)+v*Math.cos(a)}
          if(!bad(p).length)Object.assign(t,p)
          else place(t)
        }
      });break
  }
}
document.addEventListener('pointerdown',e=>{
  if(!menu.contains(e.target)&&!menuButton?.contains(e.target))menu.hidden=true
})
window.addEventListener('resize',()=>menu.hidden=true)
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-action]')
  if(b)run(b.dataset.action,b.dataset.value,b)
  if(e.target===modal){
    const r=modal.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
  }
})
document.addEventListener('keydown',e=>{
  if(modal.open)return
  if(e.target.matches('input,textarea,select')){
    if(e.key==='Escape'||(e.key==='Enter'&&!e.target.matches('textarea')))e.target.blur()
    return
  }
  const ctrl=e.ctrlKey||e.metaKey, key=e.key.toLowerCase()
  const command=ctrl?({z:e.shiftKey?'redo':'undo',y:'redo',d:'copy',s:'layouts'})[key]:
    ({'0':'fit','+':'plus','=':'plus','-':'minus',r:'rotate',h:'pan',m:'measure',v:'select',l:'rooms','?':'help',delete:'remove',backspace:'remove'})[key]
  if(key==='escape'){menu.hidden=true;if(comparison)endComparison();setTool('select');select(null)}
  else if(command){e.preventDefault();run(command,e.shiftKey?'reverse':'')}
  else if(active()&&key.startsWith('arrow')){
    e.preventDefault()
    const [x,z]={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key]
    const step=e.shiftKey?12:1
    change({x:active().x+x*step,z:active().z+z*step})
  }
})
refresh(false)
