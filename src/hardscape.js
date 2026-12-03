import * as THREE from 'three';
import {sandPatchRadius,sandPourLayer,bedCoordinates} from './studio-hardscape.js';
import riverMesh from './assets/stone/river.json' with {type:'json'};
import slateMesh from './assets/stone/slate.json' with {type:'json'};
import sandColor from './assets/stone/sand-color.webp';
import sandNormal from './assets/stone/sand-normal.webp';
import riverColor from './assets/stone/river-color.webp';
import riverNormal from './assets/stone/river-normal.webp';
import slateColor from './assets/stone/slate-color.webp';
import slateNormal from './assets/stone/slate-normal.webp';

export const hardscapeIds=new Set(['rock_river','rock_slate','sand_pale','sand_dark']);
const clamp=THREE.MathUtils.clamp;
const hash=s=>Array.from(String(s)).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))|0,37)>>>0;

// Photogrammetry UVs, normals and geometry are shipped together so a preview
// can be picked and moved immediately, even on the first frame after opening.
const scans={
  rock_river:{data:riverMesh,color:riverColor,normal:riverNormal},
  rock_slate:{data:slateMesh,color:slateColor,normal:slateNormal}
};
const images=new Map();
function scanTexture(url,srgb){
  let image=images.get(url);
  if(!image){
    const source=new THREE.Source(null);
    const ready=new THREE.ImageLoader().loadAsync(url).then(pixels=>{source.data=pixels;});
    image={source,ready};images.set(url,image);
  }
  const texture=new THREE.Texture();
  texture.source=image.source;texture.flipY=false;
  texture.anisotropy=srgb?4:2;
  if(srgb)texture.colorSpace=THREE.SRGBColorSpace;
  if(image.source.data)texture.needsUpdate=true;
  else image.ready.then(()=>{texture.needsUpdate=true;},()=>{images.delete(url);});
  return texture;
}
export function sandMaterial(){
  const map=scanTexture(sandColor,true),normalMap=scanTexture(sandNormal,false);
  for(const texture of [map,normalMap]){
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  }
  return new THREE.MeshStandardMaterial({map,normalMap,normalScale:new THREE.Vector2(.64,.64),
    color:0xffffff,roughness:.96,side:THREE.DoubleSide});
}
function scanGeometry(scan){
  if(!scan.attributes){
    const unpack=(field,Type)=>new Type(Uint8Array.from(atob(scan.data[field]),c=>c.charCodeAt(0)).buffer);
    scan.attributes={position:unpack('position',Float32Array),normal:unpack('normal',Int16Array),
      uv:unpack('uv',Uint16Array),index:unpack('index',Uint16Array)};
  }
  const a=scan.attributes,g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(a.position,3));
  g.setAttribute('normal',new THREE.BufferAttribute(a.normal,3,true));
  g.setAttribute('uv',new THREE.BufferAttribute(a.uv,2,true));
  g.setIndex(new THREE.BufferAttribute(a.index,1));
  return g;
}
export function makeRock(id,key=id){
  const scan=scans[id],slate=id==='rock_slate',angle=(hash(key)%997)/89;
  const group=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({map:scanTexture(scan.color,true),normalMap:scanTexture(scan.normal,false),
    normalScale:new THREE.Vector2(.64,-.64),color:slate?0xc1d1db:0xf6f0e7,roughness:slate?.78:.68});
  const geometry=scanGeometry(scan);
  const base=new THREE.Mesh(geometry,material);group.add(base);
  if(slate){
    const ledge=new THREE.Mesh(geometry,material);
    ledge.scale.set(.79,.86,.80);ledge.position.set(.022,.070,-.011);
    ledge.rotation.set(.055,-.21,.018);group.add(ledge);
  }
  group.rotation.y=angle*.73;
  group.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
  return group;
}

