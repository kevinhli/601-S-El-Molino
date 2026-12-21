import * as T from 'three'
import { ambientPass } from './ambient.js'
import { buildHouse } from './house.js'
import { buildOutdoor } from './outdoor.js'
import { buildGarage } from './garage.js'
import { buildFurniture } from './furniture.js'
import { clamp, feet, dimensions } from './catalog.js'
import { isFireplaceMount } from './placement.js'

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const rad = Math.PI/180
const roomNames = {
  3: [['Front terrace',-36,55,'Est. 5′6″ × 8′8″'],['Porch',83,32,'Entry steps'],['Rear landing',186,151,'Est. 4′9″ × 10′3″']],
  4: [['Garage',114,114,'Est. 18′ × 18′']],
  1: [['Living',146,134,'14′8″ × 27′0″'],['Kitchen',432,63,'10′8″ × 9′9″'],['Dining',425,155,'6′1″ × 11′1″'],['WC',330,30,'4′6″ × 5′6″']],
  2: [['Primary bedroom',107,150,'12′7″ × 15′9″'],['Bath',96,27,'5′2″ × 15′9″'],['Walk-in',226,164,'9′1″ × 5′7″'],['Loft',320,152,'9′9″ × 9′6″'],['Bedroom 2',443,142,'12′7″ × 9′7″'],['Bath',440,27,'5′2″ × 9′2″']]
}

// Canvas alpha maps create a soft contact shadow even under low, broad objects.
function shade(w,d,opacity,blur,notch=false,round=false){
  const bitmap=document.createElement('canvas'), pad=blur*2
  bitmap.width=Math.ceil((w+pad*2)*2)
  bitmap.height=Math.ceil((d+pad*2)*2)
  const c=bitmap.getContext('2d')
  c.scale(2,2)
  c.filter='blur('+blur*2+'px)'
  c.fillStyle='#352414'
  c.beginPath()
  if(round) c.ellipse(w/2+pad,d/2+pad,w/2,d/2,0,0,Math.PI*2)
  else if(notch) {
    c.rect(pad,pad+41,w,d-41)
    c.rect(pad+120,pad,w-120,41)
  } else c.rect(pad,pad,w,d)
  c.fill()
  const map = new T.CanvasTexture(bitmap)
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(w+2*pad,d+2*pad),new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false}))
  mesh.rotation.x=-Math.PI/2
  mesh.userData.shadow=true
  mesh.raycast=()=>{}
  return mesh
}

function pieceObject(i) {
  const g=new T.Group()
  const model=buildFurniture(i)
  g.add(model)
  if(!i.lift && i.type!=='rug') {
    const round=['plant','coffee','side','lamp','swivel','round'].includes(i.type)
    const s=shade(i.w*(i.type==='plant'?.5:.95), i.d*(i.type==='sofa'?.63:i.type==='plant'?.5:.94),.25,3.4,false,round)
    s.position.set(0,.61,i.type==='sofa'?-i.d*.19:0)
    g.add(s)
    if(i.type==='sofa'){
      const chaise=shade(i.w*.28,i.d*.45,.22,3.5)
      chaise.position.set(i.w*(i.flipped?-.29:.29),.61,i.d*.25)
      g.add(chaise)
    }
  }
  g.userData.id=i.id
  return g
}

function release(g) {
  g.traverse(child=>{
    if(child.userData.shadow) child.material.map.dispose()
    child.geometry?.dispose()
    child.material?.dispose()
  })
}

