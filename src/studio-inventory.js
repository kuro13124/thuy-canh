import {itemsById} from './catalog.js';
import {studioStandsById} from './stand-specs.js';
import {isRoomFurniture,roomPlacementIssue,roomSuggestedPoint,recoverFurniture} from './studio-room-layout.js';
import {purchaseIssue,stockingIssue,tankCapacity} from './tanks.js';
import {isLivebearer} from './breeding.js';
import {nachatSourceIds} from './nachat-stock.js';
import {studioSuppliesById,installStudioSupply} from './studio-supplies.js';
import {hardscapeById,hardscapeInstance,leavesRootsBare,needsSubstrate,sandAt,moveSandPatch,
  sandBagCapacity,availableSandPortions,adjustSandPortions} from './studio-hardscape.js';

const store=Object.freeze({...itemsById,...studioStandsById,...studioSuppliesById,...hardscapeById});
export const studioItem=id=>typeof id==='string'&&Object.hasOwn(store,id)?store[id]:null;
export const studioSells=item=>item.kind!=='fish'||Object.hasOwn(nachatSourceIds,item.id);
export function canPositionItem(id) {
  const kind=studioItem(id)?.kind;
  return ['tank','stand','plant','lamp','rock','substrate'].includes(kind)||id==='internal'||id==='hangon';
}
const validPosition=p=>p&&typeof p==='object'&&!Array.isArray(p)&&
  Object.keys(p).length===2&&['x','z'].every(key=>Object.hasOwn(p,key)&&Number.isFinite(p[key])&&p[key]>=0&&p[key]<=1);

export const maxStudioQuantity=30;
const validQuantity=n=>Number.isInteger(n)&&n>=1&&n<=maxStudioQuantity;
export function stockIssue(state,id,quantity=1,{historical=false}={}) {
  const item=studioItem(id);
  if(!item)return 'Vật phẩm này không có trong cửa hàng.';
  if(!historical&&!studioSells(item))return 'Loài cá này đã ngừng bán trong Thủy Cảnh.';
  if(!Number.isSafeInteger(quantity)||quantity<1)return 'Số lượng mua phải là số nguyên dương.';
  if(!Number.isSafeInteger(state.spent+quantity*item.price)||!Number.isSafeInteger((state.inventory[id]||0)+quantity))return 'Số lượng vượt giới hạn lưu trữ của thiết bị.';
  if(isRoomFurniture(id)){
    const name=item.kind==='stand'?'kệ':'hồ';
    if(quantity!==1)return 'Mỗi mẫu '+name+' chỉ mua được một chiếc.';
    if(state.inventory[id]||Object.hasOwn(state.tanks,id)||Object.hasOwn(state.stands,id))return 'Bạn đã có mẫu '+name+' này.';
  }
  return '';
}

export function stockOrder(state,id,quantity=1,options) {
  const issue=stockIssue(state,id,quantity,options);if(issue)throw new Error(issue);
  const item=studioItem(id);
  return {type:'stockPurchase',itemId:id,kind:item.kind,amount:item.price*quantity,...(quantity>1?{quantity}:{})};
}

