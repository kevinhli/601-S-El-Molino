// Re-render catalog images from the same meshes used by the editor.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdir,writeFile } from 'node:fs/promises'
const server=await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
try{
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'src/mark.svg')
  const images=await page.evaluate(async()=>{
    const {catalog}=await import('/src/catalog.js')
    const {buildFurniture}=await import('/src/furniture.js')
    const T=await import('/node_modules/three/build/three.module.js')
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-68,68,50,-50,1,1300)
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,canvas:document.createElementNS('http://www.w3.org/1999/xhtml','canvas')})
    renderer.setSize(544,400)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    const key=new T.DirectionalLight(0xfff6e5,2.35)
    key.position.set(-130,240,164)
    key.castShadow=true
    key.shadow.mapSize.set(1024,1024)
    Object.assign(key.shadow.camera,{left:-90,top:90,right:90,bottom:-90})
    key.shadow.normalBias=.23
    const rim=new T.DirectionalLight(0xffffff,1.25)
    rim.position.set(120,80,-100)
    const ground=new T.Mesh(new T.PlaneGeometry(350,350),new T.ShadowMaterial({opacity:.04}))
    ground.rotation.x=-Math.PI/2
    ground.receiveShadow=true
    scene.add(key,rim,new T.HemisphereLight(0xfbfaff,0xffe1c8,1.45),ground)
    let output={}
    for(const item of catalog){
      const g=buildFurniture(item)
      scene.add(g)
      const yaw=(item.type==='bike'?-2.14:item.type==='sofa'?-.52:.57)
      const y=['rug','cornerdesk'].includes(item.type)?.72:.39
      camera.position.set(400*Math.sin(yaw),400*y,400*Math.cos(yaw))
      camera.lookAt(0,0,0)
      camera.updateMatrixWorld()
      const bounds=new T.Box3(),pt=new T.Vector3()
      g.updateMatrixWorld()
      g.traverse(mesh=>{
        if(!mesh.isMesh)return
        const attr=mesh.geometry.attributes.position
        for(let i=0;i<attr.count;i++){
          pt.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
          bounds.expandByPoint(pt)
        }
      })
      const center=bounds.getCenter(new T.Vector3())
      const dim=bounds.getSize(new T.Vector3())
      const h=Math.max(dim.x/1.36,dim.y)*.616
      Object.assign(camera,{left:center.x-h*1.36,right:center.x+h*1.36,top:center.y+h*.98,bottom:center.y-h*1.02})
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      const cvs=document.createElementNS('http://www.w3.org/1999/xhtml','canvas')
      cvs.width=340;cvs.height=250
      const ctx=cvs.getContext('2d')
      ctx.imageSmoothingQuality='high'
      // Soft contact where the object sits on the catalog surface.
      const falloff=ctx.createRadialGradient(0,0,0,0,0,1)
      falloff.addColorStop(0,'rgba(50,33,14,.21)')
      falloff.addColorStop(1,'rgba(50,33,14,0)')
      ctx.save()
      ctx.translate(170,110+(center.y/h)*125)
      ctx.scale(125*Math.min(1,dim.x/h*.53),35)
      ctx.fillStyle=falloff
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
      ctx.drawImage(renderer.domElement,0,0,340,250)
      output[item.type]=cvs.toDataURL('image/webp',.92).split(',')[1]
      scene.remove(g)
    }
    return output
  })
  await mkdir('src/thumbs',{recursive:true})
  for(const [key,value] of Object.entries(images))await writeFile('src/thumbs/'+key+'.webp',Buffer.from(value,'base64'))
  console.log('Rendered',Object.keys(images).length,'thumbnails')
} finally {
  await browser.close()
  await server.close()
}