function sandHeight(t,u,v,soil){
  const ripple=.85+.22*(1-clamp(v,0,1))+.055*Math.sin(u*21+v*9);
  return t.min.y+.00035+t.size.y*.042*soil*ripple;
}
export function sandField(t,layout,x,z){
  const {x:u,z:v}=bedCoordinates(t,x,z),{soil,dark}=sandMix(layout,u,v);
  return {amount:soil,dark,y:sandHeight(t,u,v,soil)};
}
function addLayer(mix,p,u,v){
  const layer=patchLayer(p,u,v);
  if(!layer)return;
  mix.dark=THREE.MathUtils.lerp(mix.dark,p.id==='sand_dark'?1:0,THREE.MathUtils.smoothstep(layer,0,.1722));
  // Several scoops in one spot build a higher rounded heap. Successive grains
  // settle into the growing slope, so piles approach their maximum gradually.
  if(p.points||mix.soil>1.6)mix.soil+=(6-mix.soil)*(-Math.expm1(-layer/6));
  else mix.soil=Math.min(1.6,mix.soil+layer);
}
function sandMix(layout,u,v,count=layout.sandPatches?.length||0){
  const mix={soil:layout.substrate ? .78 : 0,dark:layout.substrate==='sand_dark'?1:0};
  for(let i=0;i<count;i++)addLayer(mix,layout.sandPatches[i],u,v);
  return mix;
}
function patchLayer(p,u,v){
  if(p.points)return sandPourLayer(p.points,u,v);
  const dx=(u-p.x)/sandPatchRadius,dz=(v-p.z)/sandPatchRadius,radial=Math.hypot(dx,dz);
  if(radial>=1.05)return 0;
  const rim=1+.046*Math.sin(7*dx+3*dz)*Math.cos(5*dz-2*dx);
  return .82*(1-THREE.MathUtils.smoothstep(radial/rim,.06,1));
}

// Resolve the topmost visible deposit, including overlapping colours and bare glass.
export function sandItemAt(layout,u,v){
  const patches=layout.sandPatches||[];
  for(let i=patches.length-1;i>=0;i--){
    if(patchLayer(patches[i],u,v)>=.018)return {pick:patches[i].id,instanceKey:patches[i].key};
  }
  return layout.substrate?{pick:layout.substrate}:null;
}

export function paintPhotoSand(scenePhoto,layout,project){
  if(!layout.substrate&&!layout.sandPatches?.length)return;
  const sheet=document.createElement('canvas');sheet.width=sheet.height=512;
  sheet.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
  const ctx=sheet.getContext('2d');if(!ctx)return;
  const tex=document.createElement('canvas');tex.width=192;tex.height=144;
  const sand=tex.getContext('2d'),pixels=sand.createImageData(tex.width,tex.height);
  let seed=83;
  for(let j=0;j<tex.height;j++)for(let i=0;i<tex.width;i++){
    const at=(j*tex.width+i)*4,{soil,dark}=sandMix(layout,(i+.5)/tex.width,(j+.5)/tex.height);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=(seed/4294967296-.5)*37;
    pixels.data[at]=202-137*dark+noise;pixels.data[at+1]=188-127*dark+noise;
    pixels.data[at+2]=158-97*dark+noise;pixels.data[at+3]=255*clamp(soil*13,0,1);
  }
  sand.putImageData(pixels,0,0);
  // Thin strips follow the extra frontal curvature of the bowed tank.
  for(let i=0;i<tex.width;i+=2){
    const u=i/tex.width,a=project(u,0),b=project((i+2)/tex.width,0),c=project(u,1);
    const k=sheet.width/100;
    ctx.setTransform((b.x-a.x)*k/2,(b.y-a.y)*k/2,(c.x-a.x)*k/tex.height,(c.y-a.y)*k/tex.height,a.x*k,a.y*k);
    ctx.drawImage(tex,i,0,2,tex.height,0,0,2.05,tex.height);
  }
  scenePhoto.append(sheet);
}