export function createView(canvas, callbacks) {
  const stage=canvas.parentElement
  const renderer=new T.WebGLRenderer({canvas, antialias:true, alpha:true, preserveDrawingBuffer:true})
  renderer.setPixelRatio(Math.min(2,Math.max(1.5,window.devicePixelRatio)))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  const render=ambientPass(renderer)
  const camera=new T.OrthographicCamera(-1,1,1,-1,10,3200)
  const key=new T.DirectionalLight(0xfff5e3,2.05)
  key.position.set(-70,550,360)
  key.target.position.set(245,0,107)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-334,right:334,top:324,bottom:-324,near:10,far:1260})
  key.shadow.mapSize.set(2048,2048)
  key.shadow.bias=-.00012
  key.shadow.normalBias=.42
  const fill=new T.DirectionalLight(0xfff9ef,.62)
  fill.position.set(1,.6,-.4)
  scene.add(key,key.target,fill,new T.HemisphereLight(0xf7f9ff,0xffe3c6,1.85))
  const objects=new Map(), houses={}
  let level=0,house, plan=false, walls='auto', mantelTV=false
  let w=0,h=0, scale=1, zoom=1, yaw, elevation, center, tool='select', selected=null, showRooms=false
  let shot=0, gesture=null, points=[], hover=null, warning=false
  let pins=[], comparing=false
  const ray=new T.Raycaster(), eye=V(),right=V(), up=V()
  const overlay=document.querySelector('#overlay'), labels=document.querySelector('#labels')
  const compass=document.querySelector('#bearing'), popup=document.querySelector('#quick')
  function invalidate(){
    if(!shot) shot=requestAnimationFrame(draw)
  }
  function sync(floor, items) {
    if(level!==floor){
      if(house)scene.remove(house.group)
      level=floor
      if(!houses[floor]){
        const shell=level===4?buildGarage():level===3?buildOutdoor():buildHouse(level)
        for(const [size,opacity] of [[11,.19],[3,.21]]){
          const rects=level===4?[[233,243,111,-8,116]]:level===3?[[68,106,-33,-39,52],[120,58,60,-39,29],[116,217,214,-39,108]]:[[497,219,248,-7,110]]
          for(const [width,depth,x,y,z] of rects){
            const s=shade(width,depth,opacity,size,level===1)
            s.position.set(x,y,z)
            shell.group.add(s)
          }
        }
        houses[floor]=shell
      }
      house=houses[floor]
      scene.add(house.group)
      reset()
    }
    mantelTV=level===1 && items.some(isFireplaceMount)
    const ids=new Set()
    for(const i of items){
      if(i.floor!==level||i.stowed)continue
      ids.add(i.id)
      const style=[i.type,i.w,i.h,i.d,i.color,i.flipped,i.open,!!i.lift].join('_')
      let obj=objects.get(i.id)
      if(obj?.userData.style!==style){
        if(obj){scene.remove(obj);release(obj)}
        obj=pieceObject(i)
        obj.userData.style=style
        scene.add(obj)
        objects.set(i.id,obj)
      }
      obj.position.set(i.x,i.lift,i.z)
      obj.rotation.y=i.angle*rad
    }
    for(const [id,obj] of objects){
      if(!ids.has(id)){
        scene.remove(obj)
        release(obj)
        objects.delete(id)
      }
    }
    invalidate()
  }

  function reset(){
    yaw=plan?0:level===4?.52:level===3?-.48:level===1?.5:-.535
    elevation=plan?Math.PI/2:.79
    center=V(level===3?104:level===4?110:247.5,plan?0:39,level===4?116:108.5)
    zoom=1
    points=[]; hover=null
    invalidate()
  }
  function cameraUpdate(){
    const s=Math.sin(elevation),c=Math.cos(elevation)
    eye.set(c*Math.sin(yaw),s,c*Math.cos(yaw))
    right.set(Math.cos(yaw),0,-Math.sin(yaw))
    up.crossVectors(eye,right)
    if(plan)eye.set(0,1,0)
    camera.up.copy(up)
    camera.position.copy(center).addScaledVector(eye,1500)
    camera.lookAt(center)
    // Establish one fixed orbit scale so the model doesn't breathe as it turns.
    const padX=w<560?20:Math.max(46,w*.073), padY=h<540?100:136
    const spanX=level===3?(plan?365:405):level===4?(plan?255:333):plan?510:525
    const spanY=plan?250:level===3?360:level===4?325:394
    scale=zoom*Math.max(.12,Math.min((w-padX)/spanX,(h-padY)/spanY))
    Object.assign(camera,{left:-w/(2*scale),right:w/(2*scale),top:h/(2*scale),bottom:-h/(2*scale)})
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function draw(){
    shot=0
    if(!house||!w||!h)return
    cameraUpdate()
    house.update(eye,plan?'low':walls,!plan && mantelTV)
    render(scene,camera,!plan && w>620)
    compass.style.transform='rotate('+((yaw/rad)+90)+'deg)'
    document.querySelector('#zoom-value').textContent=Math.round(zoom*100)+'%'
    drawOverlay()
  }
  function screen(x,y,z) {
    const p=V(x,y,z).project(camera)
    return [(p.x+1)*w/2,(1-p.y)*h/2]
  }
  function drawOverlay(){
    popup.hidden=true
    let svg='', html=''
    for(const [index,pin] of pins.entries()){
      const [x,y]=screen(pin.x,plan?0:pin.y,pin.z)
      html+='<button class="pin" title="'+pin.title+'" data-action="note" data-value="'+index+'" style="left:'+x+'px;top:'+y+'px">'+(index+1)+'</button>'
    }
    function tag([x,y],str,cls=''){
      html+='<div class="'+cls+'" style="left:'+x+'px;top:'+y+'px">'+str+'</div>'
    }
    if(showRooms && !selected && tool!=='measure'){
      for(const [title,x,z,dim] of roomNames[level]){
        tag(screen(x,plan?0:30,z),title+'<small>'+dim+'</small>','room')
      }
    }
    if(selected && tool==='select'){
      const i=selected
      const {w:width,d,x,z,lift,h:height}=i
      const a=i.angle*rad
      const point=(u,v,y)=>screen(x+Math.cos(a)*u+Math.sin(a)*v,y,z-Math.sin(a)*u+Math.cos(a)*v)
      const f=i.type==='sofa'&&i.open?d*95.625/64.375-d/2:d/2
      const rect=(margin,y)=>[[-width/2-margin,-d/2-margin],[width/2+margin,-d/2-margin],[width/2+margin,f+margin],[-width/2-margin,f+margin]].map(([u,v])=>point(u,v,y))
      let corners=rect(1.5,lift+.75)
      if(i.type==='cornerdesk'||i.type==='sofa'){
        const a=-width/2,b=width/2, back=-d/2, front=d/2
        const mirror=i.flipped?-1:1
        const body=back+(i.type==='sofa'?d*38.625/64.375:Math.min(25,.46*d))
        const inner=i.type==='sofa'?width*16/115:b-Math.min(23,.42*width)
        const outer=i.type==='sofa'?width*50/115:b
        const path=[[a,back],[b,back]]
        if(outer!==b)path.push([b,body],[outer,body])
        path.push([outer,front],[inner,front])
        if(i.type==='sofa'&&i.open)path.push([inner,f],[-outer,f],[-outer,body])
        else path.push([inner,body])
        path.push([a,body])
        corners=path.map(([u,v])=>point(u*mirror,v,lift+.75))
      }
      const tint=warning?'#bb4e28':'#166548'
      const pts=corners.join(' ')
      svg='<polygon points="'+pts+'" fill="'+tint+'" fill-opacity=".045" stroke="white" stroke-width="4"/><polygon points="'+pts+'" stroke="'+tint+'" stroke-width="2" fill="none"/>'
      for(const [u,v] of corners)svg+='<circle cx="'+u+'" cy="'+v+'" r="3.2" fill="'+tint+'" stroke="white" stroke-width="1.4"/>'
      const top=rect(0,lift+height)
      const minY=Math.min(...top.map(p=>p[1]))
      const anchor=screen(x,lift+height,z)
      if(!gesture && anchor[0]>0 && anchor[0]<w && anchor[1]>-30 && anchor[1]<h){
        popup.hidden=false
        popup.style.left=clamp(anchor[0],85,w-85)+'px'
        popup.style.top=clamp(minY-59,67,h-115)+'px'
      }
      if(gesture?.kind==='piece')tag([anchor[0],minY-22],dimensions(i),warning?'warning':'distance')
    }
    if(tool==='measure'){
      const to=points[1]||hover
      if(points[0]&&to){
        const a=points[0],b=to, p=screen(a.x,0,a.z),q=screen(b.x,0,b.z)
        svg+='<path d="M'+p+' L'+q+'" stroke="#fff" stroke-width="5"/><path d="M'+p+' L'+q+'" stroke="#1d6049" stroke-width="2"/>'
        for (const [x,y] of [p,q])svg+='<circle cx="'+x+'" cy="'+y+'" r="4" fill="white" stroke="#1d6049" stroke-width="2"/>'
        tag([(p[0]+q[0])/2,(p[1]+q[1])/2-18],feet(Math.hypot(a.x-b.x,a.z-b.z)),'distance')
      }
    }
    overlay.innerHTML=svg
    labels.innerHTML=html
  }
  function local(e){
    const r=canvas.getBoundingClientRect()
    return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  function screenRay(p){
    ray.setFromCamera({x:p.x/w*2-1,y:1-p.y/h*2},camera)
    return ray
  }
  function ground(p) {
    const {origin,direction}=screenRay(p).ray
    return origin.clone().addScaledVector(direction,-origin.y/direction.y)
  }
  function pick(p){
    if(comparing)return null
    const hits=screenRay(p).intersectObjects([...objects.values()],true)
    if(!hits.length)return null
    let o=hits[0].object
    while(o && !o.userData.id)o=o.parent
    return o?.userData.id
  }
  function changeZoom(amount,p=null){
    const start=p?ground(p):null
    zoom=clamp(zoom*amount,.4,5)
    cameraUpdate()
    if(p)center.add(start.sub(ground(p)))
    invalidate()
  }
  function pan(dx,dy) {
    center.addScaledVector(right,-dx/scale)
    const back=V(-Math.sin(yaw),0,-Math.cos(yaw))
    center.addScaledVector(back,dy/(Math.sin(elevation)*scale))
  }
  const pointers=new Map()
  function pinch(){
    const [a,b]=[...pointers.values()]
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,len:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  canvas.addEventListener('pointerdown',e=>{
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    const start=local(e)
    pointers.set(e.pointerId,start)
    if(pointers.size>=2){
      if(gesture?.kind==='piece'&&gesture.moved)callbacks.end()
      gesture={kind:'pinch',last:pinch()}
      return
    }
    const panMode=e.button!==0||e.shiftKey||tool==='pan'
    const id=panMode||tool!=='select'?null:pick(start)
    const kind=panMode?'pan':tool==='measure'?'measure':id?'piece':plan?'pan':'orbit'
    gesture={kind,id,start,last:start,ground:ground(start),moved:false,panMode}
    if(kind!=='measure')canvas.style.cursor='grabbing'
    invalidate()
  })
  canvas.addEventListener('pointermove',e=>{
    const p=local(e)
    if(pointers.has(e.pointerId))pointers.set(e.pointerId,p)
    if(!gesture){
      if(tool==='measure'){
        hover=ground(p)
        if(points.length===1)drawOverlay()
      }
      canvas.style.cursor=tool==='measure'?'crosshair':tool==='select'&&pick(p)?'move':'grab'
      return
    }
    const g=gesture
    if(g.kind==='pinch'){
      if(pointers.size<2)return
      const cur=pinch()
      pan(cur.x-g.last.x,cur.y-g.last.y)
      changeZoom(cur.len/g.last.len,cur)
      g.last=cur
      return
    }
    if(!g.moved && Math.hypot(p.x-g.start.x,p.y-g.start.y)<4)return
    const dx=p.x-g.last.x,dy=p.y-g.last.y
    g.last=p
    if(g.kind==='piece'){
      if(!g.moved)callbacks.start(g.id)
      const diff=ground(p).sub(g.ground)
      callbacks.move(diff.x,diff.z,e.altKey)
    } else if(g.kind==='orbit'){
      yaw-=dx*.007
      elevation=clamp(elevation+dy*.006,.16,1.54)
    } else if(g.kind==='pan')pan(dx,dy)
    else if(g.kind==='measure'){
      if(!g.moved)points=[g.ground]
      hover=ground(p)
    }
    g.moved=true
    invalidate()
  })
  function pointerUp(e){
    pointers.delete(e.pointerId)
    const g=gesture
    if(!g)return
    gesture=null
    if(g.kind==='piece'&&g.moved)callbacks.end()
    else if(g.kind==='measure'){
      const p=ground(local(e))
      if(points.length===1)points.push(p)
      else points=[p]
      hover=p
      callbacks.measure(points.length)
    }else if(!comparing && !g.panMode && !g.moved && g.kind!=='pinch') callbacks.select(g.id)
    canvas.style.cursor=tool==='measure'?'crosshair':'grab'
    invalidate()
  }
  canvas.addEventListener('pointerup',pointerUp)
  canvas.addEventListener('pointercancel',pointerUp)
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    changeZoom(Math.exp(-clamp(e.deltaY,-170,170)*.00155),local(e))
  },{passive:false})
  new ResizeObserver(()=>{
    w=canvas.clientWidth; h=canvas.clientHeight
    renderer.setSize(w,h,false)
    invalidate()
  }).observe(stage)
  return {
    sync, reset, changeZoom, groundAt:e=>ground(local(e)), center:()=>ground({x:w/2,y:h/2}),
    setComparing(enabled){comparing=enabled},
    living(reverse){
      reset()
      yaw=plan?0:reverse?Math.PI+.34:.4
      center=V(100,plan?0:35,125)
      zoom=plan?1.22:1.5
      if(w<600)zoom=1.68
      invalidate()
    },
    select(item,bad){selected=item;warning=bad;invalidate()},
    setTool(value){tool=value;points=[];hover=null;invalidate()},
    setPlan(on){plan=on;reset()},
    setRooms(on){showRooms=on;invalidate()},
    setPins(list){pins=list;invalidate()},
    setWalls(value){walls=value;invalidate()},
    focus(i){center=V(i.x,plan?0:Math.min(38,i.lift+i.h/2),i.z);zoom=1.9;invalidate()},
    image(){
      draw()
      const result=document.createElement('canvas')
      result.width=canvas.width;result.height=canvas.height
      const ctx=result.getContext('2d')
      ctx.fillStyle='#f5f5f1'
      ctx.fillRect(0,0,result.width,result.height)
      ctx.drawImage(canvas,0,0)
      return result.toDataURL('image/png')
    }
  }
}
