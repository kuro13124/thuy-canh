import {DoubleSide,FramebufferTexture,FrontSide,LinearFilter,MathUtils,Matrix4,MeshStandardMaterial,ShaderMaterial,Vector2,Vector4} from 'three';

// Reflect the existing room environment once. Weight that reflection by the
// dielectric Fresnel term while alpha blending the contents behind the pane.
// This avoids a second scene render for each transparent wall on mobile.
export function aquariumGlass(material){
  if(material.name==='Glass cross section'){
    material.color.setHex(0x85ac9f);material.opacity=.56;return;
  }
  if(material.name==='Clear silicone seam'){
    material.color.setHex(0xa0afa6);material.opacity=.34;return;
  }
  if(material.name!=='Polished low iron glass')return;
  material.color.setHex(0xf8faf8);
  material.metalness=1;material.roughness=.034;
  material.transparent=true;material.opacity=.042;material.side=FrontSide;
  material.depthWrite=false;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float angle=1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
      diffuseColor.a=opacity+(1.-opacity)*pow(angle,5.);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>'aquarium-glass-fresnel';
}

// Copy just the visible aquarium into GPU memory, before either water surface
// draws. The same pixels serve the top and side panes without re-rendering the
// room, reading pixels back to JS, or displacing the touch placement geometry.
export function waterBackground(tank){
  const uniforms={backdrop:{value:null},captureRect:{value:new Vector4()},screenSize:{value:new Vector2()},
    refractionWeight:{value:0},maxDisplacement:{value:0}};
  const clip=new Matrix4(),corners=Array.from({length:8},()=>new Vector4()),origin=new Vector2();
  let texture=null,frame=-1;
  function capture(renderer,scene,camera){
    if(frame===renderer.info.render.frame)return;
    frame=renderer.info.render.frame;
    const rect=uniforms.captureRect.value,size=uniforms.screenSize.value;
    rect.z=0;uniforms.refractionWeight.value=0;
    if(renderer.getRenderTarget())return;
    renderer.getDrawingBufferSize(size);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.matrixWorld);
    let left=size.x,right=0,bottom=size.y,top=0;
    function include(x,y,w){
      const px=(x/w*.5+.5)*size.x,py=(y/w*.5+.5)*size.y;
      left=Math.min(left,px);right=Math.max(right,px);bottom=Math.min(bottom,py);top=Math.max(top,py);
    }
    for(let i=0;i<8;i++){
      corners[i].set(i&1?tank.max.x:tank.min.x,i&2?tank.fullSurface:tank.floor,
        i&4?tank.max.z+tank.bow:tank.min.z,1).applyMatrix4(clip);
    }
    // Keep the projected bounds continuous when the camera passes a corner.
    // Simply dropping that corner can move the captured image across the tank.
    for(let i=0;i<8;i++){
      const a=corners[i];if(a.w<camera.near)continue;
      include(a.x,a.y,a.w);
      for(let bit=1;bit<=4;bit*=2){
        const b=corners[i^bit];if(b.w>=camera.near)continue;
        const t=(camera.near-a.w)/(b.w-a.w);
        include(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y),camera.near);
      }
    }
    left=Math.max(0,left);bottom=Math.max(0,bottom);right=Math.min(size.x,right);top=Math.min(size.y,top);
    if(right<=left||top<=bottom)return;
    const dpr=renderer.getPixelRatio(),area=(right-left)*(top-bottom)/(dpr*dpr);
    const weight=MathUtils.smoothstep(area,6400,32400);
    if(!weight)return;
    uniforms.refractionWeight.value=weight;
    const displacement=12*dpr;uniforms.maxDisplacement.value=displacement;
    const bucket=span=>Math.min(896,Math.ceil((span+4*displacement+4)/128)*128);
    const width=Math.min(size.x,Math.max(texture?.image.width||0,bucket(right-left)));
    const height=Math.min(size.y,Math.max(texture?.image.height||0,bucket(top-bottom)));
    if(!texture||texture.image.width!==width||texture.image.height!==height){
      texture?.dispose();texture=new FramebufferTexture(width,height);
      texture.minFilter=texture.magFilter=LinearFilter;uniforms.backdrop.value=texture;
    }
    origin.set(Math.round(Math.max(0,Math.min(size.x-width,(left+right-width)*.5))),
               Math.round(Math.max(0,Math.min(size.y-height,(bottom+top-height)*.5))));
    renderer.copyFramebufferToTexture(texture,origin);
    rect.set(origin.x,origin.y,width,height);
  }
  return {uniforms,capture,dispose(){texture?.dispose();texture=null;}};
}