export function placementIssue(state,id,target,options={},position,preview=true,legacyRoom=false) {
  const item=studioItem(id);
  if(!item||!(state.inventory[id]>0))return 'Vật phẩm không còn trong kho.';
  if(item.action==='siphon')return 'Dùng bộ hút cặn từ bảng thao tác của hồ.';
  if(!options||typeof options!=='object'||Array.isArray(options))return 'Tùy chọn bố trí không hợp lệ.';
  const allowed=item.kind==='fish'?['sex','inBag','quarantine','expectedRisks','quantity']:item.kind==='media'?['filterId']:item.action==='insertRootTab'?['patchKey']:item.action==='buyFood'?['quantity']:item.kind==='substrate'?['coverage','points']:[];
  if(Object.keys(options).some(key=>!allowed.includes(key)))return 'Tùy chọn không thuộc vật phẩm này.';
  if(isRoomFurniture(id)&&!legacyRoom){
    if(target!==id||Object.hasOwn(state.tanks,id)||Object.hasOwn(state.stands,id))return 'Chọn vật phẩm trong kho muốn đặt.';
    const point=position??roomSuggestedPoint(state,id);
    return point?roomPlacementIssue(state,id,point):'Không còn chỗ trống trong phòng.';
  }
  if(position!=null&&(!canPositionItem(id)||!validPosition(position)))return 'Vị trí đặt không hợp lệ.';
  if(item.kind==='tank')return target===id&&!Object.hasOwn(state.tanks,id)?'':'Chọn đúng hồ chưa đặt.';
  if(typeof target!=='string'||target!==state.activeTankId||!Object.hasOwn(state.tanks,target))return 'Hãy đặt hoặc chọn hồ nhận vật phẩm trước.';
  const tank=state.tanks[target];
  if(item.kind==='substrate'){
    const coverage=options.coverage??'patch';
    if(coverage==='pour'){
      if(position!=null)return 'Vị trí rải cát được xác định theo đường rải.';
      const points=options.points;
      if(!Array.isArray(points)||!points.length)return 'Hãy rải một ít cát xuống đáy hồ.';
      if(points.length>availableSandPortions(state,id))return 'Bịch này không còn đủ cát.';
      for(const point of points)if(!validPosition(point))return 'Chỉ rải cát trong đáy hồ.';
      return '';
    }
    if(!['patch','full'].includes(coverage)||Object.hasOwn(options,'points'))return 'Chọn cách trải nền.';
    if(item.kg!==1)return 'Cầm bịch để rải cát trực tiếp trong hồ.';
    if(state.inventory[id]===1&&availableSandPortions(state,id)<sandBagCapacity(id))return 'Bịch đã mở còn ít cát. Hãy rải bằng tay hoặc mua thêm một bịch nguyên.';
    if(coverage==='full')return tank.substrate?'Hãy thu lớp nền cũ trước khi trải lại.':'';
  }
  if(item.kind==='rock'||item.kind==='substrate')return position||preview?'':'Chạm vị trí muốn đặt trong hồ.';
  if(item.kind==='plant'&&needsSubstrate(id)&&!tank.substrate){
    if(!tank.sandPatches.length)return 'Hãy trải cát trước để cắm rễ cây.';
    if(position?!sandAt(tank,position):!preview)return 'Hãy chọn một chỗ có cát để cắm rễ.';
  }
  if(item.kind==='supply'){
    if(item.action==='buyFood'&&options.quantity!==undefined&&(!Number.isSafeInteger(options.quantity)||options.quantity<1||options.quantity>state.inventory[id]))
      return 'Chọn số gói thức ăn còn trong kho.';
    if(item.action==='insertRootTab'&&typeof options.patchKey!=='string'){
      if(preview&&options.patchKey===undefined&&tank.ecology?.plantHabitat?.patches.some(p=>p.canTab))return '';
      return 'Chọn cụm cây có rễ để cắm viên dinh dưỡng.';
    }
    if(preview){
      // Run the same prerequisite checks as a real installation without changing the displayed tank.
      const copy=typeof structuredClone==='function'?structuredClone(tank):JSON.parse(JSON.stringify(tank));
      try{installStudioSupply(copy,item,options,tank.environment.cursor);}
      catch(error){return error.message;}
    }
    return '';
  }
  if(Object.hasOwn(options,'inBag')&&typeof options.inBag!=='boolean'||Object.hasOwn(options,'quarantine')&&typeof options.quarantine!=='boolean'||options.inBag===false&&options.quarantine)
    return 'Cách thả cá không hợp lệ.';
  if(options.sex!==undefined&&(!isLivebearer(id)||!['male','female'].includes(options.sex)))return 'Giới tính cá không hợp lệ.';
  if(options.expectedRisks!==undefined&&typeof options.expectedRisks!=='string')return 'Đánh giá đàn cá không hợp lệ.';
  if(options.quantity!==undefined){
    if(!validQuantity(options.quantity))return 'Số cá mỗi lần phải từ 1 đến '+maxStudioQuantity+'.';
    if(options.quantity>state.inventory[id])return 'Trong kho không đủ số cá đã chọn.';
    if(options.quarantine&&options.quantity!==1)return 'Bể cách ly chỉ nhận từng con.';
    if(options.quantity>1){
      const next={...tank,fish:[...tank.fish]};
      for(let i=0;i<options.quantity;i++){
        const issue=stockingIssue(next,item,true);if(issue)return issue;
        next.fish.push(id);
      }
    }
  }
  if(item.kind==='media'&&options.filterId!==undefined&&options.filterId!==tank.filterId)return 'Hãy chọn lại bộ lọc nhận Matrix.';
  if(item.kind==='filter'&&tank.fish.length>itemsById[target].capacity+item.capacityBonus)return 'Lọc mới chưa đủ sức chứa cho đàn cá hiện tại.';
  return purchaseIssue(state,id,target,true,options.quarantine===true);
}

