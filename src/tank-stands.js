import {Box3,Vector3} from 'three';
import {standsByTank} from './stand-specs.js';

export function standItem(tankId){
  return {id:standsByTank[tankId],kind:'stand',name:'Kệ đỡ hồ cá'};
}

export function fitTankStand(stand,tank,interior){
  const seat=stand.model.getObjectByName('TankSeat');
  const shelf=stand.model.getObjectByName('ServiceShelf');
  if(!seat||!shelf)throw new Error('Kệ thiếu mốc mặt đỡ hoặc ngăn lọc.');
  const top=new Vector3(interior.centre.x,tank.base.box.min.y,interior.centre.z);
  stand.group.position.add(top.sub(seat.getWorldPosition(new Vector3())));
  stand.group.updateMatrixWorld(true);
  return {
    box:new Box3().setFromObject(stand.group,true),
    shelf:shelf.getWorldPosition(new Vector3())
  };
}

// Coordinates inside the square, orthographic photos of the tank and its stand.
const photoBoxes={
  tank:{left:26.28,top:4,width:47.44,height:48.52},
  tank_long:{left:5.75,top:4,width:88.50,height:48.55},
  tank_bow:{left:11.85,top:4,width:76.35,height:52.80}
};
export const photoTankBox=id=>photoBoxes[id];

const photoFloorMarkers={
  tank:[[38.74,39.67],[72.98,42.76],[27.02,48.67]],
  tank_long:[[17.10,36.83],[93.29,43.69],[6.71,44.81]],
  tank_bow:[[23.12,42.24],[87.30,48.02],[12.70,50.25]]
};
export function photoFloorPoint(id,u,v){
  const [backLeft,backRight,frontLeft]=photoFloorMarkers[id];
  const curve=id==='tank_bow' ? 4*u*(1-u)*v : 0;
  return {x:backLeft[0]+u*(backRight[0]-backLeft[0])+v*(frontLeft[0]-backLeft[0])-curve*2.42,
    y:backLeft[1]+u*(backRight[1]-backLeft[1])+v*(frontLeft[1]-backLeft[1])+curve*1.86};
}

export function photoRimPoint(id,u,v){
  const point=photoFloorPoint(id,u,v);
  return {x:point.x,y:point.y-photoFloorMarkers[id][0][1]+photoBoxes[id].top};
}

// Bound the visible product, since catalogue images contain square transparent padding.
export const photoTrim={
  lamp_bar:[28,181,484,331],lamp_planted:[28,159,484,353],lamp_clip:[105,28,407,484],
  overhead:[28,134,484,378],hangon:[43,28,469,485],internal:[128,27,384,484],
  sump:[28,86,484,425],canister:[140,28,372,484]
};