const refraction=`uniform sampler2D backdrop;uniform vec4 captureRect;uniform vec2 screenSize;
  uniform float refractionWeight,maxDisplacement;
  void transmit(inout vec4 layer,vec3 entry,vec3 face, float pathLength,mat4 projection){
    if(captureRect.z<1.)return;
    vec3 incident=normalize(entry);
    vec3 direction=refract(incident,face,.7502);
    vec4 projected=projection*vec4(entry+direction*clamp(.34*pathLength,0.,.12),1.);
    vec2 shift=(projected.xy/projected.w*.5+.5)*screenSize-gl_FragCoord.xy;
    vec2 pixel=gl_FragCoord.xy-captureRect.xy;
    vec2 edge=min(pixel,captureRect.zw-pixel);
    float margin=min(edge.x,edge.y);
    if(margin<=1.)return;
    float coverage=smoothstep(1.,3.,margin);
    // Scale the optical displacement itself. Blending two displaced images
    // produces doubled fish and filter slats that shift while walking.
    shift*=refractionWeight*smoothstep(1.,2.*maxDisplacement+1.,margin)
      *min(1.,maxDisplacement/max(.001,length(shift)));
    pixel+=shift;
    vec3 behind=texture2D(backdrop,clamp(pixel/captureRect.zw,0.,1.)).rgb;
    float alpha=layer.a+(1.-layer.a)*coverage;
    layer.rgb=mix(layer.rgb,behind,(1.-layer.a)*coverage/max(.0001,alpha));
    layer.a=alpha;
  }`;

export function waterHaze(ecology){
  const suspended=(ecology?.waste??0)*.75+(ecology?.husbandry?.leftovers??0)*.4;
  return MathUtils.clamp((suspended-12)/64,0,1);
}

const waterAbsorption=`uniform float haze;
  float waterPath(vec3 point,vec3 ray,vec3 lo,vec3 hi){
    vec3 farFace=mix(lo,hi,step(vec3(0.),ray));
    vec3 run=abs(farFace-point)/max(abs(ray),vec3(.0001));
    return min(run.x,min(run.y,run.z));
  }
  vec4 waterScatter(float depth){
    vec3 scatter=mix(vec3(.055,.145,.110),vec3(.172,.224,.107),haze);
    return vec4(scatter,1.-exp(-(.48+.82*haze)*depth));
  }`;

export function waterVolume(tank,background,haze={value:0}){
  const far=tank.max.clone();far.y=tank.surface;far.z+=tank.bow;
  const near=tank.min.clone();near.y=tank.floor;
  return new ShaderMaterial({
    transparent:true,depthWrite:false,side:FrontSide,
    userData:{unity:{mode:'water',color:[.13,.31,.28],alpha:.145}},
    uniforms:{boundMin:{value:near},boundMax:{value:far},haze,...background.uniforms},
    vertexShader:`varying vec3 point,eye,entry,face;
      void main(){point=position;eye=inverse(modelViewMatrix)[3].xyz;
        entry=(modelViewMatrix*vec4(position,1.)).xyz;face=normalMatrix*normal;
        gl_Position=projectionMatrix*vec4(entry,1.);}`,
    fragmentShader:refraction+waterAbsorption+`uniform vec3 boundMin,boundMax;uniform mat4 projectionMatrix;
      varying vec3 point,eye,entry,face;
      void main(){
        float depth=waterPath(point,normalize(point-eye),boundMin,boundMax);
        gl_FragColor=waterScatter(depth);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        transmit(gl_FragColor,entry,normalize(face),depth,projectionMatrix);
      }`
  });
}

