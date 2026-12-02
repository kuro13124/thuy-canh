import * as THREE from 'three';
import { frySchool } from './fry-mesh.js';
import { fishLifeDecor } from './fish-life-scene.js';

const clamp=THREE.MathUtils.clamp;
const TAU=Math.PI*2;

// The four livebearer GLBs use one documented UV atlas. The bottom strip of
// the sailfin material belongs exclusively to the male swordtail's blade.
// Alter dedicated female geometry before a template is shared by its models.
export function femaleGeometry(geometry,id,membrane) {
  const {position:pos,uv,normal}=geometry.attributes;
  const finRoots=new Map();
  // Paired pelvic fins use the same rectangle but insert outside the midline.
  const isAnal=i=>membrane&&Math.abs(pos.getZ(i))<.014&&uv.getX(i)>.50&&uv.getX(i)<.75&&uv.getY(i)>.50&&uv.getY(i)<.83;
  const ringKey=i=>Math.round(uv.getX(i)*10000);
  for(let i=0;i<pos.count;i++){
    if(!isAnal(i))continue;
    const key=ringKey(i),root=finRoots.get(key);
    if(!root||root.y<pos.getY(i))finRoots.set(key,{x:pos.getX(i),y:pos.getY(i)});
  }
  if(id==='swordtail'&&membrane){
    const indices=geometry.index;
    const keep=[];
    for(let j=0;j<(indices?.count??pos.count);j+=3){
      const a=indices?indices.getX(j):j;
      if(uv.getY(a)>.84)continue;
      keep.push(a,indices?indices.getX(j+1):j+1,indices?indices.getX(j+2):j+2);
    }
    geometry.setIndex(keep);
  }
  for(let i=0;i<pos.count;i++){
    let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const u=uv.getX(i),v=uv.getY(i);
    if(membrane&&id==='swordtail'&&v>.84){pos.setXYZ(i,-.16,-.04,0);continue;}
    if(isAnal(i)){
      const root=finRoots.get(ringKey(i));
      const width=clamp((u*1024-520.5)/242,0,1);
      const span=(1-Math.cos(TAU*(v*1024-520.5)/320))*.5;
      const tip=1-Math.abs(2*width-1);
      x=root.x-.028*tip*span;y=root.y-.060*tip*span;
    }else if(id==='guppy'&&membrane&&u<.25){
      x=Math.max(x,-.14)+(Math.min(x,-.14)+.14)*.58;y*=.63;
    }else if((id==='guppy'||id==='molly')&&membrane&&u>.25&&u<.5&&v>.5){
      y-=Math.max(0,y-.06)*.4;
    }
    const belly=Math.exp(-(((x-.115)/.16)**2));
    const heightGain=y<0?.27:0,height=1+heightGain*belly,width=1+.16*belly;
    if(!membrane && normal){
      // Transform the authored smooth normals with the changing cross-section.
      // Rebuilding them independently at UV seams would crease the skin and eyes.
      const slope=-2*(x-.115)/(.16*.16)*belly;
      const ny=normal.getY(i)/height,nz=normal.getZ(i)/width;
      const nx=normal.getX(i)-slope*(ny*y*heightGain+nz*z*.16);
      const mag=Math.hypot(nx,ny,nz)||1;
      normal.setXYZ(i,nx/mag,ny/mag,nz/mag);
    }
    pos.setXYZ(i,x,y*height,z*width);
  }
  if(membrane||!normal)geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
}

