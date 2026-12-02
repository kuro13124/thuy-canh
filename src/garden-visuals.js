import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const gardenCorners={frontLeft:[-.39,.69],frontRight:[.45,.69],backRight:[.78,-.77]};

function softBody() {
  const ellipsoid=(x,y,z,a,b,c,angle=0)=>new THREE.SphereGeometry(1,9,7)
    .scale(a,b,c).rotateZ(angle).translate(x,y,z);
  const pieces=[ellipsoid(0,-.06,.13,.46,.91,.21),ellipsoid(0,.64,.20,.32,.33,.24)];
  for(const sign of [-1,1])pieces.push(ellipsoid(sign*.26,.98,.16,.042,.39,.046,-sign*.42));
  const merged=mergeGeometries(pieces);
  for(const piece of pieces)piece.dispose();
  return merged;
}

function shellWhorl() {
  const points=[],colors=[],indices=[];
  // An expanding tube coiled around the shell apex, with an open last turn.
  const rings=37,sides=8;
  for(let i=0;i<=rings;i++) {
    const t=i/rings,phi=t*Math.PI*4.55,r=.045+.33*t*t,wall=.045+.30*t**2;
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2,edge=r+wall*Math.cos(a);
      points.push(.93*edge*Math.cos(phi),-.10+edge*Math.sin(phi),.67-.27*t+wall*Math.sin(a));
      const band=.60+.36*t+.08*Math.cos(8*phi+a);
      colors.push(.42*band,.265*band,.127*band);
      if(i<rings&&j<sides){
        const k=i*(sides+1)+j;
        indices.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2);
      }
    }
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  shape.setIndex(indices);shape.computeVertexNormals();
  return shape;
}

function leafAnchor(plant) {
  if(!plant?.model || !plant.base)return null;
  if(!plant.eggAnchor){
    const center=plant.base.box.getCenter(new THREE.Vector3());
    const target=center.y+plant.base.size.y*.12;
    let best=-Infinity;
    const anchor=new THREE.Vector3();
    plant.model.traverse(mesh=>{
      const vertices=mesh.geometry?.attributes.position;
      if(!vertices)return;
      for(let i=0;i<vertices.count;i+=3){
        const y=vertices.getY(i),z=vertices.getZ(i);
        const score=z-Math.abs(y-target)*1.8;
        if(score>best){best=score;anchor.fromBufferAttribute(vertices,i);}
      }
    });
    plant.eggAnchor=anchor;
  }
  return plant.group.localToWorld(plant.eggAnchor.clone());
}

export function gardenAnimals(t) {
  const group=new THREE.Group(),pose=new THREE.Object3D();
  function instances(geo,mat,n) {
    const batch=new THREE.InstancedMesh(geo,mat,n);
    batch.count=0;batch.frustumCulled=false;group.add(batch);return batch;
  }
  const body=instances(softBody(),new THREE.MeshStandardMaterial({color:0x978668,roughness:.76}),24);
  const shells=instances(shellWhorl(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.56,side:THREE.DoubleSide}),24);
  const jelly=instances(new THREE.SphereGeometry(1,10,6),new THREE.MeshStandardMaterial({color:0xbacdac,
    transparent:true,opacity:.46,depthWrite:false,roughness:.49}),14);
  const kernels=instances(new THREE.SphereGeometry(1,6,5),new THREE.MeshStandardMaterial({color:0xede3be,roughness:.67}),84);
  const size=t.size.y*.024,glass=t.max.x-t.size.x*.008;
  function glassSpot(i) {
    return new THREE.Vector3(glass,t.floor+(t.surface-t.floor)*(.19+.64*((i*.382+.17)%1)),
      t.centre.z+t.size.z*.71*((i*.618+.79)%1-.5));
  }
  function setContents(garden,plants) {
    group.visible=!!garden&&(garden.snails>0||garden.eggs>0);
    if(!group.visible)return;
    body.count=shells.count=Math.min(garden.snails,24);
    for(let i=0;i<body.count;i++){
      const s=size*(.68+.40*((i*7)%9)/8);
      pose.position.copy(glassSpot(i));pose.rotation.set(0,-Math.PI/2,0);
      pose.rotateZ(i*2.36-.4);pose.scale.setScalar(s);pose.updateMatrix();
      body.setMatrixAt(i,pose.matrix);shells.setMatrixAt(i,pose.matrix);
    }
    jelly.count=kernels.count=0;
    for(const [i,c] of (garden.clutches||[]).slice(0,14).entries()){
      const leaf=leafAnchor(plants.find(p=>c.host&&p.patch?.key===c.host));
      const at=leaf||glassSpot(32+i);
      pose.position.copy(at);pose.rotation.set(0,leaf ? 0 : -Math.PI/2,0);pose.rotateZ(.65+i);
      const s=size*.75;pose.scale.set(s*.58,s*1.28,s*.22);pose.updateMatrix();
      jelly.setMatrixAt(jelly.count++,pose.matrix);
      for(let j=0;j<c.count&&kernels.count<84;j++){
        const offset=new THREE.Vector3(Math.sin(j*2.4)*s*.30,(j-(c.count-1)*.5)*s*.31,s*.12);
        pose.position.copy(at).add(offset.applyQuaternion(pose.quaternion));
        pose.scale.setScalar(s*.19);pose.updateMatrix();kernels.setMatrixAt(kernels.count++,pose.matrix);
      }
    }
    for(const b of [body,shells,jelly,kernels])b.instanceMatrix.needsUpdate=true;
  }
  return {group,setContents};
}
