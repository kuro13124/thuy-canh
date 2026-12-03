import {carePrice,equipmentNames,applyAdvancedCare} from './advanced-care.js';
import {FOOD_JARS,gardenView} from './garden-life.js';
import {diets,openDiet} from './aquarium-workshop.js';

const products=[
  ['supply_chiller','fitChiller','Droplet','Máy làm mát nước, có thể đặt từ 18 đến 26 °C.'],
  ['supply_co2','fitCo2','Waves','Bộ khuếch tán CO₂ khi có đèn. Tắt để giảm CO₂ khi cá đang stress.'],
  ['supply_soil','addSoil','Sprout','Bổ sung chất dinh dưỡng cho vùng rễ trên nền đã trải.'],
  ['supply_bacteria','seedBiofilter','Droplet','Châm vào lọc đang chạy để hỗ trợ vi sinh trong 48 giờ đầu.'],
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
const flavored=Object.entries(diets).map(([diet,spec])=>Object.freeze({
  id:'supply_diet_'+diet,action:'buyFood',diet,value:diet,icon:'Utensils',description:
    'Gói 12 phần. '+(spec.predator?'Ưu tiên cá săn mồi.':spec.mode==='sinking'?'Chìm xuống cho cá tầng đáy.':'Cho ăn theo cỡ miệng và tầng bơi.'),
  kind:'supply',color:'slate',name:spec.name,price:spec.price
}));
export const siphonItem=Object.freeze({
  id:'supply_siphon',kind:'supply',action:'siphon',name:'Bộ hút cặn',icon:'Droplet',color:'slate',price:45000,
  description:'Ống siphon dùng nhiều lần để đưa cặn đáy và nước bẩn ra khỏi hồ.'
});
export const studioSupplies=Object.freeze([...products.map(([id,action,icon,description,value])=>
  Object.freeze({id,action,icon,description,value,kind:'supply',color:'slate',
    get name(){return equipmentNames[value??action];},get price(){return carePrice(action,value);}})),...flavored,siphonItem]);
export const studioSuppliesById=Object.freeze(Object.fromEntries(studioSupplies.map(item=>[item.id,item])));
export const supplyForCare=(action,value)=>studioSupplies.find(item=>item.action===action&&(action!=='buyFood'||item.value===value))??null;

export function loadStudioFood(tank,item,time,quantity=1){
  if(item.diet||tank.workshop?.diet)openDiet(tank,item.diet??'basic',time);
  const previous=gardenView(tank,time)?.food;
  if(!previous)throw new Error('Chọn hồ nhận thức ăn.');
  const size=item.diet?'small':item.value;
  const freshUnits=FOOD_JARS[size].units*quantity;
  const usable=previous.spoiled?0:previous.remaining;
  if(!Number.isSafeInteger(usable+freshUnits))throw new Error('Số muỗng vượt giới hạn lưu trữ của thiết bị.');
  const jar=tank.garden.food;
  if(!usable){jar.openedAt=time;jar.openAgeMs=0;jar.size=size;}
  jar.remaining=usable+freshUnits;
}
export function installStudioSupply(tank,item,options,time){
  if(item.action==='buyFood')return loadStudioFood(tank,item,time,options.quantity);
  return applyAdvancedCare(tank,item.action,options.patchKey??item.value,time);
}
