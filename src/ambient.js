import * as T from 'three'

// The orthographic depth buffer is linear in inches. A short, depth-aware
// spiral adds ambient shade at corners without darkening distant layers.
export function ambientPass(renderer) {
  const target=new T.WebGLRenderTarget(1,1,{
    samples:4, colorSpace:T.SRGBColorSpace, depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const size=new T.Vector2()
  const material=new T.ShaderMaterial({
    uniforms:{colorMap:{value:target.texture}, depthMap:{value:target.depthTexture}, pixels:{value:0}, depthRange:{value:0}},
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D colorMap,depthMap;
      uniform float pixels,depthRange;
      void main(){
        vec4 original=texture2D(colorMap,vUv);
        float z=texture2D(depthMap,vUv).x;
        vec2 inverseSize=1./vec2(textureSize(depthMap,0));
        float dx1=z-texture2D(depthMap,vUv-vec2(inverseSize.x,0.)).x;
        float dx2=texture2D(depthMap,vUv+vec2(inverseSize.x,0.)).x-z;
        float dy1=z-texture2D(depthMap,vUv-vec2(0.,inverseSize.y)).x;
        float dy2=texture2D(depthMap,vUv+vec2(0.,inverseSize.y)).x-z;
        vec2 slope=vec2(abs(dx1)<abs(dx2)?dx1:dx2,abs(dy1)<abs(dy2)?dy1:dy2);
        vec3 normal=normalize(vec3(slope*depthRange*pixels,1.));
        float shadow=0.;
        if(z<.9999){
          float rotation=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
          vec2 dir=vec2(cos(rotation),sin(rotation));
          for(int i=0;i<32;i++){
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
            float f=(float(i)+.5)/32.;
            vec2 delta=round(dir*(1.2+f*f*13.*pixels));
            float sampleZ=texture2D(depthMap,vUv+delta*inverseSize).x;
            vec3 offset=vec3(delta/pixels,(z-sampleZ)*depthRange);
            float len=length(offset);
            shadow+=max(0.,dot(normal,offset)/max(len,.01)-.095)*(1.-smoothstep(2.,19.,len));
          }
        }
        gl_FragColor=vec4(original.rgb*max(.40,1.-shadow*.076),original.a);
        #include <colorspace_fragment>
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  const flatCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  return (scene,camera,enabled)=>{
    renderer.getDrawingBufferSize(size)
    if(!enabled||size.x*size.y>5800000){
      renderer.render(scene,camera)
      return
    }
    target.setSize(size.x,size.y)
    material.uniforms.pixels.value=size.x/(camera.right-camera.left)
    material.uniforms.depthRange.value=camera.far-camera.near
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(quad,flatCamera)
  }
}
