import {BufferGeometry,DoubleSide,Float32BufferAttribute,Group,Matrix4,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {tankFilmFaces} from './tank-film.js';

export function mountTankFilm(root,model,centre){
  const panes=new Map(),positions={},normals={};
  for(const face of Object.keys(tankFilmFaces)){positions[face]=[];normals[face]=[];}
  const worldToTank=new Matrix4(),toTank=new Matrix4();
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),normal=new Vector3();
  const avg=new Vector3(),edge=new Vector3();
  root.updateWorldMatrix(true,true);
  worldToTank.copy(root.matrixWorld).invert();
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const baseGlass=mesh.material.name==='Bottom glass';
    if(!baseGlass&&mesh.material.name!=='Polished low iron glass')return;
    const {position}=mesh.geometry.attributes,index=mesh.geometry.index;
    toTank.multiplyMatrices(worldToTank,mesh.matrixWorld);
    for(let i=0,count=index?.count??position.count;i<count;i+=3){
      a.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(toTank);
      b.fromBufferAttribute(position,index?index.getX(i+1):i+1).applyMatrix4(toTank);
      c.fromBufferAttribute(position,index?index.getX(i+2):i+2).applyMatrix4(toTank);
      normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
      let face;
      if(baseGlass){
        // The tint sits on the visible floor of the glass, underneath the sand.
        if(normal.y<.98)continue;
        face='bottom';
      }else{
        avg.copy(a).add(b).add(c).multiplyScalar(1/3).sub(centre);
        // Exclude each pane's interior surface by checking which way it faces.
        if(Math.abs(normal.x)>Math.abs(normal.z)){
          if(avg.x*normal.x<=0)continue;
          face=normal.x>0?'right':'left';
        }else{
          if(avg.z*normal.z<=0)continue;
          face=normal.z>0?'front':'back';
        }
      }
      for(const v of [a,b,c]){
        // Offset a fraction of a millimetre to avoid fighting the glass depth.
        // Move the curved front consistently in Z so adjacent facets stay sealed.
        if(face==='bottom')v.y+=.00015;
        else if(face==='left'||face==='right')v.x+=Math.sign(normal.x)*.00022;
        else v.z+=Math.sign(normal.z)*.00022;
        positions[face].push(v.x,v.y,v.z);normals[face].push(normal.x,normal.y,normal.z);
      }
    }
  });
  const group=new Group();group.name='Đề-can đen';
  const vinyl=new MeshStandardMaterial({name:'Đề-can đen mờ',color:0x141719,roughness:.86,side:DoubleSide});
  for(const [face,vertices] of Object.entries(positions)){
    if(!vertices.length)continue;
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
    geometry.setAttribute('normal',new Float32BufferAttribute(normals[face],3));
    const pane=new Mesh(geometry,vinyl);
    pane.name=face;pane.visible=false;panes.set(face,pane);group.add(pane);
  }
  if(panes.size===0)vinyl.dispose();
  root.add(group);
  return {group,set(mask){
    for(const [face,pane] of panes)pane.visible=Boolean(mask&tankFilmFaces[face].bit);
  }};
}
