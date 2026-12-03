import * as THREE from 'three';
import {sandBagCapacity,bedCoordinates} from './studio-hardscape.js';

const clamp=THREE.MathUtils.clamp;

export function pickSandBed(localRay,t,bedCaster){
  // In the room the aquarium's mesh is unposed between frames, so both this
  // ray and the bed are in tank-local metres. This hits raised mounds too.
  let hit;
  if(t.bedMesh?.visible){
    bedCaster.ray.copy(localRay);
    hit=bedCaster.intersectObject(t.bedMesh,false)[0]?.point;
  }else{
    hit=localRay.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-t.floor),new THREE.Vector3());
  }
  if(!hit)return null;
  const point=bedCoordinates(t,hit.x,hit.z);
  if(point.x<-.00001||point.x>1.00001||point.z<-.00001||point.z>1.00001)return null;
  return {x:clamp(point.x,0,1),z:clamp(point.z,0,1)};
}

// A gusseted, cut-corner pouch. The object origin is the actual open corner
// where grains leave the bag, so tilting it never detaches it from the stream.
export function sandPouch({dark,kg},sealed=false){
  const ring=32,positions=[],uv=[],indices=[];
  const sections=[[-.54,.87,.09],[-.48,.95,.54],[-.34,1,.92],
    [-.08,1.02,1],[.18,.96,.85],[.36,.91,.52],[.48,.88,.13],[.53,.87,.065]];
  const cornerX=.435,cornerY=.575;
  for(let j=0;j<sections.length;j++){
    const [height,width,depth]=sections[j];
    for(let i=0;i<=ring;i++){
      const u=i/ring,angle=u*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle);
      const edge=Math.abs(c)**7;
      const x=.5*width*Math.sign(c)*Math.abs(c)**.63;
      const fold=.026*Math.sin(8*angle+j*.85)*edge+.012*Math.cos(5*angle+j);
      const z=(.26*depth+fold)*Math.sign(s)*Math.abs(s)**.58;
      const topRise=j>=sections.length-2?.045*c:0;
      positions.push(x-cornerX,height+topRise-cornerY,z);
      uv.push(1-u,(height+.54)/1.07);
      if(j<sections.length-1&&i<ring){
        const a=j*(ring+1)+i,b=a+ring+1;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  // Close the compressed base. Leave a cut corner only on the bag used to pour.
  for(let i=1;i<ring-1;i++)indices.push(0,i,i+1);
  const top=(sections.length-1)*(ring+1);
  for(let i=sealed?0:3;i<ring/2;i++){
    const a=top+i,b=top+ring-i;
    indices.push(a,a+1,b,b,a+1,b-1);
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  shape.setIndex(indices);shape.computeVertexNormals();
  const label=document.createElement('canvas');label.width=768;label.height=384;
  const ctx=label.getContext('2d');
  ctx.fillStyle=dark?'#c4c8bf':'#d4b88b';ctx.fillRect(0,0,768,384);
  ctx.fillStyle=dark?'#354a48':'#496153';ctx.fillRect(0,89,768,130);
  ctx.fillStyle='#b18e54';ctx.fillRect(0,218,768,6);
  ctx.fillStyle='#f1eadb';ctx.textAlign='center';ctx.font='bold 39px sans-serif';
  for(const x of [192,576])ctx.fillText(dark?'CÁT ĐEN':'CÁT SUỐI',x,167);
  ctx.font='bold 28px sans-serif';ctx.fillStyle='#383d33';
  for(const x of [192,576])ctx.fillText(`${kg} kg`,x,265);
  ctx.fillStyle='#877859';ctx.fillRect(0,7,768,3);ctx.fillRect(0,14,768,2);ctx.fillRect(0,368,768,3);
  // Crinkles gather near the heat seals and the two gussets as the bag empties.
  const relief=document.createElement('canvas');relief.width=384;relief.height=192;
  const crinkle=relief.getContext('2d');crinkle.fillStyle='#808080';crinkle.fillRect(0,0,384,192);
  let seed=1747;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(const edge of [0,192,384]){
    for(let i=0;i<28;i++){
      const side=i%2?1:-1,start=i<14?2:190,end=start===2?1:-1;
      const x=edge+side*noise()*70,y=start+end*(8+noise()*41);
      crinkle.lineWidth=.6+noise()*1.1;crinkle.strokeStyle=i%3?'#969696':'#5e5e5e';
      crinkle.beginPath();crinkle.moveTo(edge+side*noise()*28,start);crinkle.quadraticCurveTo(x,y,x+side*(6+noise()*12),y+end*noise()*8);crinkle.stroke();
    }
  }
  const map=new THREE.CanvasTexture(label);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const bumpMap=new THREE.CanvasTexture(relief);
  const pouch=new THREE.Mesh(shape,new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:.0018,roughness:.76,side:THREE.DoubleSide}));
  pouch.name=sealed?`Bịch cát ${kg} kg`:'Túi cát mở góc';pouch.castShadow=true;
  if(sealed)pouch.scale.setScalar(Math.cbrt(kg));
  return pouch;
}

export function sandPourTool(item){
  const {dark,kg}=item,group=new THREE.Group(),pouch=sandPouch(item);
  const bagCapacity=sandBagCapacity(item.id);
  const bagScale=1+(Math.cbrt(kg)-1)*.36;
  group.name='Rải cát';group.add(pouch);
  const capacity=210,grains=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshStandardMaterial({roughness:1}),capacity);
  grains.name='Hạt cát đang rơi';grains.count=0;grains.frustumCulled=false;
  grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(grains);
  const particle=Array.from({length:capacity},()=>({age:-1,x:0,y:0,z:0,vx:0,vz:0,vy:0,size:0}));
  const dummy=new THREE.Object3D(),colour=new THREE.Color();
  for(let i=0;i<capacity;i++){
    const shade=((17*i)%29)/29;
    colour.setHex(dark?0x55534c:0xe1ca96).multiplyScalar(.77+.4*shade);
    grains.setColorAt(i,colour);
  }
  let tank,bed,scale,remaining=1,held=false,previousCount=0,burst=0,slot=0,drip=0,live=0,tilt=-1.12,lift=0;
  group.visible=false;
  const tip=new THREE.Vector3();
  function aim(t,pos,preview,sampleBed){
    tank=t;bed=sampleBed;scale=Math.min(.145,t.size.x*.27,t.size.y*.40);
    const front=t.max.z+t.bow*(1-(2*pos.x-1)**2);
    tip.set(t.min.x+pos.x*t.size.x,t.max.y+scale*.12,t.min.z+pos.z*(front-t.min.z));
    const count=preview.points?.length||0;
    const portionsLeft=preview.portionsLeft??(bagCapacity-count);
    remaining=clamp(portionsLeft/bagCapacity,0,1);
    held=Boolean(preview.pouring&&portionsLeft>0);
    // A brief tap can begin and end between two draws. It still releases grains.
    if(count>previousCount)burst=Math.min(38,burst+Math.min(24,(count-previousCount)*7));
    previousCount=count;
    group.visible=true;
    pouch.position.copy(tip);pouch.position.y+=lift;
    pouch.scale.set(scale*bagScale,scale*bagScale,scale*bagScale*(.37+.63*remaining));
    pouch.rotation.set(.13,-.13,tilt);
  }
  function emit(){
    const p=particle[slot];slot=(slot+1)%capacity;
    const width=scale*.021,scatter=scale*.21;
    p.age=0;p.x=tip.x+(Math.random()-.5)*width;p.z=tip.z+(Math.random()-.5)*width;
    p.y=pouch.position.y;p.vy=-scale*(.38+Math.random()*.65);
    p.vx=(Math.random()-.5)*scatter;p.vz=(Math.random()-.5)*scatter;
    p.size=scale*(.006+.009*Math.random());
  }
  function step(dt){
    if(!group.visible||!dt||!tank)return;
    const target=held?-2.39:-1.12;
    tilt=target+(tilt-target)*Math.exp(-dt*12);
    const raise=held?scale*.24:0;
    lift=raise+(lift-raise)*Math.exp(-dt*14);
    pouch.position.y=tip.y+lift;
    pouch.rotation.z=tilt;
    if(held)drip+=dt*195;
    const count=Math.floor(drip)+burst;drip-=Math.floor(drip);burst=0;
    for(let i=0;i<count;i++)emit();
    if(!count&&!live)return;
    live=0;
    for(const p of particle){
      if(p.age<0)continue;
      p.age+=dt;
      p.vy=p.y>tank.surface?p.vy-4.2*dt:Math.max(-.38,p.vy-1.35*dt);
      p.x=clamp(p.x+p.vx*dt,tank.min.x,tank.max.x);
      const u=(p.x-tank.min.x)/tank.size.x,front=tank.max.z+tank.bow*(1-(2*u-1)**2);
      p.z=clamp(p.z+p.vz*dt,tank.min.z,front);p.y+=p.vy*dt;
      if((p.y<=(tank.terrainTop??tank.floor)+.001&&p.y<=bed(p.x,p.z))||p.age>2.6){p.age=-1;continue;}
      dummy.position.set(p.x,p.y,p.z);
      dummy.scale.set(p.size,p.size*1.23,p.size);
      dummy.updateMatrix();grains.setMatrixAt(live++,dummy.matrix);
    }
    grains.count=live;grains.instanceMatrix.needsUpdate=true;
  }
  return {group,pouch,aim,step};
}
