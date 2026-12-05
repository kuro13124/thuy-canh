import {Box3,Color,Group,PointLight} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ROOM_WIDTH,ROOM_DEPTH} from './studio-room-layout.js';

export const apartmentModel='fresh/models/tevy_apartment_v2.glb';
export const apartmentEntry={x:.14,y:1.62,z:ROOM_DEPTH/2-.15,yaw:.06,pitch:-.14};
const sofaAndTables=['sofa','coffee_table','bookshelf','plant'];

export function mountApartment(scene,onReady,onError,disposeAsset){
  const group=new Group(),obstacles=[];
  // Match the saved room's floor coordinates while keeping the ceiling and doors at full height.
  group.scale.set(ROOM_WIDTH/6,1,ROOM_DEPTH/4);
  scene.add(group);
  scene.background=new Color(0xc5d2dc);
  const lamp=new PointLight(0xffdcc0,8,3.5);
  lamp.position.set(.35,2.25,-.19);scene.add(lamp);
  let disposed=false;
  new GLTFLoader().loadAsync(window.AQUASAVE_ASSETS?.[apartmentModel]??'./'+apartmentModel).then(({scene:model})=>{
    if(disposed){disposeAsset(model);return;}
    group.add(model);group.updateWorldMatrix(true,true);
    model.traverse(node=>{
      if(!node.isMesh)return;
      node.receiveShadow=true;
      node.castShadow=sofaAndTables.includes(node.name);
      if(node.name==='room_glass'){
        const material=node.material;
        material.transmission=0;material.transparent=true;material.opacity=.27;material.depthWrite=false;
        material.userData.unity={mode:'glass',alpha:.27};
      }else if(node.material.name==='apartment-room_light'){
        node.material.userData.unity={mode:'unlit',color:[.97,.86,.70]};
      }
    });
    for(const name of sofaAndTables){
      const piece=model.getObjectByName(name);
      if(piece)obstacles.push(new Box3().setFromObject(piece));
    }
    onReady();
  }).catch(error=>{if(!disposed)onError(error);});
  function blocked(x,z,halfWidth,halfDepth){
    return obstacles.some(box=>x+halfWidth>box.min.x&&x-halfWidth<box.max.x&&z+halfDepth>box.min.z&&z-halfDepth<box.max.z);
  }
  return {
    canWalk(x,z){return Math.abs(x)<ROOM_WIDTH/2-.10&&Math.abs(z)<ROOM_DEPTH/2-.10&&!blocked(x,z,.12,.12);},
    blocked,
    setClimate({light,cloud}){
      lamp.intensity=3+8*(1-light);
      scene.background.setHex(light<.2?0x253348:0xc5d2dc).lerp(new Color(0xa6adba),cloud*.48);
    },
    dispose(){disposed=true;}
  };
}
