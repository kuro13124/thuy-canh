import {carePrice,equipmentNames,applyAdvancedCare} from './advanced-care.js';
import {FOOD_JARS,gardenView} from './garden-life.js';

const products=[
  ['supply_cave','fitCave','Shell','Hang đá đặt dưới đáy, tạo chỗ trú và nơi ghép cá đẻ hang.'],
  ['supply_skimmer','fitSkimmer','Waves','Đầu hút gom váng và giữ mặt nước thông thoáng.'],
  ['supply_airpump','fitAirPump','Waves','Máy khí và đá sủi tạo bọt để hỗ trợ trao đổi khí.'],
  ['supply_heater','fitHeater','Flame','Máy sưởi có thể đặt nhiệt độ sau khi lắp vào hồ.'],
  ['supply_quarantine','fitQuarantine','Fish','Bể có lọc riêng để quan sát từng cá mới trước khi nhập đàn.'],
  ['supply_stone','replaceStone','Droplet','Đá sủi mới để thay viên đang bị tắc trong bộ sủi.'],
  ['supply_root_tab','insertRootTab','Sprout','Viên dinh dưỡng dùng cho một cụm cây có rễ cắm trong nền.'],
  ['supply_food_small','buyFood','Utensils','Gói 12 muỗng. Mở từ kho để thêm vào hũ thức ăn của hồ.','small'],
  ['supply_food_large','buyFood','Utensils','Hũ 36 muỗng. Mở từ kho để thêm vào hũ thức ăn của hồ.','large']
];
export const studioSupplies=Object.freeze(products.map(([id,action,icon,description,value])=>
  Object.freeze({id,action,icon,description,value,kind:'supply',color:'slate',
    get name(){return equipmentNames[value??action];},get price(){return carePrice(action,value);}})));
export const studioSuppliesById=Object.freeze(Object.fromEntries(studioSupplies.map(item=>[item.id,item])));
export const supplyForCare=(action,value)=>studioSupplies.find(item=>item.action===action&&(action!=='buyFood'||item.value===value))??null;

export function loadStudioFood(tank,item,time,quantity=1){
  const previous=gardenView(tank,time)?.food;
  if(!previous)throw new Error('Chọn hồ nhận thức ăn.');
  const freshUnits=FOOD_JARS[item.value].units*quantity;
  const usable=previous.spoiled?0:previous.remaining;
  if(!Number.isSafeInteger(usable+freshUnits))throw new Error('Số muỗng vượt giới hạn lưu trữ của thiết bị.');
  const jar=tank.garden.food;
  if(!usable){jar.openedAt=time;jar.openAgeMs=0;jar.size=item.value;}
  jar.remaining=usable+freshUnits;
}
export function installStudioSupply(tank,item,options,time){
  if(item.action==='buyFood')return loadStudioFood(tank,item,time,options.quantity);
  return applyAdvancedCare(tank,item.action,options.patchKey??item.value,time);
}
