import {standDesigns,standsByTank,standSupportsTank} from './stand-specs.js';
import {tankVariants} from './tank-variants.js';
export {standSupportsTank} from './stand-specs.js';

export const ROOM_WIDTH=4.4, ROOM_DEPTH=3.5;
// Metres measured from the GLBs. The bowed fronts extend in +Z from the support origin.
const sizes={
  tank:[.38,.38,0,.38],stand_cube:[.397,.4043,.00365,.46],
  tank_long:[.762,.312,0,.32],stand_long:[.779,.3363,.00365,.42],
  tank_bow:[.835,.495,.045,.481],stand_bow:[.854,.514,.045,.49]
};
for(const tank of tankVariants)sizes[tank.id]=[tank.width/100,tank.depth/100,0,tank.height/100];
for(const [id,{width,depth,height,bow}] of Object.entries(standDesigns))
  sizes[id]=[width/100,(depth+bow)/100,bow/200,height/100];
export const roomFootprints=Object.freeze(Object.fromEntries(Object.entries(sizes).map(
  ([id,[width,depth,offsetZ,height]])=>[id,Object.freeze({width,depth,offsetZ,height})]
)));
export const isRoomFurniture=id=>Object.hasOwn(roomFootprints,id);
const wallDistance=.02;
const furnitureGap=.018;
const ownedStand=(state,id)=>Object.hasOwn(state.stands,id)?state.stands[id]:null;
const isTank=id=>Object.hasOwn(roomFootprints,id)&&!id.startsWith('stand_');
export function tankOnStand(state,standId){
  return Object.values(state.tanks).find(t=>t.standId===standId)??null;
}
export function roomSuggestedSupport(state,id,preferred={x:.5,z:.5}){
  let nearest=null,distance=Infinity;
  for(const stand of Object.values(state.stands)){
    if(!standSupportsTank(stand.id,id)||tankOnStand(state,stand.id))continue;
    const {x,z}=stand.roomPosition;
    const gap=((x-preferred.x)*ROOM_WIDTH)**2+((z-preferred.z)*ROOM_DEPTH)**2;
    if(gap<distance){distance=gap;nearest=stand;}
  }
  return nearest?{...nearest.roomPosition,rotation:nearest.roomRotation??0,standId:nearest.id}:null;
}
function footprint(id,point){
  const {width,depth,offsetZ}=roomFootprints[id],a=point.rotation??0,c=Math.cos(a),s=Math.sin(a);
  return {x:(point.x-.5)*ROOM_WIDTH+s*offsetZ,z:(point.z-.5)*ROOM_DEPTH+c*offsetZ,
    right:[c,-s],front:[s,c],halfW:width/2,halfD:depth/2};
}
function reach(box,[x,z]){
  return Math.abs(box.right[0]*x+box.right[1]*z)*box.halfW+Math.abs(box.front[0]*x+box.front[1]*z)*box.halfD;
}
function intersect(a,b){
  const dx=b.x-a.x,dz=b.z-a.z;
  return [a.right,a.front,b.right,b.front].every(axis=>
    Math.abs(dx*axis[0]+dz*axis[1])<reach(a,axis)+reach(b,axis)+furnitureGap);
}
function touchesWall(box,halfWidth=reach(box,[1,0]),halfDepth=reach(box,[0,1])){
  return Math.abs(box.x)+halfWidth+wallDistance>ROOM_WIDTH/2||
    Math.abs(box.z)+halfDepth+wallDistance>ROOM_DEPTH/2;
}
function floorFurniture(state){
  return [...Object.values(state.stands),...Object.values(state.tanks).filter(t=>!t.standId)];
}
function placedFootprint(piece){
  return footprint(piece.id,{...piece.roomPosition,rotation:piece.roomRotation});
}
function pointValid(point){
  return !!point&&typeof point==='object'&&!Array.isArray(point)&&
    ['x','z'].every(k=>Number.isFinite(point[k])&&point[k]>=0&&point[k]<=1)&&
    (point.rotation===undefined||Number.isFinite(point.rotation)&&Math.abs(point.rotation)<=Math.PI*2+.00001)&&
    Object.keys(point).every(k=>['x','z','rotation','standId'].includes(k));
}
export function roomPlacementIssue(state,id,point){
  if(!isRoomFurniture(id)||!pointValid(point))return 'Vị trí hoặc góc xoay trong phòng không hợp lệ.';
  if(!isTank(id)&&point.standId!=null)return 'Kệ cần đặt trên sàn phòng.';
  if(!isTank(id)&&tankOnStand(state,id))return 'Dời hồ khỏi mặt kệ trước khi di chuyển kệ.';
  if(point.standId!=null){
    if(!standSupportsTank(point.standId,id))return 'Kệ không vừa đáy hồ hoặc không đủ tải khi hồ đầy.';
    if(!ownedStand(state,point.standId))return 'Hãy đặt kệ vào phòng trước.';
    const onTop=tankOnStand(state,point.standId);
    return onTop&&onTop.id!==id?'Mặt kệ đang có hồ.':'';
  }
  const box=footprint(id,point);
  if(touchesWall(box))return 'Vật phẩm chạm tường. Hãy đưa vào trong phòng.';
  for(const other of floorFurniture(state)){
    if(other.id===id)continue;
    if(intersect(box,placedFootprint(other)))
      return 'Chỗ này đang có vật phẩm. Hãy chọn khoảng sàn trống.';
  }
  return '';
}
// Used for an initial preview, headless placement and converting former bundled sets.
export function roomSuggestedPoint(state,id,preferred={x:.5,z:.5}){
  if(!isRoomFurniture(id))return null;
  if(pointValid(preferred)&&!roomPlacementIssue(state,id,preferred))return {...preferred};
  const rotation=Number.isFinite(preferred?.rotation)?preferred.rotation:0;
  const x=Number.isFinite(preferred?.x)?preferred.x:.5,z=Number.isFinite(preferred?.z)?preferred.z:.5;
  if(!pointValid({x:.5,z:.5,rotation})||!isTank(id)&&tankOnStand(state,id))return null;
  const obstacles=floorFurniture(state).filter(piece=>piece.id!==id).map(placedFootprint);
  // Every candidate has identical orientation. Slide one box across the grid.
  const box=footprint(id,{x:.5,z:.5,rotation}),offsetX=box.x,offsetZ=box.z;
  const halfWidth=reach(box,[1,0]),halfDepth=reach(box,[0,1]);
  let best=null,distance=Infinity;
  for(let row=1;row<36;row++)for(let col=1;col<44;col++){
    const px=col/44,pz=row/36;
    const d=((px-x)*ROOM_WIDTH)**2+((pz-z)*ROOM_DEPTH)**2;
    if(d>=distance)continue;
    box.x=(px-.5)*ROOM_WIDTH+offsetX;box.z=(pz-.5)*ROOM_DEPTH+offsetZ;
    if(touchesWall(box,halfWidth,halfDepth)||obstacles.some(other=>intersect(box,other)))continue;
    best={x:px,z:pz,rotation};distance=d;
  }
  return best;
}
export function positionFurniture(state,id,point){
  const p=point??roomSuggestedPoint(state,id);
  if(!p)throw new Error('Không còn chỗ trống trong phòng.');
  if(isTank(id)){
    const tank=state.tanks[id],stand=p.standId?state.stands[p.standId]:null;
    tank.standId=stand?.id??null;
    tank.roomPosition=stand?{...stand.roomPosition}:{x:p.x,z:p.z};
    tank.roomRotation=stand?stand.roomRotation:p.rotation??0;
  }else state.stands[id]={id,roomPosition:{x:p.x,z:p.z},roomRotation:p.rotation??0};
}
export function roomRecoveryIssue(state,id){
  if(!isRoomFurniture(id))return 'Vật phẩm không thuộc phòng.';
  if(!isTank(id)){
    if(!ownedStand(state,id))return 'Kệ chưa được đặt.';
    return tankOnStand(state,id)?'Dời hồ khỏi mặt kệ trước khi thu kệ.':'';
  }
  const tank=state.tanks[id];
  if(!tank)return 'Hồ chưa được đặt.';
  if(tank.fish.length||tank.breeding?.brood||tank.fishLife?.brood||tank.welfare?.quarantine)
    return 'Chuyển cá và chăm xong lứa con trước khi thu hồ. Bạn vẫn có thể dời nguyên hồ.';
  return '';
}
export function recoverFurniture(state,id){
  const issue=roomRecoveryIssue(state,id);
  if(issue)throw new Error(issue);
  if(isTank(id)){
    const tank=state.tanks[id];
    tank.standId=null;
    state.storedTanks[id]=tank;
    delete state.tanks[id];
    if(state.activeTankId===id)state.activeTankId=Object.keys(state.tanks)[0]??null;
  }else delete state.stands[id];
  state.inventory[id]=(state.inventory[id]||0)+1;
}
export function separateOldSets(state){
  // The former game showed one tank at a time. Their old positions could coincide.
  const tanks=Object.values(state.tanks);
  state.tanks={};
  for(const tank of tanks){
    const standId=standsByTank[tank.id];
    const p=roomSuggestedPoint(state,standId,tank.roomPosition??{x:.5,z:.5});
    if(!p)throw new Error('Không tìm được chỗ cho kệ hồ cũ.');
    positionFurniture(state,standId,p);
    state.tanks[tank.id]=tank;
    positionFurniture(state,tank.id,{...p,standId});
  }
  for(const [id,stand] of Object.entries(standsByTank))
    if(state.inventory[id])state.inventory[stand]=(state.inventory[stand]||0)+state.inventory[id];
}
