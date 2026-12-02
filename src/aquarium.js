import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { itemsById } from './catalog.js';
import { lampsById } from './lighting.js';
import { mountFixture, fixtureMaterials, fixtureIllumination, powerFixture, activeLampView, excludeFixtureLight, photoLampPool } from './fixture-visuals.js';
import { tankEffects } from './aquatic-effects.js';
import { createFilterFlow } from './water-flow.js';
import { waterEquipment } from './water-visuals.js';
import { socialProfile,shoalMotion,shoalHeight,foodFallRate } from './fish-care.js';
import { bindFinRays, fishMaterial } from './fish-motion.js';
import { isLivebearer } from './breeding.js';
import { femaleGeometry, husbandryDecor } from './aquarium-husbandry.js';
import { gardenAnimals, gardenCorners } from './garden-visuals.js';
import { standItem, fitTankStand, photoTankBox, photoFloorPoint, photoRimPoint, photoTrim } from './tank-stands.js';
import { tankSetImage } from './stand-specs.js';
import { studioRoomScene, photoRoom } from './studio-room-scene.js';
import {hardscapeIds,makeRock,sandSpecimen,sandField,updateSandGeometry,prepareSandMaterial,paintPhotoSand} from './hardscape.js';

const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const clamp = THREE.MathUtils.clamp;
const TAU = Math.PI*2;
const asset = (path) => window.AQUASAVE_ASSETS?.[path] || './'+path;
const thumbnail = id => asset('fresh/thumbs/'+id+'.webp');
const loader = new GLTFLoader();
const cache = new Map();
let motionPreference;
const motionSetting = () => motionPreference ||= window.matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion = () => motionSetting().matches;
function positionOf(state,id){
  const point=(state.positions??state.ecology?.layout?.positions)?.[id];
  return Number.isFinite(point?.x)&&Number.isFinite(point?.z)?point:null;
}

function releaseResources(root) {
  const geometry=new Set(), materials=new Set(), textures=new Set();
  root.traverse(obj=>{
    if(obj.isInstancedMesh)obj.dispose();
    if(obj.geometry) geometry.add(obj.geometry);
    for(const m of [].concat(obj.material||[])) {
      materials.add(m);
      for(const val of Object.values(m)) if(val?.isTexture) textures.add(val);
    }
  });
  for(const tex of textures){tex.dispose();tex.source?.data?.close?.();}
  for(const item of materials) item.dispose();
  for(const item of geometry) item.dispose();
}

function prepareTemplate(scene,item,sex) {
  scene.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(scene,true), size=box.getSize(vec());
  if(box.isEmpty()) throw new Error('Mô hình rỗng: '+item.name);
  // Plants and fish share a single coordinate system for vertex animation.
  if(item.kind==='fish'||item.kind==='plant') {
    const flat=new THREE.Group(), replaced=new Set(), transform=new THREE.Matrix4();
    if(item.kind==='fish') {
      const centre=box.getCenter(vec());
      transform.makeScale(1/size.x,1/size.x,1/size.x).multiply(new THREE.Matrix4().makeTranslation(-centre.x,-centre.y,-centre.z));
    }
    scene.traverse(obj=>{
      if(!obj.isMesh) return;
      const geometry=obj.geometry.clone();
      geometry.applyMatrix4(transform.clone().multiply(obj.matrixWorld));
      const membrane=item.kind==='fish'&&obj.material.name.includes('RayMembrane');
      if(sex==='female')femaleGeometry(geometry,item.id,membrane);
      if(membrane)bindFinRays(geometry);
      const mesh=new THREE.Mesh(geometry,obj.material);mesh.name=obj.name;
      flat.add(mesh);replaced.add(obj.geometry);
    });
    for(const g of replaced) g.dispose();
    scene=flat;box.setFromObject(scene,true);
  } else {
    scene.traverse(obj=>{
      if(!obj.isMesh) return;
      const mats=[].concat(obj.material);
      for(const m of mats) {
        if(item.kind==='stand')excludeFixtureLight(m);
        if(item.kind==='tank'&&m.name==='Polished low iron glass'){
          m.opacity=Math.min(m.opacity,.046);
          m.onBeforeCompile=shader=>{
            shader.uniforms.caseMin={value:box.min};
            shader.uniforms.caseSize={value:size};
            shader.vertexShader='varying vec3 glassLocal;uniform vec3 caseMin;uniform vec3 caseSize;\n'+shader.vertexShader
              .replace('#include <begin_vertex>','#include <begin_vertex>\nglassLocal=((modelMatrix*vec4(position,1.)).xyz-caseMin)/caseSize;');
            shader.fragmentShader='varying vec3 glassLocal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',[
              'float grazing=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);',
              'float strip=(glassLocal.x+.48*glassLocal.y-.51)/.19;',
              'float pane=exp(-strip*strip)*smoothstep(.16,.95,glassLocal.y);',
              'outgoingLight+=vec3(.25,.34,.32)*pane;',
              'diffuseColor.a*=.58+grazing*1.55+pane*.80;',
              '#include <opaque_fragment>',
            ].join('\n'));
          };
          m.customProgramCacheKey=()=>'fresh-case-glass';
        }
        if(m.transmission>0) {
          m.transmission=0;m.opacity=clamp(m.opacity*.14,.065,.18);m.transparent=true;
        }
        if(m.transparent && m.opacity<.8) {
          m.depthWrite=false;m.forceSinglePass=true;
          if(item.kind==='filter') m.opacity=Math.min(m.opacity,.22);
        }
      }
      if(mats.every(m=>m.transparent && m.opacity<.8)) obj.renderOrder=4;
    });
  }
  return {root:scene,box,size:box.getSize(vec())};
}

// A thumbnail grid never parses GLBs. A live instance owns one reference, shared
// with its inspector. Release the decoded GLB once the last instance has closed.
function lease(item,sex) {
  const key=sex==='female'?item.id+'-female':item.id;
  let e=cache.get(key);
  if(!e) {
    e={refs:0,template:null,timer:0};
    e.ready=loader.loadAsync(asset('fresh/models/'+item.id+'.glb'))
      .then(gltf=>{e.template=prepareTemplate(gltf.scene,item,sex);return e.template;});
    e.ready.catch(()=>{if(cache.get(key)===e)cache.delete(key);});
    cache.set(key,e);
  }
  e.refs++;clearTimeout(e.timer);
  return {ready:e.ready,release(){
    if(--e.refs>0) return;
    e.timer=setTimeout(()=>{
      if(e.refs) return;
      if(cache.get(key)===e)cache.delete(key);
      e.ready.then(t=>releaseResources(t.root),()=>{});
    },1400);
  }};
}

function plantMaterial(source,clock,box) {
  const m=source.clone();
  m.userData.lowerLeaves={value:1};
  m.onBeforeCompile=s=>{
    s.uniforms.liveTime=clock;s.uniforms.plantFloor={value:box.min.y};
    s.uniforms.plantHeight={value:Math.max(.001,box.max.y-box.min.y)};
    s.vertexShader='uniform float liveTime; uniform float plantFloor; uniform float plantHeight;\n'+s.vertexShader;
    const motion='float h=clamp((position.y-plantFloor)/plantHeight,0.,1.); transformed.x+=sin(liveTime*.85+position.y*21.+position.z*24.)*h*h*plantHeight*.05;transformed.z+=sin(liveTime*.68+position.x*31.)*h*h*plantHeight*.025;';
    s.vertexShader='varying float canopyHeight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+motion+'canopyHeight=h;');
    s.uniforms.lowerLeaves=m.userData.lowerLeaves;
    s.fragmentShader='varying float canopyHeight;uniform float lowerLeaves;\n'+s.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\nfloat fade=(1.-smoothstep(.12,.64,canopyHeight))*(1.-lowerLeaves);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.17,.063),fade*.84);');
  };
  m.customProgramCacheKey=()=>'fresh-motion-plant';
  return m;
}

function instance(item,onLoad,onError,sex) {
  const adultSex=isLivebearer(item.id)?sex||'male':null;
  const ref=lease(item,adultSex), privateMaterials=new Map();
  let active=true;
  const obj={item,sex:adultSex,group:new THREE.Group(),clock:{value:0},model:null,base:null,media:null,
    dispose(){
      if(!active)return;active=false;
      obj.media?.dispose();obj.group.removeFromParent();
      if(obj.mountStone)releasePlantStone(obj);
      for(const m of privateMaterials.values())m.dispose();
      obj.group.clear();ref.release();
    }};
  obj.group.userData.pick=item.id;
  obj.ready=ref.ready.then(base=>{
    if(!active)return;
    obj.base=base;obj.model=base.root.clone(true);
    if(item.kind==='lamp')obj.emitters=fixtureMaterials(obj.model,privateMaterials);
    if(item.kind==='fish'||item.kind==='plant') {
      const material=m=>{
        if(!privateMaterials.has(m))privateMaterials.set(m,item.kind==='fish'
          ? fishMaterial(m,item.id,obj.clock,adultSex==='female') : plantMaterial(m,obj.clock,base.box));
        return privateMaterials.get(m);
      };
      obj.model.traverse(n=>{if(n.isMesh)n.material=Array.isArray(n.material)?n.material.map(material):material(n.material);});
    }
    if(item.kind!=='tank')obj.model.traverse(n=>{
      if(!n.isMesh)return;
      n.castShadow=[].concat(n.material).some(m=>!m.transparent||m.opacity>.78);
      n.receiveShadow=true;
    });
    obj.group.add(obj.model);onLoad?.(obj);
  }).catch(error=>{if(active)onError?.(item,error);});
  return obj;
}

function mediaRack(filter,count,onError) {
  const socket=filter.model.getObjectByName('MediaSocket');
  if(!socket)throw new Error('Thiếu khoang Matrix trong '+filter.item.name);
  const slots=filter.item.mediaSlots;
  const {mediaWidth:w,mediaHeight:h,mediaDepth:d}=socket.userData;
  if(!(w>0 && h>0 && d>0))throw new Error('Kích thước khoang Matrix không hợp lệ.');
  const pieces=[];
  function place(piece,i) {
    const size=piece.base.size;
    let best={scale:0,x:1,y:1,z:1};
    for(let x=1;x<=slots;x++)for(let y=1;y<=slots;y++){
      const z=Math.ceil(slots/(x*y));
      const scale=Math.min(w/(x*size.x),h/(y*size.y),d/(z*size.z));
      if(scale>best.scale)best={scale,x,y,z};
    }
    const col=i%best.x,row=Math.floor(i/best.x)%best.z,tier=Math.floor(i/(best.x*best.z));
    const c=piece.base.box.getCenter(vec()), s=best.scale*.955;
    piece.group.scale.setScalar(s);
    piece.group.position.set(-w/2+(col+.5)*w/best.x-c.x*s,tier*h/best.y-piece.base.box.min.y*s,
      d/2-(row+.5)*d/best.z-c.z*s);
  }
  function sync(n) {
    n=clamp(Math.floor(n)||0,0,slots);
    while(pieces.length>n)pieces.pop().dispose();
    while(pieces.length<n) {
      const index=pieces.length;
      const part=instance(itemsById.matrix,p=>place(p,index),onError);
      pieces.push(part);socket.add(part.group);
    }
  }
  sync(count);
  return {sync,get ready(){return Promise.all(pieces.map(piece=>piece.ready));},
    dispose(){while(pieces.length)pieces.pop().dispose();}};
}