export function waterSurfaceMaterial(clock,circulation,slick,reflection,outlet,level,tank,background,haze={value:0}){
  const material=new MeshStandardMaterial({color:0xffffff,metalness:1,roughness:.064,
    transparent:true,depthWrite:false,side:DoubleSide});
  material.userData.unity={mode:'water',color:[.25,.51,.54],alpha:.25};
  const lo=tank.min.clone();lo.y=tank.floor;
  const hi=tank.max.clone();hi.z+=tank.bow;
  material.forceSinglePass=true;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{waterTime:clock,circulation,slick,outlet,level,haze,
      waterMin:{value:lo},waterMax:{value:hi},
      tankDepth:{value:tank.fullSurface-tank.floor},...reflection,...background.uniforms});
    shader.vertexShader='uniform float level;varying vec3 waterPoint,eyeLocal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        waterPoint=position;waterPoint.y=level;eyeLocal=inverse(modelViewMatrix)[3].xyz-position;`);
    shader.fragmentShader=refraction+waterAbsorption+`uniform mat4 projectionMatrix;uniform float tankDepth,waterTime,circulation,slick,ledSpan,ledRadius,ledPower;
      uniform vec3 led,ledTint,outlet,waterMin,waterMax;varying vec3 waterPoint,eyeLocal;
      \n`+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 p=waterPoint.xz;
        vec2 delta=p-outlet.xz;float r=max(.001,length(delta));
        float wake=circulation*exp(-7.*r)*smoothstep(.001,.023,r);
        vec2 slope=(delta/r)*wake*(.078*cos(104.*r-waterTime*5.2)+.027*cos(153.*r-waterTime*6.7));
        slope+=(.002+.012*circulation)*vec2(cos(48.*p.x+31.*p.y+waterTime*1.5),sin(51.*p.y-26.*p.x-waterTime*1.2));
        vec3 waterNormal=normalize(vec3(-slope.x,1.,-slope.y));
        // Express the analytic local water normal in the view frame. The tank
        // may have been rotated or moved as a unit on its stand.
        vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
        vec2 duvdx=dFdx(p),duvdy=dFdy(p);
        float det=duvdx.x*duvdy.y-duvdx.y*duvdy.x;
        if(abs(det)>1.e-12){
          vec3 tx=normalize((dpdx*duvdy.y-dpdy*duvdx.y)*sign(det));
          vec3 tz=normalize((dpdy*duvdx.x-dpdx*duvdy.x)*sign(det));
          normal=normalize(normal-faceDirection*(slope.x*tx+slope.y*tz));
        }`)
      .replace('#include <opaque_fragment>',`
        vec3 eye=normalize(eyeLocal);
        float incidence=clamp(abs(dot(waterNormal,eye)),0.,1.);
        // F0 at an air/freshwater interface. Under the surface use the
        // critical angle of water for the transition to internal reflection.
        float fresnel=.0204+.9796*pow(1.-incidence,5.);
        if(eye.y<0.)fresnel=mix(1.,fresnel,smoothstep(.653,.674,incidence));
        vec3 lamp=led;lamp.x+=clamp(waterPoint.x-led.x,-ledSpan,ledSpan);
        vec3 toLamp=lamp-waterPoint;
        float lampArea=1.-smoothstep(ledRadius,ledRadius+max(.002,toLamp.y*.72),length(toLamp.xz));
        vec3 halfVector=normalize(normalize(toLamp+vec3(0.,.00001,0.))+eye);
        float ledGlint=ledPower*lampArea*pow(max(dot(waterNormal,halfVector),0.),48.);
        float swirl=sin(dot(p,vec2(22.,5.))+sin(p.y*28.)+waterTime*.06)+.65*cos(p.y*27.-p.x*12.);
        float film=slick*smoothstep(.92-slick*1.6,1.2-slick*.5,swirl);
        vec3 sheen=.42+.18*cos(vec3(.6,2.1,3.9)+swirl*2.7+fresnel*3.);
        outgoingLight=mix(outgoingLight,sheen,film*.68)+ledTint*ledGlint;
        float reflected=clamp(fresnel+film*.42+ledGlint*.25,.02,1.);
        vec4 tint=waterScatter(waterPath(waterPoint,-eye,waterMin,waterMax));
        float scattered=(1.-reflected)*tint.a;
        diffuseColor.a=reflected+scattered;
        outgoingLight=(outgoingLight*reflected+tint.rgb*scattered)/diffuseColor.a;
        #include <opaque_fragment>`)
      .replace('#include <colorspace_fragment>',`#include <colorspace_fragment>
        transmit(gl_FragColor,-vViewPosition,normal,tankDepth,projectionMatrix);`);
  };
  material.customProgramCacheKey=()=>'freshwater-ripple-reflection';
  return material;
}
