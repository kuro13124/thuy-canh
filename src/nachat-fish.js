import {BufferAttribute} from 'three';
import {nachatSourceIds} from './nachat-stock.js';

export const nachatFishModels=Object.freeze(Object.fromEntries(Object.keys(nachatSourceIds).map(id=>[id,'nachat_'+id])));

export function displayModelId(item,studio,sex){
  const imported=studio&&sex!=='female'&&Object.hasOwn(nachatFishModels,item.id);
  return imported?nachatFishModels[item.id]:item.modelId??item.id;
}

// These GLBs mark each fin and its free edge directly on the vertices.
// Our fish shader uses the same two weights for both imported and local fins.
export function prepareNachatFish(geometry,material){
  const fins=geometry.getAttribute('_fin'),position=geometry.getAttribute('position');
  const weights=new Float32Array(2*position.count);
  for(let i=0;i<position.count;i++){
    const part=Math.round(fins.getX(i)),edge=fins.getY(i);
    if(part===4||part===5)weights[i*2]=Math.sign(position.getZ(i))*edge*(part===4?1:.35);
    if(part>=1&&part<=3)weights[i*2+1]=edge;
  }
  geometry.setAttribute('finStroke',new BufferAttribute(weights,2));
  geometry.deleteAttribute('_piv');
  material.userData.nachat=true;
  // Write depth for opaque scales and cut out transparent pixels. This keeps
  // other fish and the aquarium glass from sorting through the body.
  material.transparent=false;
  material.alphaTest=.32;
  material.depthWrite=true;
}