function screen(container,viewer) {
  if(getComputedStyle(container).position==='static')container.style.position='relative';
  const host=document.createElement('div');
  host.style.cssText='position:absolute;inset:0;overflow:hidden;isolation:isolate;touch-action:pan-y;';
  host.style.background=viewer
    ? 'radial-gradient(ellipse at 37% 26%,#387077 0%,#214e57 45%,#0d2d39 100%)'
    : 'linear-gradient(118deg,transparent 2%,#fff4c71a 12%,transparent 23%,#ffeec00a 29%,transparent 43%),radial-gradient(ellipse at 24% 6%,#b3beaa 0%,#879d91 32%,#587b78 69%,#3d6268 100%)';
  container.append(host);
  return host;
}

function status(host,msg) {
  const el=document.createElement('span');el.textContent=msg;
  el.style.cssText='position:absolute;left:50%;top:12px;transform:translateX(-50%);width:max-content;max-width:88%;text-align:center;pointer-events:none;padding:5px 10px;border-radius:8px;background:#0c323bdc;color:#f3ffff;font:500 11px/1.35 system-ui,sans-serif;';
  host.append(el);return el;
}

function lighting(scene,fishPortrait,viewer) {
  const fill=new THREE.HemisphereLight(fishPortrait?0xdbeded:0xe4fcf9,fishPortrait?0x626b60:0x808876,fishPortrait?1.04:1.23);scene.add(fill);
  const sun=new THREE.DirectionalLight(fishPortrait?0xfff6df:0xfff2d7,fishPortrait?1.67:2.2);
  sun.position.set(fishPortrait?2:-3,6,fishPortrait?2.6:4);scene.add(sun);
  const rim=new THREE.DirectionalLight(fishPortrait?0xc3e6e8:0xb0f4ef,fishPortrait?.53:1.18);
  rim.position.set(fishPortrait?-2:2,4,-3);scene.add(rim);
  // Broad studio softboxes reflected in bevels, glass edges and metallic scales.
  const w=128,h=64,pixels=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=(x+.5)/w,b=(y+.5)/h;
    const panel=(cx,cy,sx,sy)=>Math.exp(-Math.pow((a-cx)/sx,4)-Math.pow((b-cy)/sy,4));
    // The fish viewer reflects soft overhead light through water. The product
    // viewer uses a pair of side panels to bring out glass and equipment edges.
    const l=fishPortrait
      ? .15+.36*b*b+.57*panel(.25,.79,.21,.13)+.25*panel(.80,.69,.12,.14)
      : .12+.25*b+.69*panel(.22,.61,.16,.16)+.65*panel(.79,.56,.045,.22)+.48*panel(.5,.85,.2,.16);
    const i=(x+y*w)*4;
    pixels[i]=255*Math.min(1,l*.91);pixels[i+1]=255*Math.min(1,l);pixels[i+2]=255*Math.min(1,l*1.03);pixels[i+3]=255;
  }
  const env=new THREE.DataTexture(pixels,w,h);
  env.mapping=THREE.EquirectangularReflectionMapping;env.colorSpace=THREE.SRGBColorSpace;env.needsUpdate=true;
  scene.environment=env;scene.environmentIntensity=.73;
  if(!viewer){
    fill.intensity=.65;sun.intensity=.80;rim.intensity=.45;scene.environmentIntensity=.38;
  }
  return {env,sun};
}

function tabletop() {
  const m=new THREE.MeshStandardMaterial({color:'#6d7569',roughness:.82,transparent:true,depthWrite:false});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 deskUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndeskUV=uv;');
    shader.fragmentShader='varying vec2 deskUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec2 p=deskUV-.5;float vein=sin(p.x*52.+sin(p.y*19.)*.36);',
      'float grit=fract(sin(dot(floor(deskUV*1800.),vec2(12.9898,78.233)))*43758.5453);',
      'diffuseColor.rgb*=.91+.037*vein+.055*grit;',
      'diffuseColor.a*=1.-smoothstep(.15,.49,length(p));',
    ].join('\n'));
  };
  m.customProgramCacheKey=()=>'fresh-counter';
  excludeFixtureLight(m);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);
  floor.rotation.x=-Math.PI/2;floor.renderOrder=-10;floor.receiveShadow=true;
  return floor;
}

function contactShadow(scene) {
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;void main(){vec2 q=abs(st-.5)*2.;float r=pow(q.x,3.)+pow(q.y,3.);gl_FragColor=vec4(.018,.065,.073,.50*pow(max(0.,1.-r),2.));}'});
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-5;
  scene.add(shadow);shadow.visible=false;
  return {hide(){shadow.visible=false;},fit(box,grounded=false){
    const s=box.getSize(vec()),c=box.getCenter(vec());
    shadow.visible=true;shadow.position.set(c.x,box.min.y+(grounded?.00008:-.001),c.z);
    shadow.scale.set(Math.max(.001,s.x)*1.68,Math.max(.001,s.z)*1.78,1);
  }};
}

