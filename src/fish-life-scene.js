import * as THREE from 'three';
import {frySchool} from './fry-mesh.js';

const clamp=THREE.MathUtils.clamp;
function mesh(geometry,material,group){
  const part=new THREE.Mesh(geometry,material);group.add(part);return part;
}
function terracottaCave(){
  const group=new THREE.Group(),arch=new THREE.Shape();
  arch.moveTo(-1,0);arch.absarc(0,0,1,Math.PI,0,true);
  arch.lineTo(.78,0);arch.absarc(0,0,.78,0,Math.PI,false);arch.closePath();
  const clay=new THREE.MeshStandardMaterial({color:0xa95b3b,roughness:.94});
  mesh(new THREE.ExtrudeGeometry(arch,{depth:1.16,curveSegments:18,bevelEnabled:true,bevelThickness:.045,bevelSize:.045,bevelSegments:2}),clay,group);
  const back=new THREE.Shape();back.moveTo(-.98,0);back.absarc(0,0,.98,Math.PI,0,true);back.closePath();
  mesh(new THREE.ShapeGeometry(back,18),clay,group);
  return group;
}

export function fishLifeDecor(t,bedHeight) {
  const group=new THREE.Group();
  const cave=terracottaCave(),slateGroup=new THREE.Group(),young=frySchool();
  group.add(cave,slateGroup,young.group);
  const unit=Math.min(t.size.x*.15,t.size.y*.22,t.size.z*.22);
  cave.position.set(t.centre.x-t.size.x*.20,0,t.centre.z-t.size.z*.12);
  cave.position.y=bedHeight(t,cave.position.x,cave.position.z)-unit*.07;
  cave.scale.setScalar(unit);
  const nest=cave.position.clone().add(new THREE.Vector3(0,unit*.46,unit*.88));
  const slate=mesh(new THREE.BoxGeometry(unit*.93,unit*1.8,unit*.13),
    new THREE.MeshStandardMaterial({color:0x666963,roughness:.95}),slateGroup);
  slate.rotation.x=-.11;slate.position.copy(nest);slate.position.y+=unit*.37;
  const eggs=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),
    new THREE.MeshStandardMaterial({color:0xe3bd87,roughness:.47}),16);
  const bagGlass=new THREE.MeshStandardMaterial({color:0xcdeae5,transparent:true,opacity:.19,roughness:.42,
    side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true});
  const bagShape=new THREE.LatheGeometry([[.02,-.95],[.52,-.88],[.86,-.57],[.95,-.1],[1,.44],[.86,.67],[.12,1.03],[.20,1.17]]
    .map(([x,y])=>new THREE.Vector2(x,y)),12);
  const bags=new THREE.InstancedMesh(bagShape,bagGlass,48);
  const ties=new THREE.InstancedMesh(new THREE.CylinderGeometry(.11,.14,.055,8),new THREE.MeshStandardMaterial({color:0xb0b295}),48);
  group.add(eggs,bags,ties);
  for(const inst of [bags,ties,eggs])inst.frustumCulled=false;
  group.visible=false;
  const dummy=new THREE.Object3D(),slots=new Map();
  let life=null;

  function setContents(eco) {
    life=eco?.fishLife;
    group.visible=!!life;
    slots.clear();
    if(!life)return;
    const b=life.brood, krib=b?.speciesId==='kribensis';
    cave.visible=life.cave;slateGroup.visible=!!b&&!krib&&['eggs','larvae'].includes(b.stage);
    eggs.visible=!!b&&['eggs','larvae'].includes(b.stage);
    if(eggs.visible){
      eggs.count=b.count;
      for(let i=0;i<b.count;i++){
        const col=(i%2-.5)*.26,row=Math.floor(i/2)*.18;
        dummy.position.copy(nest);
        // Eggs adhere to the roof of the kribensis cave or to the discus slate.
        dummy.position.x+=col*unit;
        dummy.position.y+=(krib?.26:.13+row)*unit;
        dummy.position.z+=(krib?.11+row:.10)*unit;
        dummy.scale.set(unit*.073,unit*.095,unit*.065);dummy.updateMatrix();eggs.setMatrixAt(i,dummy.matrix);
      }
      eggs.instanceMatrix.needsUpdate=true;
    }
    young.group.visible=!!b&&!eggs.visible;
    for(let i=0;i<young.fish.length;i++)young.fish[i].frame.visible=young.group.visible&&i<b.count;
    const pending=life.fish.filter(f=>f.bagUntil!=null);
    const cols=Math.max(1,Math.ceil(Math.sqrt(pending.length*t.size.x/t.size.z)));
    const rows=Math.max(1,Math.ceil(pending.length/cols));
    const radius=Math.min(t.size.y*.20,t.size.x/(2.4*cols),t.size.z/(2.4*rows));
    bags.count=ties.count=pending.length;
    for(const [slot,f] of pending.entries()){
      const x=t.centre.x+((slot%cols+.5)/cols-.5)*t.size.x*.91;
      const z=t.centre.z+((Math.floor(slot/cols)+.5)/rows-.5)*t.size.z*.87;
      const center=new THREE.Vector3(x,t.surface-radius*.50,z);
      slots.set(f.index,{center,radius});
      dummy.position.copy(center);dummy.scale.setScalar(radius);dummy.updateMatrix();bags.setMatrixAt(slot,dummy.matrix);
      dummy.position.y+=radius*1.04;dummy.updateMatrix();ties.setMatrixAt(slot,dummy.matrix);
    }
    bags.instanceMatrix.needsUpdate=ties.instanceMatrix.needsUpdate=true;
  }

  function pose(f,i,time,length,x,y,z,dx,dz,garden,school){
    const info=life?.fish[i];
    if(!info)return null;
    const s=slots.get(i);
    let slope=0;
    if(s){
      length=Math.min(length,s.radius*1.48);
      x=s.center.x+Math.sin(time*.48+i)*s.radius*.10;y=s.center.y;
      z=s.center.z+Math.cos(time*.55+i)*s.radius*.12;dx=.6;dz=.31*Math.sin(time*.68+i);
    }else if(life.brood?.speciesId==='kribensis'&&['eggs','larvae'].includes(life.brood.stage)
      &&(i===life.brood.mother||i===life.brood.father)){
      const guard=i===life.brood.father;
      x=nest.x+(guard?Math.sin(time*.63)*unit*1.2:Math.sin(time*.49)*unit*.07);
      y=nest.y+(guard?unit*.36:0);z=nest.z+(guard?.94:.06)*unit;
      dx=guard?Math.cos(time*.63):.2;dz=guard?.5:-1;
    }else if(f.item.id==='tiger_barb'&&life.nipping.length){
      const target=school[life.nipping[i%life.nipping.length]]?.group;
      const cycle=life.barbCount>=5?44:13;
      const phase=(time+i*3.7)%cycle;
      if(target&&phase<3){
        const toward=target.position,burst=Math.sin(Math.PI*phase/3)*.82;
        const aimX=toward.x-Math.cos(target.rotation.y)*target.scale.x*.44;
        const aimZ=toward.z+Math.sin(target.rotation.y)*target.scale.x*.44;
        dx=THREE.MathUtils.lerp(dx,aimX-x,burst);dz=THREE.MathUtils.lerp(dz,aimZ-z,burst);
        x=THREE.MathUtils.lerp(x,aimX,burst);z=THREE.MathUtils.lerp(z,aimZ,burst);
        y=THREE.MathUtils.lerp(y,toward.y,burst);
      }
    }else if(info.nipped){
      const plants=garden.filter(p=>p.base), plant=plants[i%Math.max(1,plants.length)];
      const hiding=plant?plant.group.position:nest;
      const avoid=info.nipIntensity*(.55+.16*Math.sin(time*.72+i));
      x=THREE.MathUtils.lerp(x,hiding.x,avoid);z=THREE.MathUtils.lerp(z,hiding.z,avoid);
      y=THREE.MathUtils.lerp(y,bedHeight(t,hiding.x,hiding.z)+t.size.y*.21,avoid);
    }else if(f.item.id==='kuhli'||f.item.id==='cory_panda'){
      const dip=.5+.5*Math.sin(time*(f.item.id==='kuhli'?.31:1.2)+i);
      y=bedHeight(t,x,z)+f.base.size.y*length*(f.item.id==='kuhli'?(.62-.95*dip):(.6+.34*(1-dip)));
      slope=f.item.id==='cory_panda'?-.23*dip:0;
    }
    return {x,y,z,dx,dz,length,slope};
  }
  function step(time,school){
    if(!young.group.visible||!life?.brood)return;
    const b=life.brood;
    const parent=school[b.feedingParent??b.mother??b.father];
    const at=parent?.group.position||nest;
    for(const [i,{frame,fin}] of young.fish.entries()){
      if(!frame.visible)continue;
      const phase=time*.8+i*1.7;
      if(b.speciesId==='discus'&&b.stage==='fry'&&parent){
        const side=i%2?1:-1,scale=parent.group.scale.x;
        frame.position.set((i-1.5)*.095,.04,side*.13).multiplyScalar(scale)
          .applyQuaternion(parent.group.quaternion).add(at);
        frame.rotation.y=parent.group.rotation.y+side*.85;
      }else{
        frame.position.set(at.x+Math.sin(phase)*unit*.85,at.y+unit*(.16+.19*Math.sin(phase*.9)),
          at.z+Math.cos(phase)*unit*.58);
        frame.position.y=clamp(frame.position.y,bedHeight(t,frame.position.x,frame.position.z)+unit*.13,t.surface-unit*.17);
        frame.rotation.y=phase;
      }
      frame.scale.setScalar(unit*(b.stage==='ready'?.52:.29));fin.morphTargetInfluences[0]=Math.sin(time*10+i);
    }
  }
  return {group,setContents,pose,step};
}