function breedingNet(t) {
  const group=new THREE.Group();
  const width=t.size.x*.31, depth=t.size.z*.39, height=(t.surface-t.floor)*.34;
  const x=t.min.x+width*.61,z=t.centre.z+t.size.z*.16,y=t.surface-height*.48;
  group.position.set(x,y,z);
  const mesh=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:'varying vec2 weave;void main(){weave=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 weave;
      void main(){
        vec2 thread=weave*vec2(19.,10.);
        vec2 line=abs(fract(thread+.5)-.5)/max(vec2(.03),fwidth(thread));
        float a=1.-smoothstep(.13,.78,min(line.x,line.y));
        gl_FragColor=vec4(.36,.55,.49,.014+.18*a);
        #include <colorspace_fragment>
      }`});
  const rail=new THREE.MeshStandardMaterial({color:0x577b72,roughness:.63});
  const side=(w,h,px,py,pz,ry=0,rx=0)=>{
    const wall=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mesh);
    wall.rotation.set(rx,ry,0);wall.position.set(px,py,pz);wall.renderOrder=4;group.add(wall);
  };
  side(width,height,0,0,-depth/2);side(width,height,0,0,depth/2);
  side(depth,height,-width/2,0,0,Math.PI/2);side(depth,height,width/2,0,0,Math.PI/2);
  side(width,depth,0,-height/2,0,0,-Math.PI/2);
  const rod=Math.min(width,depth)*.035;
  function beam(w,h,d,px,py,pz){
    const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),rail);
    part.position.set(px,py,pz);group.add(part);
  }
  for(const sign of [-1,1]){
    beam(width+rod,rod,rod,0,height/2,sign*depth/2);
    beam(rod,rod,depth,sign*width/2,height/2,0);
    for(const cross of [-1,1])beam(rod*.52,height,rod*.52,sign*width/2,0,cross*depth/2);
    const outer=t.min.x-x-rod,inner=-width/2;
    beam(inner-outer,rod,rod,(outer+inner)/2,height/2,sign*depth*.27);
    beam(rod,height*.16,rod,outer,height*.43,sign*depth*.27);
  }
  group.userData.pick='nursery';
  return {group,width,depth,height,x,y,z};
}

export function husbandryDecor(t,bedHeight,garden=[],school=[]) {
  const group=new THREE.Group(),net=breedingNet(t),young=frySchool();
  const mountedSurface=t.surface,mountedNetY=net.y;
  const life=fishLifeDecor(t,bedHeight);
  group.add(net.group,young.group,life.group);
  const food=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshStandardMaterial({color:0xad703e,roughness:.93}),32);
  const o=new THREE.Object3D();
  for(let i=0;i<32;i++){
    const angle=i*2.39996,r=Math.sqrt((i+.4)/32);
    const x=t.centre.x+t.size.x*(.12+r*.22*Math.cos(angle));
    const z=t.centre.z+t.size.z*(.14+r*.24*Math.sin(angle));
    o.position.set(x,bedHeight(t,x,z)+t.size.y*.007,z);
    o.scale.set(t.size.y*.009,t.size.y*.0055,t.size.y*.0065);o.rotation.set(i,angle,0);
    o.updateMatrix();food.setMatrixAt(i,o.matrix);
  }
  food.frustumCulled=false;group.add(food);
  let family=null;
  function setContents(ecology){
    net.y=mountedNetY+(t.surface-mountedSurface);
    net.group.position.y=net.y;
    life.setContents(ecology);
    family=ecology?.breeding;
    net.group.visible=Boolean(family?.net);
    food.count=Math.min(32,Math.ceil((ecology?.husbandry?.leftovers||0)*.55));
    food.visible=food.count>0;young.group.visible=Boolean(family?.count);
    young.fish.forEach(({frame},i)=>{frame.visible=i<(family?.count||0);});
  }
  function step(time) {
    life.step(time,school);
    if(!young.group.visible)return;
    const safe=family.net, growth=family.growth??(family.stage==='ready'?1:0);
    const plants=garden.filter(p=>p.base);
    young.fish.forEach(({frame,fin},i)=>{
      if(!frame.visible)return;
      const phase=i*2.39996,s=time*.71+phase;
      const plant=plants[i%Math.max(1,plants.length)];
      const sheltered=!safe&&plant;
      const x=(safe?net.x:sheltered?plant.group.position.x:t.centre.x-t.size.x*.18)+Math.sin(s)*(safe?net.width*.34:t.size.x*(sheltered?.045:.13));
      const z=(safe?net.z:sheltered?plant.group.position.z:t.centre.z+t.size.z*.14)+Math.cos(.8*s+phase)*(safe?net.depth*.29:t.size.z*(sheltered?.05:.16));
      const y=(safe?net.y:sheltered?bedHeight(t,x,z)+t.size.y*.19:t.floor+(t.surface-t.floor)*.58)+Math.sin(.72*s+phase)*net.height*.23;
      const length=Math.min(t.size.x*.12,t.size.y*.20)*(.62+.26*growth);
      frame.scale.setScalar(length);frame.position.set(x,y,z);
      frame.rotation.y=Math.atan2(Math.sin(.8*s+phase)*.6,Math.cos(s));
      fin.morphTargetInfluences[0]=Math.sin(time*(9+i*.34)+phase);
    });
  }
  function keepAdultOutside(x,y,z,length) {
    if(!net.group.visible)return y;
    const dx=Math.abs(x-net.x),dz=Math.abs(z-net.z);
    const clearance=Math.max(dx-net.width*.5-length*.40,dz-net.depth*.5-length*.20);
    const blend=1-THREE.MathUtils.smoothstep(clearance,0,length*.50);
    return THREE.MathUtils.lerp(y,Math.min(y,net.y-net.height*.52-length*.13),blend);
  }
  return {group,setContents,step,keepAdultOutside,
    lifePose:(f,i,time,length,x,y,z,dx,dz)=>life.pose(f,i,time,length,x,y,z,dx,dz,garden,school),
    pickables(){return [net.group,...young.fish.map(f=>f.frame)].filter(g=>g.visible);}};
}