function makeStage(host,viewer,description,contextLost,fishPortrait=false,roomMode=false,firstPerson=false) {
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
  renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
  const canvas=renderer.domElement;canvas.setAttribute('aria-label',description);
  canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:grab;';host.append(canvas);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.0008,35);
  const controls=new OrbitControls(camera,canvas);
  if(firstPerson)controls.disconnect();
  controls.enableDamping=true;controls.dampingFactor=.13;controls.enablePan=false;
  controls.rotateSpeed=.57;controls.zoomSpeed=.86;controls.minPolarAngle=.045;controls.maxPolarAngle=Math.PI-.045;
  if(roomMode)controls.maxPolarAngle=Math.PI*.48;
  controls.autoRotate=viewer&&!reducedMotion();controls.autoRotateSpeed=.59;
  const {env,sun}=lighting(scene,fishPortrait,viewer),shadow=contactShadow(scene);
  let floor=null,lastShadow=-Infinity;
  function setSurface(bounds,grounded=false) {
    const size=bounds.getSize(vec()),centre=bounds.getCenter(vec()),span=Math.max(...size.toArray());
    if(!roomMode){
      if(!floor){floor=tabletop();scene.add(floor);}
      floor.visible=true;floor.position.set(centre.x,bounds.min.y-(grounded?.0001:span*.006),centre.z);floor.scale.setScalar(span*9);
    }
    if(!sun.target.parent)scene.add(sun.target);
    sun.target.position.copy(centre);sun.position.copy(centre).addScaledVector(vec(-1.6,2.6,1.9),span);
    sun.castShadow=true;sun.shadow.mapSize.set(768,768);
    const c=sun.shadow.camera;c.left=c.bottom=-span*.89;c.right=c.top=span*.89;c.near=span*.35;c.far=span*6.0;c.updateProjectionMatrix();
    sun.shadow.bias=-.00028;sun.shadow.normalBias=span*.00056;
    sun.shadow.radius=3.2;sun.shadow.intensity=.46;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  }
  let frame=0,visible=true,last=0,box=null,closed=false,draw=()=>{},direction=vec(.40,.23,1).normalize();
  let suspended=false,dirty=true;
  function scheduleFrame(){
    if(!frame&&!closed&&visible&&!document.hidden&&(!suspended||dirty))frame=requestAnimationFrame(loop);
  }
  const invalidate=()=>{dirty=true;scheduleFrame();};
  let swimCentre=null,overviewDistance=0;
  const overviewCentre=vec(),offset=vec();
  function orbitChanged(){
    if(swimCentre&&overviewDistance){
      const zoomIn=1-camera.position.distanceTo(controls.target)/overviewDistance;
      const weight=THREE.MathUtils.smoothstep(zoomIn,0,.52);
      offset.lerpVectors(overviewCentre,swimCentre,weight).sub(controls.target);
      controls.target.add(offset);camera.position.add(offset);
    }
    invalidate();
  }
  const updateMotion=()=>{
    controls.autoRotate=viewer&&!reducedMotion();
    if(fishPortrait)suspended=reducedMotion();
    invalidate();
  };
  if(viewer){updateMotion();motionSetting().addEventListener('change',updateMotion);}
  controls.addEventListener('change',orbitChanged);
  function frameModel(bounds,dir=direction,reset=true,focus=null) {
    const previousRatio=!reset&&overviewDistance?camera.position.distanceTo(controls.target)/overviewDistance:1;
    swimCentre=focus;
    box=bounds.clone();direction=dir.clone().normalize();
    const target=box.getCenter(vec()), eye=reset?direction:camera.position.clone().sub(controls.target).normalize();
    const right=vec().crossVectors(vec(0,1,0),eye).normalize(),up=vec().crossVectors(eye,right).normalize();
    const tanY=Math.tan(camera.fov*Math.PI/360),tanX=tanY*camera.aspect;
    let distance=.001;
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const d=vec(x,y,z).sub(target);
      distance=Math.max(distance,d.dot(eye)+Math.abs(d.dot(right))*1.10/tanX,d.dot(eye)+Math.abs(d.dot(up))*1.15/tanY);
    }
    const span=Math.max(...box.getSize(vec()).toArray());
    distance+=span*.025;
    overviewCentre.copy(target);overviewDistance=distance;
    controls.minDistance=Math.max(span*.42,.002);controls.maxDistance=distance*2.9;
    const viewDistance=clamp(distance*previousRatio,controls.minDistance,controls.maxDistance);
    controls.target.copy(target);camera.position.copy(target).addScaledVector(eye,viewDistance);
    camera.near=Math.max(.00015,span*(roomMode?.0055:.0009));camera.far=Math.max(10,distance*15);camera.updateProjectionMatrix();
    controls.update(0);orbitChanged();
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
    if(box)frameModel(box,direction,false,swimCentre);
    invalidate();
  }
  const sizes=new ResizeObserver(resize);sizes.observe(host);resize();
  function visibilityChanged(){
    if(document.hidden||!visible){cancelAnimationFrame(frame);frame=0;last=0;}
    else invalidate();
  }
  const visibility=new IntersectionObserver(entries=>{visible=entries.at(-1)?.isIntersecting??true;visibilityChanged();});visibility.observe(host);
  document.addEventListener('visibilitychange',visibilityChanged);
  function loop(now){
    frame=0;
    if(closed||document.hidden||!visible||(suspended&&!dirty)){last=0;return;}
    // Respond on the next display refresh during a touch edit. Idle animation
    // retains its normal cadence and paused or hidden views request no frames.
    if(last&&now-last<24&&!(firstPerson&&dirty)){scheduleFrame();return;}
    const dt=last?Math.min(.09,(now-last)/1000):.025;last=now;
    dirty=false;draw(dt);if(!firstPerson)controls.update(dt);
    if(renderer.shadowMap.enabled&&now-lastShadow>104){renderer.shadowMap.needsUpdate=true;lastShadow=now;}
    if(firstPerson)scene.userData.poseForDraw?.(true);
    try{renderer.render(scene,camera);}finally{if(firstPerson)scene.userData.poseForDraw?.(false);}
    scheduleFrame();
  }
  scheduleFrame();
  const lost=e=>{if(!closed){e.preventDefault();contextLost();}};
  canvas.addEventListener('webglcontextlost',lost,{once:true});
  return {scene,camera,canvas,controls,shadow,frameModel,invalidate,setSurface,resize,
    hideSurface(){if(floor)floor.visible=false;},animate(fn){draw=fn;},
    setPaused(value){
      suspended=Boolean(value);last=0;
      if(!suspended)invalidate();
      else if(!dirty){cancelAnimationFrame(frame);frame=0;}
    },
    zoom(delta){const off=camera.position.clone().sub(controls.target);off.setLength(clamp(off.length()*(delta>0?.83:1/.83),controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(off);controls.update(0);},
    reset(){if(box){controls.enableDamping=false;controls.update(0);frameModel(box,direction,true,swimCentre);controls.enableDamping=true;}},
    dispose(){if(closed)return;closed=true;cancelAnimationFrame(frame);sizes.disconnect();visibility.disconnect();document.removeEventListener('visibilitychange',visibilityChanged);controls.removeEventListener('change',orbitChanged);controls.dispose();
      if(viewer)motionSetting().removeEventListener('change',updateMotion);
      canvas.removeEventListener('webglcontextlost',lost);scene.environment=null;env.dispose();sun.shadow.dispose();releaseResources(scene);renderer.dispose();
      if(!renderer.getContext().isContextLost())renderer.forceContextLoss();canvas.remove();}
  };
}


function interior(tank) {
  const box=tank.base.box.clone(), model=tank.model;
  model.updateWorldMatrix(true,true);
  const worldToLocal=p=>tank.group.worldToLocal(p);
  const lo=model.getObjectByName('InteriorMin'),hi=model.getObjectByName('InteriorMax');
  if(!lo||!hi)throw new Error('Thiếu mốc nội thất trong '+tank.item.name);
  const min=worldToLocal(lo.getWorldPosition(vec())),max=worldToLocal(hi.getWorldPosition(vec()));
  const size=max.clone().sub(min);
  if(Math.min(size.x,size.y,size.z)<=0)throw new Error('Kích thước hồ không hợp lệ.');
  const bow=tank.item.id==='tank_bow'?Math.max(0,box.max.z-max.z-.006):0;
  const fullSurface=max.y-size.y*.045;
  return {min,max,size,bow,centre:min.clone().add(max).multiplyScalar(.5),
    floor:min.y+clamp(size.y*.044,.009,.026),fullSurface,surface:fullSurface};
}

function seeded(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

let sandPixels;
function sandTexture() {
  const n=384;
  if(!sandPixels) {
    const data=new Uint8Array(n*n*4),rand=seeded(6298);
    const grid=Array.from({length:11*11},()=>rand());
    function patch(x,y) {
      const col=Math.floor(x),row=Math.floor(y),a=x-col,b=y-row;
      const at=(cx,cy)=>grid[(cx%11)+(cy%11)*11];
      return (at(col,row)*(1-a)+at(col+1,row)*a)*(1-b)+(at(col,row+1)*(1-a)+at(col+1,row+1)*a)*b;
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=(x+y*n)*4,c=(patch(x/n*11,y/n*11)-.5)*.22+(rand()-.5)*.24;
      data[i]=177*(1+c);data[i+1]=162*(1+c);data[i+2]=126*(1+c);data[i+3]=255;
    }
    const tones=[[131,120,95],[194,185,154],[152,141,118],[207,194,153],[111,109,94],[177,158,126],[193,173,135],[160,151,126]];
    // Irregular grains at three scales, with lit upper faces and shaded lower rims.
    for(let grain=0;grain<32000;grain++) {
      const x=rand()*n,y=rand()*n,r=.40+Math.pow(rand(),3.8)*3.65;
      const ry=r*(.51+.42*rand()),theta=rand()*Math.PI,cs=Math.cos(theta),sn=Math.sin(theta);
      const tone=tones[Math.floor(rand()*tones.length)],jitter=.9+.2*rand();
      for(let py=Math.floor(y-r);py<=Math.ceil(y+r);py++)for(let px=Math.floor(x-r);px<=Math.ceil(x+r);px++){
        const dx=px+.5-x,dy=py+.5-y,u=(dx*cs+dy*sn)/r,v=(dy*cs-dx*sn)/ry;
        const d=u*u+v*v;if(d>1)continue;
        const k=((px+n)%n+((py+n)%n)*n)*4;
        const light=clamp(jitter+.17*Math.sqrt(1-d)-.14*dx/r-.18*dy/r,.58,1.29);
        const opacity=Math.min(1,(1-d)*3.5);
        for(let ch=0;ch<3;ch++)data[k+ch]=Math.min(255,data[k+ch]*(1-opacity)+tone[ch]*light*opacity);
      }
    }
    sandPixels=data;
  }
  const tex=new THREE.DataTexture(sandPixels,n,n);
  tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

function bedHeight(t,x,z) {
  if(t.terrain)return sandField(t,t.terrain,x,z).y;
  const u=(x-t.min.x)/t.size.x,k=clamp((z-t.min.z)/t.size.z,0,1);
  const channel=u-.49-.15*Math.sin(k*4.2+.5);
  const bank=(1-Math.exp(-channel*channel*15))*(.048+.024*Math.sin(u*9+k*3));
  const ripples=.0040*Math.sin(29*u+5*k+1.6*Math.sin(k*8))+.0030*Math.sin(u*14-k*21);
  return t.floor+t.size.y*(.056*(1-k)+bank+ripples);
}

function interiorSurface(t,level,segments=32,rows=12) {
  const pos=[],uv=[],index=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
    const u=i/segments,k=j/rows,x=t.min.x+u*t.size.x;
    const front=t.max.z+t.bow*(1-(u*2-1)**2),z=t.min.z+(front-t.min.z)*k;
    pos.push(x,typeof level==='function'?level(x,z):level,z);uv.push(x*2.6,z*2.6);
    if(i<segments&&j<rows){const a=i+j*(segments+1),b=a+segments+1;index.push(a,b,a+1,a+1,b,b+1);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return g;
}

function perimeter(t,level) {
  const pts=[];
  const add=(x,z)=>pts.push(vec(x,typeof level==='function'?level(x,z):level,z));
  for(let i=0;i<32;i++)add(t.min.x+t.size.x*i/32,t.min.z);
  for(let i=0;i<12;i++)add(t.max.x,t.min.z+t.size.z*i/12);
  for(let i=0;i<32;i++){const u=1-i/32;add(t.min.x+t.size.x*u,t.max.z+t.bow*(1-(u*2-1)**2));}
  for(let i=0;i<12;i++)add(t.min.x,t.max.z-t.size.z*i/12);
  return pts;
}

function walls(t,base,top) {
  const a=perimeter(t,base),b=perimeter(t,top),p=[],uv=[];
  for(let i=0;i<a.length;i++){const j=(i+1)%a.length;
    for(const q of [a[i],b[i],a[j],a[j],b[i],b[j]]){
      p.push(q.x,q.y,q.z);uv.push((q.x+q.z)*2.6,q.y*2.6);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}

function fillTank(t,clock,algae={value:0},circulation={value:0}) {
  const group=new THREE.Group();
  const slick={value:0},scaleCover={value:0};
  const reflection={led:{value:vec()},ledTint:{value:new THREE.Color()},ledSpan:{value:0},ledRadius:{value:.01},ledPower:{value:0}};
  const sand=new THREE.MeshStandardMaterial({map:sandTexture(),color:'#e8e2d1',roughness:.98,side:THREE.DoubleSide});
  sand.onBeforeCompile=shader=>{
    shader.uniforms.waterTime=clock;
    shader.uniforms.algae=algae;
    shader.vertexShader='varying vec3 sandPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsandPoint=position;');
    shader.fragmentShader='varying vec3 sandPoint;uniform float waterTime;uniform float algae;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
      '#include <map_fragment>',
      'vec2 p=sandPoint.xz*88.;float a=sin(p.x*.51+sin(p.y*.64+waterTime*.34)*1.7);',
      'float b=sin(p.y*.83+p.x*.28+sin(p.x*.71-waterTime*.31)*1.45);',
      'float line=pow(max(0.,1.-abs(a+b)*.83),2.8);',
      'diffuseColor.rgb*=.90+line*.092;',
      'float patina=.49+.19*sin(p.x*.42+p.y*.63)+.13*cos(p.y*.97-p.x*.28)+.12*sin(p.x*1.51+p.y*1.33);',
      'float film=smoothstep(.64,.88,patina+algae*.33)*algae;',
      'diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.72,.32),film*.84);',
    ].join('\n'));
  };
  sand.customProgramCacheKey=()=>'fresh-sand';
  const height=(x,z)=>bedHeight(t,x,z);
  const ground=new THREE.Mesh(t.terrain?interiorSurface(t,t.min.y,56,36):interiorSurface(t,height),sand);
  ground.receiveShadow=true;group.add(ground);
  const edge=new THREE.Mesh(walls(t,t.min.y,height),new THREE.MeshStandardMaterial({map:sand.map,color:'#b4a087',roughness:1,side:THREE.DoubleSide}));
  edge.receiveShadow=true;group.add(edge);
  if(t.terrain){
    prepareSandMaterial(sand);prepareSandMaterial(edge.material);
    let lastBed='',lastRocks='';
    const stones=new Map(),span=Math.min(t.size.x*.29,t.size.z*.43,t.size.y*.39);
    group.setLayout=layout=>{
      t.terrain=layout;
      const bedKey=JSON.stringify([layout.substrate,layout.sandPatches]),rocksKey=JSON.stringify(layout.rocks);
      if(bedKey!==lastBed){
        ground.visible=edge.visible=!!(layout.substrate||layout.sandPatches?.length);
        if(ground.visible){
          updateSandGeometry(ground.geometry,t,layout,false);
          updateSandGeometry(edge.geometry,t,layout,true);
        }
      }
      if(bedKey!==lastBed||rocksKey!==lastRocks){
        const present=new Set();t.obstacles=[];
        for(const part of layout.rocks||[]){
          present.add(part.key);
          let rock=stones.get(part.key);
          if(!rock){
            rock=makeRock(part.id,part.key);rock.scale.setScalar(span);
            group.add(rock);stones.set(part.key,rock);
          }
          const x=t.min.x+.52*span+part.x*(t.size.x-1.04*span);
          const u=(x-t.min.x)/t.size.x,front=t.max.z+t.bow*(1-(2*u-1)**2);
          const z=t.min.z+.47*span+part.z*(front-t.min.z-.94*span);
          const y=height(x,z)-.0002;
          rock.position.set(x,y,z);
          t.obstacles.push({x,z,radius:span*.44,top:y+span*(part.id==='rock_slate'?.23:.55)});
        }
        for(const [key,rock] of stones)if(!present.has(key)){
          removeGenerated(rock);stones.delete(key);
        }
      }
      lastBed=bedKey;lastRocks=rocksKey;
    };
    group.setLayout(t.terrain);
  }
  const waterSide=new THREE.ShaderMaterial({transparent:true,side:THREE.BackSide,depthWrite:false,
    uniforms:{depth:{value:t.surface-t.floor},bottom:{value:t.floor}},
    vertexShader:'varying float level;uniform float depth;uniform float bottom;void main(){level=clamp((position.y-bottom)/depth,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float level;void main(){vec3 water=mix(vec3(.075,.29,.30),vec3(.23,.57,.55),level);gl_FragColor=vec4(water,.38-level*.13);}'}); 
  waterSide.forceSinglePass=true;
  const sides=new THREE.Mesh(walls(t,t.floor,t.surface),waterSide);sides.renderOrder=1;group.add(sides);
  const water=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{waterTime:clock,circulation,slick,...reflection},
    vertexShader:'uniform float waterTime,circulation;varying vec3 wPos;varying vec3 tankPos;void main(){vec3 p=position;p.y+=(.00010+.00045*circulation)*sin(p.x*55.+waterTime*1.3)*sin(p.z*47.-waterTime);tankPos=p;wPos=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);}',
    fragmentShader:`uniform float waterTime,circulation,slick,ledSpan,ledRadius,ledPower;uniform vec3 led,ledTint;varying vec3 wPos;varying vec3 tankPos;
      void main(){vec3 e=normalize(cameraPosition-wPos);vec2 p=wPos.xz*67.;
        float a=sin(p.x*.42+p.y*.3+sin(p.y*.63+waterTime*.43)*1.5);
        float b=sin(p.y*.71-p.x*.25+waterTime*.42+sin(p.x*.35)*1.2);
        float amp=.18+.82*circulation;vec3 n=normalize(vec3(a*.066*amp,1.,b*.055*amp));
        float f=pow(1.-abs(dot(n,e)),3.);float sparkle=smoothstep(1.28,1.83,a+b)*amp;
        vec3 clear=mix(vec3(.24,.56,.52),vec3(.76,.87,.76),.16+.36*sparkle);
        float swirl=sin(p.x*.26+sin(p.y*.39)+waterTime*.055)+.65*cos(p.y*.4-p.x*.16);
        float filmMask=slick*smoothstep(.92-slick*1.6,1.2-slick*.5,swirl)*(.55+.45*f);
        vec3 sheen=.61+.21*cos(vec3(.6,2.1,3.9)+swirl*2.7+f*3.);
        vec3 nearest=led;nearest.x+=clamp(tankPos.x-led.x,-ledSpan,ledSpan);
        vec3 toLed=nearest-tankPos;float radius=ledRadius+max(0.,toLed.y)*.3;
        float local=1.-smoothstep(0.,radius*1.7,length(toLed.xz));
        float glint=pow(max(dot(n,normalize(normalize(toLed)+e)),0.),18.)*local*ledPower;
        gl_FragColor=vec4(mix(clear,sheen,filmMask)+ledTint*glint*.30,.085+.11*f+.043*sparkle+.48*filmMask+.14*glint);}`});
  const surface=new THREE.Mesh(interiorSurface(t,t.surface),water);surface.renderOrder=2;group.add(surface);
  const rim=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(perimeter(t,t.surface)),
    new THREE.LineBasicMaterial({color:'#b7dccd',transparent:true,opacity:.25,depthWrite:false}));
  rim.renderOrder=3;group.add(rim);
  const oldMark=new THREE.LineLoop(rim.geometry,new THREE.LineBasicMaterial({color:'#c3c3ac',transparent:true,opacity:.28,depthWrite:false}));
  oldMark.visible=false;oldMark.renderOrder=3;group.add(oldMark);
  const cover=new THREE.Mesh(interiorSurface(t,t.max.y+.0002),new THREE.ShaderMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,uniforms:{scaleCover,span:{value:t.size.y}},
    vertexShader:'varying vec2 xz;void main(){xz=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float scaleCover,span;varying vec2 xz;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec2 p=xz/span*14.,id=floor(p),cell=fract(p);
        vec2 c=.24+.52*vec2(hash(id),hash(id+5.));
        float r=.07+.14*hash(id-9.);float d=length(cell-c);
        float ring=(1.-smoothstep(.009,.044,abs(d-r)))*(1.-smoothstep(r*.54,r*1.4,d)*.23);
        float stain=smoothstep(1.-scaleCover-.16,1.-scaleCover+.16,hash(id+3.));
        float haze=.35+.65*hash(id+19.);
        gl_FragColor=vec4(.84,.82,.70,scaleCover*stain*(.49*ring+.09*(1.-smoothstep(.0,r,d)))*haze);}`}));
  cover.material.forceSinglePass=true;cover.visible=false;cover.renderOrder=7;group.add(cover);
  const rand=seeded(83),specks=[];
  for(let i=0;i<40;i++)specks.push(t.min.x+rand()*t.size.x,t.floor+rand()*(t.surface-t.floor),t.min.z+rand()*t.size.z);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(specks,3));
  const dust=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{time:clock,span:{value:t.size.y}},
    vertexShader:'uniform float time;uniform float span;varying float alpha;void main(){vec3 q=position;q.x+=span*.007*sin(time*.34+position.z*45.);q.y+=span*.012*sin(time*.26+position.x*57.);vec4 mv=modelViewMatrix*vec4(q,1.);alpha=.15+.10*sin(position.z*71.+time*.21);gl_PointSize=clamp(2.6*span/-mv.z,.75,2.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying float alpha;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.82,.95,.91,alpha*max(0.,1.-r));}'}));
  dust.renderOrder=2;group.add(dust);
  let gear;
  group.setFixture=source=>{
    reflection.ledPower.value=source?.power??0;
    if(!source)return;
    reflection.led.value.copy(source.origin);reflection.ledTint.value.setHex(source.tint);
    reflection.ledSpan.value=source.halfLength;reflection.ledRadius.value=source.radius;
  };
  group.setUpkeep=u=>{
    const fraction=clamp((u?.levelPercent??100)/100,.65,1);
    t.surface=t.floor+(t.fullSurface-t.floor)*fraction;
    surface.position.y=rim.position.y=t.surface-t.fullSurface;
    for(const obj of [sides,dust]){
      obj.scale.y=fraction;obj.position.y=t.floor*(1-fraction);
    }
    oldMark.visible=fraction<.99;slick.value=(u?.filmPercent||0)/100;
    scaleCover.value=(u?.coverScalePercent||0)/100;cover.visible=scaleCover.value>.004;
    if(!gear&&(u?.hasHeater||u?.hasSkimmer||u?.hasAirPump)){
      gear=waterEquipment(t,bedHeight,clock);group.add(gear.group);
    }
    gear?.set(u);
  };
  return group;
}

function removeGenerated(obj){if(obj){obj.removeFromParent();releaseResources(obj);}}

function filterPosition(filter,t,stand,position,measure=true) {
  const id=filter.item.id,size=filter.base.size,b=filter.base.box,s=t.size;
  const targetHeight={internal:.49,hangon:.60,canister:.74,overhead:.30,sump:.48}[id]||.5;
  const external=id==='sump'||id==='canister';
  let scale=id==='overhead'?Math.min(s.x*.78/size.x,s.z*.69/size.z):Math.min(1.30,t.size.y*targetHeight/size.y,
    (id==='sump'?s.x*.88:s.x*.56)/size.x);
  if(external)scale=Math.min(scale,s.x*.70/size.x,s.z*.69/size.z,stand.beside?Infinity:(t.min.y-stand.shelf.y-s.y*.08)/size.y);
  filter.group.scale.setScalar(scale);
  const w=size.x*scale,h=size.y*scale,d=size.z*scale,c=b.getCenter(vec());
  let x,z,y;
  switch(id){
    case 'canister':
    case 'sump':x=stand.beside?t.min.x-w*.54-.015:stand.shelf.x;z=stand.shelf.z;y=stand.shelf.y;break;
    case 'overhead':x=t.centre.x;z=t.min.z+d*.36;y=t.max.y+.006-(.0435-b.min.y)*scale;break;
    case 'hangon':x=t.max.x-w*.58;z=t.min.z-d*.24;y=t.max.y-h*.64;break;
    default:x=t.max.x-w*.59;z=t.min.z+d*.64;y=t.fullSurface-h-.008;
  }
  if(position&&(id==='internal'||id==='hangon'))
    x=THREE.MathUtils.lerp(t.min.x+w*.54,t.max.x-w*.54,position.x);
  filter.group.position.set(x-c.x*scale,y-b.min.y*scale,z-c.z*scale);
  return measure?new THREE.Box3().setFromObject(filter.group,true):null;
}

const middleSizes={goldfish:1,swordtail:.9,guppy:.64,neon:.62,cardinal:.64,ember:.59,rummy:.68,
  harlequin:.65,platy:.72,zebra:.67,angelfish:.96,discus:1.13,datnoid:1.17,snakehead:1.2,
  white_cloud:.64,black_skirt:.72,chili_rasbora:.47,bronze_cory:.71,dwarf_gourami:.83,bolivian_ram:.83,black_neon:.63,odessa_barb:.78,oscar:1.16,kuhli:1.03,bristlenose:.86,clown_loach:.95};
const bottomFish=new Set(['cory_panda','bronze_cory','bolivian_ram','kuhli','bristlenose','clown_loach']);
const twilightFish=new Set(['kuhli','bristlenose','clown_loach']);
const gentleWater=new Set(['betta','pearl_gourami','honey_gourami']);
const streamFish=new Set(['zebra','white_cloud','odessa_barb','roseline','rainbowfish']);
const shoalOffsets=[[-.95,.06],[-.15,.42],[.84,.22],[-.48,-.29],[.51,-.19],[1.53,-.10],[-1.54,.31]];
function rockClearance(t,x,y,z,length,bodyHeight) {
  if(!t.obstacles?.length)return y;
  const bellyGap=Math.max(.001,bodyHeight*length*.64);
  let floor=y;
  for(const rock of t.obstacles){
    const roof=rock.top+bellyGap;
    if(y>=roof)continue;
    // Reserve space for the fish's nose/tail even while it banks through a
    // turn. The approach ramp begins before the body overlaps the rock.
    const solid=rock.radius+length*.56,ramp=Math.max(length*.70,rock.radius*.62),range=solid+ramp;
    const rx=x-rock.x,rz=z-rock.z;
    if(Math.abs(rx)>=range||Math.abs(rz)>=range)continue;
    const distance=Math.hypot(rx,rz);
    if(distance>=range)continue;
    floor=Math.max(floor,THREE.MathUtils.lerp(roof,y,THREE.MathUtils.smoothstep(distance,solid,range)));
  }
  return Math.min(floor,t.surface-bellyGap);
}

function swim(f,i,t,time,feeding,flow,ecology,decor) {
  if(!f.base)return;
  const lowOxygen=clamp((40-(ecology?.water?.oxygen??100))/36,0,1);
  const fresh=f.lastSwimTime===undefined,dt=Math.max(0,time-(f.lastSwimTime??time));
  const resting=ecology?.husbandry?.lightOn===false&&!twilightFish.has(f.item.id);
  const specimen=ecology?.fishLife?.fish[i];
  const activity=(1-lowOxygen*.44)*(resting?.38:1)*(specimen?.stress||specimen?.temperatureIssue ? .72 : 1);
  f.lastSwimTime=time;f.swimDelay=(f.swimDelay??0)+dt*(1-activity);
  time-=f.swimDelay;
  const b=t.size,phase=i*2.39996;
  let length=Math.min(b.x*.265,b.y*.405)*(middleSizes[f.item.id]||.81)*(specimen?.scale??1);
  const halfW=Math.max(.001,(b.x-length)*.45),halfD=Math.max(.001,b.z*.40-length*.28);
  const w=.35+(i%7)*.018,angle=time*w+phase-.72,depth=angle*.83+phase*.54;
  let x=t.centre.x+Math.sin(angle)*halfW,z=t.centre.z+b.z*.07+Math.cos(depth)*halfD*.82;
  const layer=bottomFish.has(f.item.id)?.12:clamp(.58+Math.sin(phase+.32)*.17,.38,.80);
  let y=t.floor+(t.surface-t.floor)*(layer+.048*Math.sin(time*.58+phase));
  let dx=Math.cos(angle)*halfW*w,dz=-Math.sin(depth)*halfD*.83*w;
  if(f.shoalSlot>=0) {
    const slot=f.shoalSlot%shoalOffsets.length,phaseOffset=Math.floor(f.shoalSlot/shoalOffsets.length)*1.78;
    const own=[x,y,z,dx,dz];
    const turn=time*.35+phaseOffset+f.schoolPhase,offset=shoalOffsets[slot];
    x=t.centre.x+Math.sin(turn)*halfW*.52+offset[0]*Math.min(length,b.x*.15)*.80;
    const height=t.surface-t.floor;
    y=t.floor+height*shoalHeight(f.item.id,turn,offset[1],length/height);
    z=t.centre.z+b.z*.10+Math.cos(turn*.78)*halfD*.32+Math.sin(slot*2.17)*length*.22;
    dx=Math.cos(turn)*halfW*.182;dz=-Math.sin(turn*.78)*halfD*.087;
    const strength=f.socialStrength;
    x=THREE.MathUtils.lerp(own[0],x,strength);y=THREE.MathUtils.lerp(own[1],y,strength);z=THREE.MathUtils.lerp(own[2],z,strength);
    dx=THREE.MathUtils.lerp(own[3],dx,strength);dz=THREE.MathUtils.lerp(own[4],dz,strength);
  }else if(f.territorial){
    x=t.centre.x+(x-t.centre.x)*.34+Math.sin(phase+.85)*halfW*.53;
    z=t.centre.z+(z-t.centre.z)*.45+Math.cos(phase)*halfD*.24;
  }
  if(flow?.strength.value>.01){
    const mx=x-flow.outlet.x,my=y-flow.outlet.y,mz=z-flow.outlet.z;
    const heading=flow.direction,along=mx*heading.x+my*heading.y+mz*heading.z;
    const radial=Math.hypot(mx-along*heading.x,my-along*heading.y,mz-along*heading.z);
    const nearby=flow.strength.value*clamp(1-radial/(flow.reach*.85),0,1)
      *clamp(1-Math.abs(along-flow.reach*.43)/flow.reach,0,1);
    if(gentleWater.has(f.item.id)){
      y-=b.y*.13*nearby;
      x=clamp(x+Math.sign(mx)*b.x*.09*nearby,t.centre.x-halfW,t.centre.x+halfW);
    }else if(streamFish.has(f.item.id)){
      dx=THREE.MathUtils.lerp(dx,-heading.x*b.x*.22,nearby);
      dz=THREE.MathUtils.lerp(dz,-heading.z*b.z*.28,nearby);
    }
  }
  if(!bottomFish.has(f.item.id))y=THREE.MathUtils.lerp(y,t.surface-b.y*.09,lowOxygen*.83);
  if(resting&&lowOxygen<.15)y-=b.y*.075;
  if(feeding>=0&&feeding<9) {
    const floorFeeder=bottomFish.has(f.item.id);
    const mode=ecology?.welfare?.lastMeal?.mode,fall=foodFallRate(mode,floorFeeder?1:0);
    const sink=t.surface-t.size.y*(.065+feeding*fall);
    const cue=floorFeeder?Math.max(0,feeding-(fall>.2?1.6:3.2)):feeding;
    const follows=floorFeeder&&mode==='floating'?.30:1;
    const blend=Math.min(cue/1.8,(9-feeding)/1.6,1)*.88*follows;
    const highest=t.floor+(t.surface-t.floor)*(floorFeeder?.18:f.item.id==='goldfish'?.73:1);
    const targetY=Math.min(sink,highest);
    const foodX=t.centre.x+Math.cos(phase)*b.x*.10,foodZ=t.centre.z+Math.sin(phase)*b.z*.10;
    dx=dx*(1-blend)+(foodX-x)*blend;dz=dz*(1-blend)+(foodZ-z)*blend;
    x+=(foodX-x)*blend;y+=(targetY-y)*blend;z+=(foodZ-z)*blend;
  }
  if(decor)y=decor.keepAdultOutside(x,y,z,length);
  y=clamp(y,bedHeight(t,x,z)+f.base.size.y*length*.63,t.surface-f.base.size.y*length*.55);
  const posture=decor?.lifePose(f,i,time,length,x,y,z,dx,dz);
  if(posture)({x,y,z,dx,dz,length}=posture);
  y=rockClearance(t,x,y,z,length,f.base.size.y);
  const carrying=ecology?.breeding?.stage==='pregnant'&&ecology.breeding.motherIndex===i;
  f.model.scale.set(1,carrying?1.09:1,carrying?1.15:1);
  const rotation=f.group.rotation;
  const targetYaw=Math.atan2(-dz,dx),deltaYaw=targetYaw-rotation.y;
  const turn=Math.atan2(Math.sin(deltaYaw),Math.cos(deltaYaw));
  const follow=1-Math.exp(-dt*5.4),forwardSpeed=Math.hypot(dx,dz);
  const climb=(y-f.group.position.y)/Math.max(dt,.001);
  const noseUp=clamp(Math.atan2(climb,forwardSpeed+length*.1)+(posture?.slope??0),-.34,.28);
  const bank=clamp(turn*.25,-.14,.14);
  rotation.set(fresh?0:rotation.x+(bank-rotation.x)*follow,
    fresh?targetYaw:rotation.y+turn*follow,fresh?0:rotation.z+(noseUp-rotation.z)*follow,'YXZ');
  f.group.scale.setScalar(length);f.group.position.set(x,y,z);
  const tempo=clamp(.66+forwardSpeed/length*.68,.66,1.46)*(feeding>=0&&feeding<9?1.22:1);
  f.clock.value=fresh?phase:f.clock.value+dt*activity*tempo;
}

// Retain the actual removed fish through its last on-screen movement. Historical
// incidents have already changed inventory and never replay when entering a tank.
function launchChase(school,fish,event,t,time) {
  if(!event || !t)return null;
  const before=school.filter(f=>f.item.id===event.preyId).length;
  if(before<=fish.filter(id=>id===event.preyId).length || !fish.includes(event.predatorId))return null;
  const predator=event.predatorIndex==null?school.find(f=>f.item.id===event.predatorId && f.model && f.group.visible):school[event.predatorIndex];
  if(!predator?.model||!predator.group.visible||predator.item.id!==event.predatorId)return null;
  const options=school.filter(f=>f.item.id===event.preyId && f.model && f.group.visible);
  if(!options.length)return null;
  const prey=event.preyIndex==null?options.reduce((a,b)=>a.group.position.distanceToSquared(predator.group.position) <
    b.group.position.distanceToSquared(predator.group.position)?a:b):school[event.preyIndex];
  if(!options.includes(prey))return null;
  school.splice(school.indexOf(prey),1);
  const from=predator.group.position.clone(),start=prey.group.position.clone();
  const heading=start.clone().sub(from);heading.y=0;
  if(heading.lengthSq()<.0000001)heading.x=1;
  heading.normalize();
  const end=start.clone().addScaledVector(heading,t.size.x*.20);
  const margin=Math.min(predator.group.scale.x*.57,t.size.x*.29);
  end.x=clamp(end.x,t.min.x+margin,t.max.x-margin);
  end.y=clamp(start.y+t.size.y*.045,t.floor+t.size.y*.17,t.surface-t.size.y*.13);
  end.z=clamp(end.z,t.min.z+t.size.z*.16,t.max.z-t.size.z*.16);
  const toward=end.clone().sub(from);toward.y=0;
  if(toward.lengthSq()<.0000001)toward.copy(heading);
  toward.normalize();
  const catchSite=end.clone().addScaledVector(toward,-predator.group.scale.x*.33);
  const distance=prey.group.scale.x,fromYaw=predator.group.rotation.y,preyYaw=prey.group.rotation.y;
  const targetYaw=Math.atan2(-toward.z,toward.x);
  const fleeYaw=Math.atan2(start.z-end.z,end.x-start.x);
  const turn=(a,b,u)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  let previous=time;
  return {prey,predator,step(now){
    const age=now-time,escape=smooth(age/1.7),attack=smooth((age-.19)/1.55);
    const dt=Math.max(0,now-previous);previous=now;
    prey.group.position.lerpVectors(start,end,escape);
    prey.group.position.y+=Math.sin(escape*Math.PI)*t.size.y*.055;
    prey.group.rotation.y=turn(preyYaw,fleeYaw,smooth(age/.30));
    prey.group.scale.setScalar(distance*(1-smooth((age-1.66)/.27)));
    prey.clock.value+=dt*2.1;
    if(age<1.93) {
      predator.group.position.lerpVectors(from,catchSite,attack);
      predator.group.position.y+=Math.sin(attack*Math.PI)*t.size.y*.03;
      predator.group.rotation.y=turn(fromYaw,targetYaw,smooth(age/.4));
      predator.clock.value+=dt*1.3;
    } else {
      // swim() supplies the current free-swimming pose before this blend.
      const resume=smooth((age-1.93)/1.05);
      predator.group.position.lerp(catchSite,1-resume);
      predator.group.rotation.y=turn(targetYaw,predator.group.rotation.y,resume);
    }
    for(const actor of [predator,prey]){
      const p=actor.group.position;
      p.y=rockClearance(t,p.x,p.y,p.z,actor.group.scale.x,actor.base.size.y);
    }
    return age<2.98;
  }};
}

const maxFoodGrains=64;
function grainCount(spoons,portion){
  return Number.isSafeInteger(spoons)&&spoons>0
    ?Math.min(maxFoodGrains,Math.round(4+Math.log2(spoons+1)*7))
    :portion==='small'?8:portion==='large'?28:17;
}
function feedPellets() {
  const mesh=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#c59963',roughness:.9}),maxFoodGrains);
  mesh.visible=false;mesh.frustumCulled=false;
  const rand=seeded(172),seeds=Array.from({length:maxFoodGrains},()=>[rand(),rand(),rand()]),o=new THREE.Object3D();
  return {mesh,animate(t,age,portion,mode,spoons){
    mesh.visible=!!t && age>=0 && age<8.5;if(!mesh.visible)return;
    mesh.count=grainCount(spoons,portion);
    for(let i=0;i<mesh.count;i++){
      const [x,y,z]=seeds[i],px=t.centre.x+(x-.5)*t.size.x*.24+Math.sin(age*.8+i)*.002,pz=t.centre.z+(z-.5)*t.size.z*.28;
      const fall=mode?foodFallRate(mode,i)*(.9+.2*y):.107+.026*y;
      o.position.set(px,Math.max(bedHeight(t,px,pz)+.001,t.surface-t.size.y*(.009+age*fall)),pz);
      o.scale.setScalar(t.size.y*.0058*clamp(8.5-age,.01,1));o.rotation.set(age+x,i,age+y);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
    }mesh.instanceMatrix.needsUpdate=true;
  }};
}

const plantingSites={
  anubias:[-.63,.24],java_fern:[-.80,-.54],java_moss:[-.39,.68],
  amazon_sword:[.63,-.61],vallisneria:[.85,-.31],cryptocoryne:[.47,.45],
  rotala:[-.78,-.79],ludwigia:[-.45,-.73],bacopa:[.40,-.78],buce:[-.82,.60],
};

// All mounted plants in the aquarium share one low-poly stone geometry/material.
let plantStone=null;
function attachPlantStone(p){
  if(!plantStone){
    const geometry=new THREE.IcosahedronGeometry(1,1);
    const positions=geometry.getAttribute('position'),colors=[];
    for(let n=0;n<positions.count;n++){
      const x=positions.getX(n),y=positions.getY(n),z=positions.getZ(n);
      const surface=.88+.10*Math.sin(x*4.7+y*2.1+z*7.2);
      positions.setXYZ(n,x*surface+.16*y,y*surface,z*surface);
      const shade=.78+.13*Math.sin(x*12+y*14+z*6);
      colors.push(shade*.95,shade,shade*.89);
    }
    geometry.computeVertexNormals();
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    plantStone={geometry,material:new THREE.MeshStandardMaterial({color:0x817f73,vertexColors:true,roughness:.98,flatShading:true}),users:0};
  }
  p.mountStone=new THREE.Mesh(plantStone.geometry,plantStone.material);
  p.mountStone.receiveShadow=true;p.group.add(p.mountStone);plantStone.users++;
}
function releasePlantStone(p){
  p.mountStone.removeFromParent();p.mountStone=null;
  if(--plantStone.users===0){
    plantStone.geometry.dispose();plantStone.material.dispose();plantStone=null;
  }
}

function layoutPlant(p,i,t) {
  if(!p.base)return;
  const s=p.base.size,b=t.size,c=p.base.box.getCenter(vec());
  const yaw=Math.sin(i*1.92)*.31,cos=Math.cos(yaw),sin=Math.sin(yaw);
  const width=Math.abs(cos)*s.x+Math.abs(sin)*s.z;
  const depth=Math.abs(cos)*s.z+Math.abs(sin)*s.x;
  const growth=p.patch?.growth??100;
  const scale=(.55+.45*growth/100)*Math.min(1.22,b.y*.76/Math.max(.001,s.y),b.x*.48/Math.max(.001,width),b.z*.87/Math.max(.001,depth));
  const a=p.site?[2*p.site.x-1,2*p.site.z-1]:gardenCorners[p.patch?.corner]||plantingSites[p.item.id]||[0,-.4];
  p.model.traverse(n=>{if(n.isMesh)for(const m of [].concat(n.material))m.userData.lowerLeaves.value=(p.patch?.lowerLeaves??100)/100;});
  p.group.rotation.y=yaw;
  p.group.scale.setScalar(scale);
  const x=t.centre.x+a[0]*Math.max(0,(b.x-width*scale)/2)-(cos*c.x+sin*c.z)*scale;
  const z=t.centre.z+a[1]*Math.max(0,(b.z-depth*scale)/2)-(cos*c.z-sin*c.x)*scale;
  const mounted=p.patch?.placement==='hardscape';
  if(mounted&&!p.mountStone)attachPlantStone(p);
  if(!mounted&&p.mountStone)releasePlantStone(p);
  let lift=0;
  if(mounted){
    const height=Math.min(b.y*.053/scale,Math.max(s.y*.16,s.x*.14));
    p.mountStone.scale.set(Math.max(height*1.8,s.x*.42),height,Math.max(height*1.3,s.z*.46));
    p.mountStone.rotation.y=i*1.63;
    p.mountStone.position.set(c.x,p.base.box.min.y-height*.57,c.z);
    lift=height*scale*.83;
  }else if(p.patch?.placement==='buried')lift=-Math.min(s.y*scale*.20,b.y*.042);
  p.group.position.set(x,bedHeight(t,x,z)-p.base.box.min.y*scale-.0012+lift,z);
}


function pickEvents(stage,roots,activate) {
  const {canvas,camera}=stage,ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
  function hit(e) {
    const r=canvas.getBoundingClientRect();
    pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    ray.setFromCamera(pointer,camera);
    for(const h of ray.intersectObjects(roots(),true)) {
      const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;
      if(m?.transparent&&m.opacity<.35)continue;
      for(let n=h.object;n;n=n.parent)if(n.userData.pick)return n.userData;
    }
    return null;
  }
  let down=null;
  canvas.addEventListener('pointerdown',e=>{down=e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;});
  canvas.addEventListener('pointercancel',()=>{down=null;});
  canvas.addEventListener('pointermove',e=>{
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down=null;
    if(!e.buttons&&e.pointerType==='mouse')canvas.style.cursor=hit(e)?'pointer':'grab';
  });
  canvas.addEventListener('pointerup',e=>{
    if(e.button===0&&down?.id===e.pointerId){const selected=hit(e);if(selected)activate(selected);}
    down=null;
  });
}

function fallbackTank(host,initial,callbacks) {
  host.replaceChildren();
  if(initial.roomMode)photoRoom(host);
  const layer=document.createElement('div');layer.style.cssText='position:absolute;inset:0;display:grid;place-items:center;transition:transform .2s;';host.append(layer);
  const scenePhoto=document.createElement('div');scenePhoto.style.cssText='position:relative;';layer.append(scenePhoto);
  function fitPhoto(){
    const side=Math.min(host.clientWidth*(initial.roomMode?.79:1),host.clientHeight*(initial.roomMode?.62:.82));
    scenePhoto.style.width=scenePhoto.style.height=side+'px';
  }
  const sizeWatch=typeof ResizeObserver==='function'?new ResizeObserver(fitPhoto):null;
  sizeWatch?.observe(host);window.addEventListener('resize',fitPhoto);fitPhoto();
  const notice=status(host,'Chế độ ảnh · Thiết bị chưa hỗ trợ 3D');
  notice.style.top='auto';notice.style.bottom='4px';
  let state={},zoom=1;
  function image(id,left,top,width,height,click,url=thumbnail(id)) {
    const item=itemsById[id]??(hardscapeIds.has(id)?{name:id==='rock_slate'?'Đá phiến':'Đá cuội'}:null);if(!item)return;
    const holder=document.createElement(click?'button':'div');
    holder.style.cssText='position:absolute;border:0;padding:0;background:none;transform:translate(-50%,-50%);left:'+left+'%;top:'+top+'%;width:'+width+'%;height:'+height+'%;';
    if(click){holder.type='button';holder.setAttribute('aria-label','Xem '+item.name);holder.addEventListener('click',click);}
    const img=new Image();img.src=url;img.alt=click?'':item.name;img.style.cssText='width:100%;height:100%;object-fit:contain;';
    const crop=photoTrim[id];
    if(crop){
      const [l,t,r,b]=crop,w=r-l,h=b-t;
      holder.style.overflow='hidden';
      img.style.cssText='position:absolute;object-fit:fill;max-width:none;left:'+(-l/w*100)+'%;top:'+(-t/h*100)+'%;width:'+(512/w*100)+'%;height:'+(512/h*100)+'%;';
    }
    holder.append(img);scenePhoto.append(holder);
  }
  function inGlass(id,x,y,w,h,click){
    const b=photoTankBox(state.tankId);
    image(id,b.left+x*b.width,b.top+y*b.height,w*b.width,h*b.height,click);
  }
  function setContents(next) {
    state={...state,...next};scenePhoto.replaceChildren();
    if(state.roomMode){
      const pos=state.roomPosition??state.ecology?.layout?.roomPosition;
      const x=pos?.x??.5,z=pos?.z??.5;
      const dx=(x-.5)*host.clientWidth*.29-(z-.5)*host.clientWidth*.08;
      const dy=(z-.5)*host.clientHeight*.14+host.clientHeight*.035;
      scenePhoto.style.transform='translate('+dx+'px,'+dy+'px) scale('+(.94+.13*z)+')';
    }
    notice.textContent=state.filterId&&state.matrixCount>0
      ? 'Chế độ ảnh · '+state.matrixCount+' phần Matrix trong bộ lọc'
      : 'Chế độ ảnh · Thiết bị chưa hỗ trợ 3D';
    if(state.ecology)notice.textContent+=' · Cặn '+Math.round(state.ecology.waste||0)+'% · Rêu '+Math.round(state.ecology.algae||0)+'%';
    if(state.filterId && state.flowPercent===0)notice.textContent+=' · Bơm đã tắt';
    if(!state.tankId){
      if(state.roomMode)notice.textContent='Chế độ ảnh · Sàn phòng còn trống';
      return;
    }
    image(state.tankId,50,50,100,100,()=>callbacks.onItemClick?.(state.tankId),asset(tankSetImage(state.tankId)));
    const layout=state.ecology?.layout;
    if(layout){
      const project=(u,v)=>photoFloorPoint(state.tankId,u,v);
      paintPhotoSand(scenePhoto,layout,project);
      for(const rock of layout.rocks||[]){
        const p=project(.10+.80*rock.x,.14+.72*rock.z),w=photoTankBox(state.tankId).width*.20;
        image(rock.id,p.x,p.y-w*.18,w,w*.68);
      }
    }
    const light=state.ecology?.lighting;
    const lampPoint=positionOf(state,light?.active);
    const tankBox=photoTankBox(state.tankId);
    const rim=(u,v)=>photoRimPoint(state.tankId,u,v);
    if(state.filterId){
      const filter=state.filterId,site=positionOf(state,filter),inspect=()=>callbacks.onItemClick?.(filter);
      if(filter==='sump'||filter==='canister'){
        const h=tankBox.height*(filter==='sump'?.35:.52);
        image(filter,50,84-h*.5,Math.min(tankBox.width*.63,h*(filter==='sump'?1.39:.52)),h,inspect);
      }else if(filter==='overhead'){
        const a=rim(.02,.07),b=rim(.98,.07),h=tankBox.height*.17+b.y-a.y;
        image(filter,(a.x+b.x)*.5,b.y-h*.5+1,b.x-a.x,h,inspect);
      }else{
        const a=rim(.09+.82*(site?.x??.89),.05);
        const h=tankBox.height*(filter==='hangon'?.42:.48);
        image(filter,a.x,a.y+h*(filter==='hangon'?.19:.61),h*(filter==='hangon'?.93:.54),h,inspect);
      }
    }
    if(light?.active){
      const clip=light.active==='lamp_clip';
      const inspect=()=>callbacks.onItemClick?.(light.active);
      if(clip){
        const jaw=state.filterId==='overhead'?rim(0,.18+.64*(lampPoint?.z??.74)):rim(.10+.80*(lampPoint?.x??.23),0);
        const h=tankBox.height*.47,w=h*.66;
        image(light.active,jaw.x-w*.20,jaw.y-h*.31,w,h,inspect);
      }else{
        const slide=lampPoint?.z??.52,z=state.filterId==='overhead'?.70+.13*slide:.19+.62*slide;
        const a=rim(0,z),b=rim(1,z),h=b.y-a.y+tankBox.height*(light.active==='lamp_planted'?.24:.16);
        image(light.active,(a.x+b.x)*.5,b.y-h*.5+.5,b.x-a.x+1,h,inspect);
      }
      notice.textContent+=light.lit?' · Đèn '+light.level+'%':' · Đèn tắt';
    }
    photoLampPool(scenePhoto,activeLampView(state.ecology),photoTankBox(state.tankId),lampPoint);
    const patches=state.ecology?.garden?.patches||(state.plants||[]).map(id=>({id,growth:100}));
    patches.forEach(({id,key,growth,corner},i)=>{
      const site=positionOf(state,key||id);
      const a=gardenCorners[corner],scale=.55+.45*growth/100;
      if(site){
        const box=photoTankBox(state.tankId),p=photoFloorPoint(state.tankId,.10+.80*site.x,.10+.80*site.z);
        image(id,p.x,p.y-.15*scale*box.height,.24*scale*box.width,.39*scale*box.height,()=>callbacks.onItemClick?.(id));return;
      }
      inGlass(id,a ? .5+.38*a[0] : .20+(i*.17)%.63,a ? .77+.07*a[1] : .79-(i%3)*.08,.24*scale,.45*scale,()=>callbacks.onItemClick?.(id));
    });
    const life=state.ecology?.fishLife;
    (state.fish||[]).forEach((id,i)=>{
      const specimen=life?.fish[i],scale=specimen?.scale??1;
      const top=specimen?.bagUntil ? .20 : .38+(i%3)*.12;
      inGlass(id,.25+(i*.19)%.51,top,.25*scale,.23*scale,()=>callbacks.onFishClick?callbacks.onFishClick(id,i,state.ecology?.breeding?.sexes[i]):callbacks.onItemClick?.(id));
    });
    const family=state.ecology?.breeding;
    for(let i=0;i<Math.min(4,family?.count||0);i++)inGlass(family.speciesId,.21+i*.07,.39+i%2*.08,.12,.08,callbacks.onFryClick);
    const brood=life?.brood;
    if(brood&&brood.stage!=='eggs'){
      for(let i=0;i<brood.count;i++)inGlass(brood.speciesId,.34+i*.043,.52+(i%2)*.06,.09,.08);
    }
    const bagged=life?.fish.filter(f=>f.bagUntil!=null).length;
    if(bagged)notice.textContent+=' · '+bagged+' cá trong túi';
  }
  function feed(spoons){
    if(!state.tankId)return;
    scenePhoto.querySelector('.photo-food')?.remove();
    const box=photoTankBox(state.tankId),grains=document.createElement('div');
    grains.className='photo-food';
    grains.style.cssText='position:absolute;overflow:hidden;pointer-events:none;left:'+box.left+'%;top:'+box.top+'%;width:'+box.width+'%;height:'+box.height+'%;';
    scenePhoto.append(grains);
    const rand=seeded(817),count=Math.ceil(grainCount(spoons,state.ecology?.husbandry?.lastPortion)/2);
    for(let i=0;i<count;i++){
      const grain=document.createElement('i'),x=36+rand()*28,drift=(rand()-.5)*16;
      grain.style.cssText='position:absolute;width:2px;height:2px;border-radius:50%;background:#d5ab76;';
      grains.append(grain);
      const effect=grain.animate([{left:x+'%',top:'7%',opacity:.96},{left:(x+drift)+'%',top:(78+rand()*13)+'%',opacity:.8},{left:(x+drift)+'%',top:'92%',opacity:0}],{duration:3200+rand()*3300});
      effect.onfinish=()=>{grain.remove();if(!grains.childElementCount)grains.remove();};
    }
  }
  setContents(initial);queueMicrotask(()=>callbacks.onReady?.());
  return {setContents,feed,setPaused(){},zoom(d){zoom=clamp(zoom*(d>0?1.12:.9),.8,1.5);layer.style.transform='scale('+zoom+')';},
    resetView(){zoom=1;layer.style.transform='';},dispose(){sizeWatch?.disconnect();window.removeEventListener('resize',fitPhoto);host.remove();}};
}

export function mountAquarium(container,options={}) {
  const layer=options.layer;
  const host=layer?document.createElement('div'):screen(container,false);
  let state={tankId:null,fish:[],plants:[],filterId:null,matrixCount:0};
  let stage,room=null,backup=null,alive=true,water=null,inside=null,tank=null,stand=null,standFit=null,filter=null,elapsed=0,feedTime=-Infinity,paused=false;
  let residue=null,chase=null,flow=null,decor=null,grazers=null,feedSpoonCount;
  let fixture=null,beams=null,beamKind=null,equipmentFrame=null;
  const school=[],garden=[];
  let notice=null,loading=null,noticeKey='',readyFor='';
  function error(item,reason) {
    if(!alive)return;
    loading?.remove();loading=null;
    const message='Không tải được mô hình '+item.name+'.';
    if(noticeKey!==message){notice?.remove();notice=status(host,message);noticeKey=message;}
    options.onError?.(reason);
  }
  function release() {
    chase?.prey.dispose();chase=null;residue=null;flow=null;decor=null;
    fixture?.dispose();fixture=null;beams?.dispose();beams=null;
    tank?.dispose();stand?.dispose();filter?.dispose();for(const f of school)f.dispose();for(const p of garden)p.dispose();
    tank=stand=filter=null;standFit=null;school.length=garden.length=0;stage?.dispose();stage=null;
  }
  function switchToPhoto(reason) {
    loading?.remove();loading=null;
    release();options.onError?.(reason);backup=fallbackTank(host,state,options);
  }
  try{stage=layer?.stage||makeStage(host,false,'Hồ thủy sinh nước ngọt 3D. Kéo để xoay.',()=>switchToPhoto(new Error('WebGL đã mất kết nối.')),false,options.roomMode===true);}
  catch(reason){return fallbackTank(host,{...state,...options},Object.assign({},options,{onReady(){options.onError?.(reason);options.onReady?.();}}));}
  if(!layer&&options.roomMode){room=studioRoomScene();stage.scene.add(room.group);}
  const food=feedPellets();stage.scene.add(food.mesh);
  const worldClock={value:0},circulation={value:0};
  function assetsReady(){
    const instances=[tank,...school,...garden,filter,fixture].filter(Boolean);
    return Promise.all(instances.map(obj=>obj.ready)).then(()=>filter?.media?.ready);
  }
  function itemReady(){
    if(readyFor===state.tankId)return;
    const expected=tank;readyFor=state.tankId;
    assetsReady().then(()=>{
        if(!alive||!stage||tank!==expected)return;
        loading?.remove();loading=null;options.onReady?.();
      });
  }
  function updateLamp(){
    water?.setFixture(beams?.sync(fixture,inside,activeLampView(state.ecology)));
  }
  function placeFixture(){
    if(!inside)return;
    if(fixture?.model){
      const site=positionOf(state,fixture.item.id);
      mountFixture(fixture,inside,tank.base.box,state.filterId,site,filter?.mountedBox);
      fixture.mountX=site?.x;fixture.mountZ=site?.z;
    }
    updateLamp();
  }
  function frameEquipment(reset){
    if(layer){stage.invalidate();return;}
    if(room){
      const point=state.roomPosition??state.ecology?.layout?.roomPosition;
      const fixed=room.setPosition(point,standFit?.box.min.y??-.46);
      if(standFit)stage.shadow.fit(standFit.box,true);else stage.shadow.hide();
      stage.setSurface(fixed,true);
      stage.frameModel(fixed,vec(.35,.43,1),reset,tank?.base?.box.getCenter(vec())??null);
      stage.invalidate();return;
    }
    if(!equipmentFrame)return;
    const frame=equipmentFrame.clone();
    if(fixture?.model&&fixture.group.visible)frame.expandByObject(fixture.group,true);
    stage.shadow.fit(standFit.box,true);
    stage.setSurface(frame,true);stage.frameModel(frame,vec(.34,.19,1),reset,tank.base.box.getCenter(vec()));stage.invalidate();
  }
  function refreshFilter(reset=true) {
    removeGenerated(flow?.group);flow=null;
    if(!standFit||!inside||!tank?.model)return;
    const box=tank.base.box.clone().union(standFit.box);
    if(filter?.model){
      filter.group.visible=true;
      const site=positionOf(state,filter.item.id);
      const fb=filterPosition(filter,inside,standFit,site);
      filter.mountedBox=fb;filter.mountX=site?.x;
      flow=createFilterFlow(filter,inside,state.flowPercent);stage.scene.add(flow.group);
      box.union(fb);
      if(flow.fixed.children.length)box.expandByObject(flow.fixed,true);
      if(!filter.media)filter.media=mediaRack(filter,state.matrixCount,error);else filter.media.sync(state.matrixCount);
      filter.media.ready.then(()=>stage?.invalidate());
    }
    equipmentFrame=box;placeFixture();frameEquipment(reset);
  }
  function setupTank() {
    if(inside||!tank?.model||(!layer&&!stand?.model))return;
    inside=interior(tank);
    if(room||layer){
      inside.floor=inside.min.y+.00035;inside.terrain=state.ecology?.layout??{};
    }
    if(layer){
      standFit=layer.support(tank.base.box);
      layer.setInterior(inside);
    }else{
      standFit=fitTankStand(stand,tank,inside);stand.group.visible=true;
    }
    tank.group.visible=true;
    removeGenerated(water);
    residue=tankEffects(inside,walls(inside,(x,z)=>bedHeight(inside,x,z),inside.surface),bedHeight,state.ecology,elapsed);
    water=fillTank(inside,worldClock,residue.growth,circulation);water.add(residue.group);stage.scene.add(water);
    water.setUpkeep(state.ecology?.upkeep);
    decor=husbandryDecor(inside,bedHeight,garden,school);decor.setContents(state.ecology);water.add(decor.group);
    grazers=gardenAnimals(inside);water.add(grazers.group);
    garden.forEach((p,i)=>{p.group.visible=true;layoutPlant(p,i,inside);});
    grazers.setContents(state.ecology?.garden,garden);
    school.forEach((p,i)=>{p.group.visible=true;swim(p,i,inside,elapsed,Infinity,flow,state.ecology,decor);});
    refreshFilter();itemReady();
  }
  function syncList(list,ids,kind) {
    const previous=list.splice(0);
    ids.forEach((id,i)=>{
      const sex=kind==='fish'&&isLivebearer(id)?state.ecology?.breeding?.sexes?.[i]||'male':null;
      const index=previous.findIndex(o=>o.item.id===id&&o.sex===sex);
      let o;
      if(index>=0) {
        o=previous.splice(index,1)[0];
      } else {
        o=instance(itemsById[id],p=>{
          if(!inside)return;
          stage.invalidate();
          p.group.visible=true;
          if(kind==='plant'){
            layoutPlant(p,p.group.userData.index,inside);
            grazers?.setContents(state.ecology?.garden,garden);
          }
          else swim(p,p.group.userData.index,inside,elapsed,Infinity,flow,state.ecology,decor);
        },error,sex);
        o.group.visible=false;stage.scene.add(o.group);
      }
      list.push(o);o.group.userData.index=i;
      if(kind==='plant'){
        o.patch=state.ecology?.garden?.patches[i];
        o.site=positionOf(state,o.patch?.key||id);
        if(inside&&o.model)layoutPlant(o,i,inside);
      }
    });
    for(const retired of previous)retired.dispose();
    if(kind==='fish'){
      const totals=new Map(),placed=new Map();
      for(const id of ids)totals.set(id,(totals.get(id)||0)+1);
      list.forEach(o=>{
        const id=o.item.id,n=placed.get(id)||0;
        o.socialStrength=shoalMotion(id,totals.get(id));
        o.shoalSlot=o.socialStrength>0?n:-1;
        o.schoolPhase=[...id].reduce((hash,c)=>(hash*31+c.charCodeAt(0))>>>0,0)%628/100;
        o.territorial=socialProfile(id)?.style==='territory';
        placed.set(id,n+1);
      });
    }
  }
  // During a drag the installed tank, livestock, media, food and ecology
  // remain live. Only the component whose mount or terrain changed needs work.
  function movePreview(next,kind,key){
    state={...state,...next};
    if(!inside)return;
    if(kind==='rock'||kind==='substrate'){
      water.setLayout(state.ecology.layout);
      if(kind==='substrate')garden.forEach((plant,i)=>layoutPlant(plant,i,inside));
    }else if(kind==='plant'){
      const index=garden.findIndex(plant=>(plant.patch?.key||plant.item.id)===key);
      if(index>=0){
        const plant=garden[index];plant.site=positionOf(state,key);
        if(plant.model)layoutPlant(plant,index,inside);
      }
    }else if(kind==='lamp')placeFixture();
    else if(kind==='filter')moveFilter();
    stage.invalidate();
  }
  function moveFilter(){
    if(!filter?.model||!flow||!['internal','hangon'].includes(filter.item.id))return;
    const site=positionOf(state,filter.item.id);
    if(filter.mountX===site?.x)return;
    const oldX=filter.group.position.x;
    filterPosition(filter,inside,standFit,site,false);
    const dx=filter.group.position.x-oldX;
    filter.mountX=site?.x;filter.mountedBox.translate(vec(dx,0,0));
    flow.slide(dx);placeFixture();
  }
  let lastRoomX,lastRoomZ;
  function setContents(next={}) {
    const previousTank=state.tankId,previousIncident=state.ecology?.lastPredation?.id;
    state={...state,...next};
    if(backup){backup.setContents(state);return;}
    stage.invalidate();
    const tankId=itemsById[state.tankId]?.kind==='tank'?state.tankId:null;
    const roomPosition=state.roomPosition??state.ecology?.layout?.roomPosition;
    const rx=roomPosition?.x??.5,rz=roomPosition?.z??.5;
    const moved=rx!==lastRoomX||rz!==lastRoomZ;
    lastRoomX=rx;lastRoomZ=rz;
    if((tank?.item.id??null)!==tankId){
      chase?.prey.dispose();chase=null;residue=null;decor=null;grazers=null;feedTime=-Infinity;
      loading?.remove();notice?.remove();notice=null;noticeKey='';
      loading=tankId?status(host,'Đang tải hồ 3D…'):null;
      if(loading){loading.style.top='48%';loading.setAttribute('role','status');}
      tank?.dispose();stand?.dispose();tank=stand=null;standFit=inside=null;readyFor='';removeGenerated(water);water=null;
      equipmentFrame=null;if(fixture)fixture.group.visible=false;
      removeGenerated(flow?.group);flow=null;
      stage.shadow.hide();stage.hideSurface();
      if(tankId){
        tank=instance(itemsById[tankId],setupTank,error);
        tank.group.visible=false;stage.scene.add(tank.group);
        if(!layer){
          stand=instance(standItem(tankId),setupTank,(_item,reason)=>switchToPhoto(reason));
          stand.group.visible=false;stage.scene.add(stand.group);
        }
      }
      for(const obj of [...school,...garden,...(filter?[filter]:[])])obj.group.visible=false;
    }
    if(room&&(moved||previousTank!==tankId))frameEquipment(!tankId);
    if(room&&!tankId&&readyFor!=='empty-room'){
      readyFor='empty-room';queueMicrotask(()=>{if(alive&&!state.tankId)options.onReady?.();});
    }
    if(layer&&next.supportChanged&&inside){
      standFit=layer.support(tank.base.box);refreshFilter(false);
    }
    const filterId=tankId&&itemsById[state.filterId]?.kind==='filter'?state.filterId:null;
    const light=state.ecology?.lighting,fixtureId=tankId&&lampsById[light?.active]?light.active:null;
    const nextBeam=tankId?(fixtureId||(light?.builtIn===false?null:'basic')):null;
    if(beamKind!==nextBeam){
      beamKind=nextBeam;
      fixture?.dispose();fixture=null;beams?.dispose();beams=null;
      if(nextBeam){beams=fixtureIllumination(fixtureId);stage.scene.add(beams.group);}
      if(fixtureId){
        fixture=instance(lampsById[fixtureId],()=>{placeFixture();frameEquipment(false);},error);
        fixture.group.visible=false;stage.scene.add(fixture.group);
      }else frameEquipment(false);
    }
    const previousSurface=inside?.surface;
    water?.setUpkeep(state.ecology?.upkeep);
    if((filter?.item.id??null)!==filterId){
      filter?.dispose();filter=null;
      if(filterId){filter=instance(itemsById[filterId],refreshFilter,error);filter.group.visible=false;stage.scene.add(filter.group);}
      if(inside)refreshFilter();
    } else if(filter?.media){
      if(filter.mountX!==positionOf(state,filterId)?.x)refreshFilter(false);
      filter.media.sync(state.matrixCount);filter.media.ready.then(()=>stage?.invalidate());
      if(flow&&inside.surface!==previousSurface){
        removeGenerated(flow.group);
        flow=createFilterFlow(filter,inside,state.flowPercent);stage.scene.add(flow.group);
      }
    }
    const site=positionOf(state,fixtureId);
    if(fixture?.model&&(fixture.mountX!==site?.x||fixture.mountZ!==site?.z)){
      placeFixture();frameEquipment(false);
    }
    flow?.setPercent(state.flowPercent);
    const valid=(ids,kind)=>tankId?(ids||[]).filter(id=>itemsById[id]?.kind===kind):[];
    water?.setLayout?.(state.ecology?.layout??{});
    const fish=valid(state.fish,'fish'),event=state.ecology?.lastPredation;
    if(tankId===previousTank && event?.id && event.id!==previousIncident && !paused && !document.hidden && !reducedMotion()) {
      const stamp=event.at?new Date(event.at).getTime():Date.now(),r=host.getBoundingClientRect();
      if(Date.now()-stamp<10*60_000 && r.top<window.innerHeight && r.bottom>0) {
        chase?.prey.dispose();chase=launchChase(school,fish,event,inside,elapsed);
      }
    }
    const planted=state.ecology?.garden?.patches?.map(p=>p.id)||state.plants;
    syncList(school,fish,'fish');syncList(garden,valid(planted,'plant'),'plant');
    grazers?.setContents(state.ecology?.garden,garden);
    if(chase && !school.includes(chase.predator)){chase.prey.dispose();chase=null;}
    residue?.setContents(state.ecology);
    decor?.setContents(state.ecology);
    updateLamp();
    const eggs=state.ecology?.fishLife?.brood;
    const fry=(state.ecology?.breeding?.count||0)+(eggs&&eggs.stage!=='eggs'?eggs.count:0);
    if(!layer)stage.canvas.setAttribute('aria-label',room&&!tankId?'Phòng 3D có sàn trống. Kéo để xoay.':'Hồ 3D có '+school.length+' cá lớn, '+fry+' cá con và '+garden.length+' cây. Kéo để xoay, chạm vật phẩm để xem.');
  }
  if(!layer)pickEvents(stage,()=>[...school,...garden,...[filter,fixture,tank].filter(Boolean)].filter(o=>o.model&&o.group.visible).map(o=>o.group)
    .concat(options.onFryClick&&decor?decor.pickables():[]),p=>{
    if(p.pick==='nursery')options.onFryClick?.();
    else if(itemsById[p.pick]?.kind==='fish'&&options.onFishClick)options.onFishClick(p.pick,p.index,school[p.index]?.sex);
    else options.onItemClick?.(p.pick);
  });
  stage.animate(dt=>{
    if(!paused)elapsed+=dt*(reducedMotion()?.27:1);
    worldClock.value=elapsed;
    const age=elapsed-feedTime;
    if(inside){
      flow?.step(paused?0:dt);
      circulation.value=flow?.strength.value??0;
      school.forEach((f,i)=>swim(f,i,inside,elapsed,age,flow,state.ecology,decor));
      if(chase&&!chase.step(elapsed)){chase.prey.dispose();chase=null;}
      residue?.step(elapsed,paused?0:dt,school);
      decor?.step(elapsed);
      garden.forEach((p,i)=>{p.clock.value=elapsed+i*1.79;});
    }
    food.animate(inside,age,state.ecology?.husbandry?.lastPortion,state.ecology?.welfare?.lastMeal?.mode,feedSpoonCount);
  });
  setContents(options);
  return {setContents,movePreview,assetsReady,feed(spoons){if(backup)backup.feed(spoons);else if(state.tankId){feedSpoonCount=spoons;feedTime=elapsed;residue?.feed(elapsed);}},
    zoom(d){(backup||stage)?.zoom(d);},resetView(){if(backup)backup.resetView();else stage?.reset();},
    setPaused(v){paused=Boolean(v);stage?.setPaused(paused);},dispose(){if(!alive)return;alive=false;if(backup)backup.dispose();else release();host.remove();}};
}

export function mountItemViewer(container,item,{onError,matrixCount=0,onReady,flowPercent=100,lampLevel=100,sex,withStand=true}={}) {
  const host=screen(container,true);
  let stage=null,object=null,stand=null,flow=null,closed=false,elapsed=0;
  const clock={value:0};
  function photo(reason){
    object?.dispose();stand?.dispose();object=stand=null;flow=null;stage?.dispose();stage=null;
    host.replaceChildren();
    const img=new Image();img.src=item.kind==='tank'&&withStand?asset(tankSetImage(item.id)):thumbnail(item.id);img.alt=item.name;
    img.style.cssText='position:absolute;inset:11%;width:78%;height:78%;object-fit:contain;';host.append(img);
    status(host,item.kind==='filter'&&matrixCount>0
      ? 'Chế độ ảnh · Đã lắp '+matrixCount+' phần Matrix · Không hỗ trợ xoay 360°'
      : sex==='female'&&isLivebearer(item.id)?'Chế độ ảnh · Ảnh đại diện loài cá'
      : 'Chế độ ảnh · Thiết bị chưa hỗ trợ xoay 360°');
    onError?.(reason);onReady?.();
  }
  try{
    stage=makeStage(host,true,'Mô hình 3D '+item.name+'. Kéo để xoay 360 độ.',()=>photo(new Error('WebGL đã mất kết nối.')),item.kind==='fish');
  }catch(reason){photo(reason);return{dispose(){host.remove();},setFlowPercent(){},setLampLevel(){}};}
  const loading=status(host,'Đang tải mô hình 3D…');
  function error(_item,reason){loading.remove();status(host,'Không tải được mô hình '+_item.name+'.');onError?.(reason);}
  function showTankSet(){
    if(!object?.model||!stand?.model)return;
    const space=interior(object),fit=fitTankStand(stand,object,space);
    const frame=object.base.box.clone().union(fit.box);
    object.group.visible=stand.group.visible=true;
    stage.scene.add(fillTank(space,clock));
    stage.setSurface(frame,true);stage.shadow.fit(fit.box,true);
    stage.frameModel(frame,vec(.35,.19,1),true,object.base.box.getCenter(vec()));loading.remove();onReady?.();
  }
  if(item.kind==='tank'&&withStand){
    stand=instance(standItem(item.id),showTankSet,(_item,reason)=>photo(reason));
    stand.group.visible=false;stage.scene.add(stand.group);
  }
  if(hardscapeIds.has(item.id)){
    const model=item.id.startsWith('sand_')?sandSpecimen(item.id):makeRock(item.id);
    const bounds=new THREE.Box3().setFromObject(model,true);
    object={group:model,clock,dispose(){removeGenerated(model);}};
    stage.setSurface(bounds,true);stage.shadow.fit(bounds,true);stage.frameModel(bounds,vec(.55,.46,1));
    loading.remove();queueMicrotask(()=>{if(!closed)onReady?.();});
  }else object=instance(item,o=>{
    if(item.kind==='tank'&&withStand){showTankSet();return;}
    loading.remove();
    const direction=item.kind==='fish'?vec(.11,.07,1):item.kind==='lamp'?vec(.50,.16,1):vec(.42,.25,1);
    if(item.kind==='lamp')powerFixture(o.emitters,item.tint,lampLevel);
    const frame=o.base.box.clone();
    if(item.kind==='filter'){
      o.media=mediaRack(o,matrixCount,error);
      flow=createFilterFlow(o,null,flowPercent);stage.scene.add(flow.group);
      if(flow.fixed.children.length)frame.expandByObject(flow.fixed,true);
    }
    if(item.kind==='tank'){
      stage.scene.add(fillTank(interior(o),clock));
      stage.setSurface(frame,true);
    }
    if(item.kind!=='fish')stage.shadow.fit(o.base.box);
    stage.frameModel(frame,direction);
    if(o.media)o.media.ready.then(()=>{if(!closed&&stage)onReady?.();});else onReady?.();
  },error,sex);
  if(item.kind==='tank'&&withStand)object.group.visible=false;
  stage.scene.add(object.group);
  stage.animate(dt=>{
    elapsed+=dt*(reducedMotion()?(item.kind==='fish'?0:.20):1);
    clock.value=elapsed;if(object)object.clock.value=elapsed;flow?.step(dt);
  });
  return {dispose(){if(closed)return;closed=true;object?.dispose();stand?.dispose();stage?.dispose();host.remove();},
    setFlowPercent(value){flowPercent=value;flow?.setPercent(value);stage?.invalidate();},
    setLampLevel(value){lampLevel=value;if(item.kind==='lamp')powerFixture(object?.emitters,item.tint,value);stage?.invalidate();},
    zoom(d){stage?.zoom(d);},resetView(){stage?.reset();}};
}

export function mountFishViewer(container,id,options) {
  return mountItemViewer(container,itemsById[id],options);
}


// The room shares one WebGL stage and asset cache across independently placed aquariums.
export {makeStage as createRoomStage,instance as createStudioModel,releaseResources as releaseStudioResources};