const settledBeds=new WeakMap();
export function updateSandGeometry(geometry,t,layout,edge){
  const pos=geometry.attributes.position,uv=geometry.attributes.uv;
  if(!geometry.attributes.bedCover){
    pos.setUsage(THREE.DynamicDrawUsage);
    for(const name of ['bedCover','bedTone']){
      geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(pos.count),1).setUsage(THREE.DynamicDrawUsage));
    }
  }
  const {bedCover,bedTone}=geometry.attributes;
  // Pouring updates only the topmost layer. Retain the settled profile under
  // every vertex, also invalidating it when a previous layer is moved or lifted.
  const patches=layout.sandPatches||[],last=patches.at(-1),settledCount=Math.max(0,patches.length-1);
  let base=settledBeds.get(geometry);
  const rebuild=!base||base.substrate!==layout.substrate||base.patches.length!==settledCount||
    base.patches.some((part,i)=>part!==patches[i]);
  if(rebuild){
    base={substrate:layout.substrate,patches:patches.slice(0,settledCount),soil:new Float32Array(pos.count),dark:new Float32Array(pos.count)};
    settledBeds.set(geometry,base);
  }
  const mix={soil:0,dark:0};let top=t.min.y;
  for(let i=0;i<pos.count;i++){
    const {x:u,z:v}=bedCoordinates(t,pos.getX(i),pos.getZ(i));
    if(rebuild){
      const settled=sandMix(layout,u,v,settledCount);
      base.soil[i]=settled.soil;base.dark[i]=settled.dark;
    }
    mix.soil=base.soil[i];mix.dark=base.dark[i];
    if(last)addLayer(mix,last,u,v);
    bedCover.setX(i,mix.soil);bedTone.setX(i,mix.dark);
    // The skirt has six vertices per quad, three pinned to the glass bottom.
    if(!edge||i%6===1||i%6>=4){
      const y=sandHeight(t,u,v,mix.soil);
      pos.setY(i,y);top=Math.max(top,y);
      if(edge)uv.setY(i,y*2.6);
    }
  }
  pos.needsUpdate=bedCover.needsUpdate=bedTone.needsUpdate=true;
  if(edge)uv.needsUpdate=true;
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return top;
}
export function prepareSandMaterial(mat){
  const previous=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();
  mat.onBeforeCompile=(s,r)=>{
    previous(s,r);
    s.vertexShader='attribute float bedCover,bedTone;varying vec2 sandBed;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsandBed=vec2(bedCover,bedTone);');
    s.fragmentShader='varying vec2 sandBed;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(sandBed.x<.018)discard; diffuseColor.rgb*=mix(vec3(1),vec3(.115,.131,.152),clamp(sandBed.y,0.,1.));');
  };
  mat.customProgramCacheKey=()=>key+'-poured-sand';
}

export function sandSpecimen(id){
  const dark=id==='sand_dark',group=new THREE.Group(),n=48,rings=15,p=[],colors=[],indices=[];
  const base=new THREE.Color(dark?0x554f48:0xcfb891);
  for(let j=0;j<=rings;j++)for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n,r=j/rings,shape=1+.06*Math.sin(3*a)+.05*Math.cos(7*a);
    const x=Math.cos(a)*r*.5*shape,z=Math.sin(a)*r*.36*shape;
    p.push(x,.17*(1-r*r)**2+.006*(1-r)*Math.sin(17*x+8*z),z);
    const v=.98+.02*Math.sin(i*44.31+j*97.15);colors.push(base.r*v,base.g*v,base.b*v);
    if(j<rings){const k=j*n+i,next=j*n+(i+1)%n;indices.push(k,next,k+n,next,next+n,k+n);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,vertexColors:true,roughness:.98});
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 grainUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngrainUV=position.xz;');
    s.fragmentShader='varying vec2 grainUV;\n'+s.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'float grit=fract(sin(dot(floor(grainUV*340.),vec2(42.31,71.73)))*9132.53);',
      'diffuseColor.rgb*=.74+.51*grit;'
    ].join('\n'));
  };m.customProgramCacheKey=()=>'loose-sand-grains';
  group.add(new THREE.Mesh(g,m));return group;
}
