import * as THREE from 'three';

export const hardscapeIds=new Set(['rock_river','rock_slate','sand_pale','sand_dark']);
const clamp=THREE.MathUtils.clamp;
const hash=s=>Array.from(String(s)).reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))|0,37)>>>0;

function stoneMaterial(slate){
  const m=new THREE.MeshStandardMaterial({color:slate?0x46515a:0x8c857a,roughness:slate?.80:.63,flatShading:slate});
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 stoneLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstoneLocal=position;');
    s.fragmentShader='varying vec3 stoneLocal;\n'+s.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec3 p=stoneLocal;float fleck=fract(sin(dot(floor(p*106.),vec3(27.13,81.59,47.49)))*1627.73);',
      'float strata=sin(p.y*74.+sin(p.x*8.+p.z)*.7);',
      slate?'diffuseColor.rgb*=.80+.12*strata+.18*fleck;':'float vein=exp(-pow((p.y+.32*p.x+.16*sin(p.z*7.+p.x*2.)-.38)*26.,2.)); diffuseColor.rgb*=.81+.21*fleck+.09*sin(p.x*7.+p.y*5.); diffuseColor.rgb+=vec3(.065,.059,.047)*(smoothstep(.94,.99,fleck)+vein);'
    ].join('\n'));
  };m.customProgramCacheKey=()=>slate?'slate-strata':'river-granite';
  return m;
}

function slabGeometry(phase){
  const p=[],idx=[],n=12;
  for(let j=0;j<4;j++)for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n,outline=.86+.15*Math.sin(a*3+phase)+.11*Math.cos(a*5+.37*phase);
    const bevel=j===0||j===3?.89:1;
    p.push(bevel*outline*Math.cos(a),[0,.12,.85,1][j]+.046*Math.sin(a*3+phase)*(j/3),bevel*outline*Math.sin(a));
  }
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){
    const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,a+n,b,b,a+n,b+n);
  }
  for(let i=1;i<n-1;i++)idx.push(0,i,i+1,3*n,3*n+i+1,3*n+i);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}

// A unit-scale prop resting on its local y=0 plane. Only rocky surfaces are
// opaque, so aquarium spotlights and directional shadows illuminate them.
export function makeRock(id,key=id){
  const group=new THREE.Group(),phase=(hash(key)%997)/89;
  const slate=id==='rock_slate',material=stoneMaterial(slate);
  if(slate){
    for(let j=0;j<3;j++){
      const rock=new THREE.Mesh(slabGeometry(phase+.58*j),material);
      const r=.50-.068*j;rock.scale.set(r,.084-.008*j,r*.66);
      rock.position.set(j===1?-.038:j*.019,j===0?0:j===1?.074:.140,-j*.015);
      rock.rotation.set(.018*j,.30*j,-.021*j);group.add(rock);
    }
  }else{
    const g=new THREE.IcosahedronGeometry(1,3),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const bend=1+.052*Math.sin(x*3+y*1.9+phase)*Math.cos(z*4-y*2);
      pos.setXYZ(i,(x*.51+y*.045)*bend,Math.max(0,(y*.31+.257)*bend),z*.38*bend);
    }
    // Duplicate triangle vertices carry radial normals on the water-polished stone.
    const rock=new THREE.Mesh(g,material);group.add(rock);
  }
  group.rotation.y=phase*.73;
  group.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
  return group;
}

export function sandField(t,layout,x,z){
  const u=(x-t.min.x)/t.size.x,front=t.max.z+t.bow*(1-(2*u-1)**2);
  const v=(z-t.min.z)/(front-t.min.z);
  const {soil,dark}=sandMix(layout,u,v);
  const ripple=.85+.22*(1-clamp(v,0,1))+.055*Math.sin(u*21+v*9);
  return {amount:soil,dark,y:t.min.y+.00035+t.size.y*.042*soil*ripple};
}
function sandMix(layout,u,v){
  let soil=layout.substrate ? .78 : 0,dark=layout.substrate==='sand_dark'?1:0;
  for(const p of layout.sandPatches||[]){
    const dx=(u-p.x)/.32,dz=(v-p.z)/.32;
    const radial=Math.hypot(dx,dz);
    if(radial>=1.05)continue;
    const rim=1+.046*Math.sin(7*dx+3*dz)*Math.cos(5*dz-2*dx);
    const layer=1-THREE.MathUtils.smoothstep(radial/rim,.06,1);
    if(!layer)continue;
    const last=THREE.MathUtils.smoothstep(layer,0,.21);
    dark=THREE.MathUtils.lerp(dark,p.id==='sand_dark'?1:0,last);
    soil=Math.min(1.6,soil+.82*layer);
  }
  return {soil,dark};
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

export function updateSandGeometry(geometry,t,layout,edge){
  const pos=geometry.attributes.position,uv=geometry.attributes.uv;
  if(!geometry.attributes.bedCover){
    pos.setUsage(THREE.DynamicDrawUsage);
    for(const name of ['bedCover','bedTone']){
      geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(pos.count),1).setUsage(THREE.DynamicDrawUsage));
    }
  }
  const {bedCover,bedTone}=geometry.attributes;
  for(let i=0;i<pos.count;i++){
    const s=sandField(t,layout,pos.getX(i),pos.getZ(i));
    bedCover.setX(i,s.amount);bedTone.setX(i,s.dark);
    // The skirt has six vertices per quad, three pinned to the glass bottom.
    if(!edge||i%6===1||i%6>=4){
      pos.setY(i,s.y);
      if(edge)uv.setY(i,s.y*2.6);
    }
  }
  pos.needsUpdate=bedCover.needsUpdate=bedTone.needsUpdate=true;
  if(edge)uv.needsUpdate=true;
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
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