export function repositionIssue(state,id,target,position,legacyRoom=false) {
  if(!legacyRoom&&isRoomFurniture(id)){
    if(id!==target||!Object.hasOwn(state.tanks,id)&&!Object.hasOwn(state.stands,id))return 'Chọn vật phẩm đã đặt trong phòng.';
    return roomPlacementIssue(state,id,position);
  }
  if(!validPosition(position))return 'Vị trí đặt không hợp lệ.';
  if(target!==state.activeTankId||!Object.hasOwn(state.tanks,target))return 'Hãy chọn lại hồ muốn bố trí.';
  const tank=state.tanks[target];
  const part=hardscapeInstance(tank,id);
  if(part){
    if(hardscapeById[part.id].kind==='substrate'){
      const moved=moveSandPatch(part,position);
      if(moved.points?.some(p=>!validPosition(p)))return 'Giữ toàn bộ đường rải cát trong đáy hồ.';
      if(leavesRootsBare(tank,tank.sandPatches.map(p=>p===part?moved:p),tank.substrate))return 'Hãy chuyển cây đang cắm rễ trên mảng cát này trước.';
    }
    return '';
  }
  if(!canPositionItem(id))return 'Vật phẩm không thể di chuyển ở vị trí này.';
  if(needsSubstrate(id)&&!sandAt(tank,position))return 'Cây cần một chỗ có cát để cắm rễ.';
  const installed=id===target||tank.plants.includes(id)||tank.filterId===id||tank.lighting?.active===id;
  return installed?'':'Vật phẩm chưa được đặt hoặc đang tháo khỏi hồ này.';
}

export function setItemPosition(tank,id,position) {
  if(id===tank.id)tank.roomPosition=position?{x:position.x,z:position.z}:{x:.5,z:.5};
  else if(position!=null){
    const part=hardscapeInstance(tank,id);
    if(part)Object.assign(part,moveSandPatch(part,position));
    else tank.positions[id]={x:position.x,z:position.z};
  }
}

export function recoverFromTank(state,id,target) {
  if(isRoomFurniture(id)){
    if(target!==id)throw new Error('Hãy chọn đúng vật phẩm trong phòng.');
    return recoverFurniture(state,id);
  }
  if(target!==state.activeTankId||!Object.hasOwn(state.tanks,target))throw new Error('Hãy chọn lại hồ muốn thu vật phẩm.');
  const tank=state.tanks[target],part=hardscapeInstance(tank,id);
  let product=id;
  if(part){
    product=part.id;
    if(hardscapeById[product].kind==='rock')tank.rocks=tank.rocks.filter(r=>r!==part);
    else{
      const patches=tank.sandPatches.filter(p=>p!==part);
      if(leavesRootsBare(tank,patches,tank.substrate))throw new Error('Hãy chuyển cây đang cắm rễ trên mảng cát này trước.');
      tank.sandPatches=patches;
    }
  }else if(tank.substrate&&id===tank.substrate){
    if(leavesRootsBare(tank,tank.sandPatches,null))throw new Error('Hãy chuyển cây sang chỗ có cát trước khi thu nền.');
    tank.substrate=null;
  }else if(tank.plants.includes(id)){
    const patch=tank.garden.patches.find(p=>p.key===id);
    if(!patch||tank.garden.patches.some(p=>p.id===id&&p!==patch))throw new Error('Bụi này đã có chồi tách riêng trong hồ.');
    if(tank.garden.clutches.some(c=>c.host===id))throw new Error('Gỡ trứng ốc trên cụm cây trước khi thu.');
    tank.garden.patches=tank.garden.patches.filter(p=>p!==patch);tank.plants.splice(tank.plants.indexOf(id),1);
  }else if(Object.hasOwn(tank.lighting?.owned??{},id)){
    if(tank.lighting.active===id)tank.lighting.active=null;
    delete tank.lighting.owned[id];
  }else if(Object.hasOwn(tank.filters,id)){
    if(tank.filterId===id&&tank.fish.length>tankCapacity(tank,null))throw new Error('Chuyển bớt cá hoặc lắp lọc khác trước khi tháo.');
    if(tank.filters[id])state.inventory.matrix=(state.inventory.matrix||0)+tank.filters[id];
    const chambers=tank.workshop?.filters?.[id]?.chambers;
    if(chambers)for(let i=0;i<chambers.length;i++)if(chambers[i]==='matrix')chambers[i]=null;
    if(tank.filterId===id)tank.filterId=null;
    delete tank.filters[id];delete tank.environment.water.gear[id];
  }else throw new Error('Vật phẩm không có trong hồ hoặc không thể thu lại.');
  delete tank.positions[id];
  if(part?.points)adjustSandPortions(state,product,part.points.length);
  else state.inventory[product]=(state.inventory[product]||0)+1;
}
