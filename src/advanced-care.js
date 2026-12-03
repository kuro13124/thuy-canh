import {startWaterUpkeep,applyWaterUpkeep,waterUpkeepView,upkeepCosts} from './water-upkeep.js';
import {startGarden,applyGardenAction,gardenView,consumeFood,FOOD_JARS} from './garden-life.js';
import {startFishLife,fishLifeView,releaseBag,startEggBrood,releaseEggYoung,addLifeFish} from './fish-life.js';
import {servePortion} from './husbandry.js';
import {releaseYoung} from './breeding.js';
import {startMineralWater,mineralWaterView} from './mineral-water.js';
import {startFishWelfare,welfareView,welfareActions,welfareCosts,welfareNames,applyWelfareCare} from './fish-welfare.js';
import {startPlantHabitat,plantHabitatView,plantHabitatActions,applyPlantHabitatAction,ROOT_TAB_PRICE} from './plant-habitat.js';
import {takeWaterSample} from './field-notes.js';
import {communityPlan} from './community-plan.js';
import {itemsById} from './catalog.js';
import {applyWorkshop,workshops,workshopCosts,workshopNames,workshopView,diets} from './aquarium-workshop.js';

const waterTasks=new Set(['topOff','skimFilm','wipeCover','fitSkimmer','switchSkimmer','fitAirPump','switchAirPump','replaceStone','fitHeater','setHeater']);
const gardenTasks=new Set(['trimPlant','plantCutting','pickSnails','removeEggs','storeFood','buyFood']);
export const equipmentNames={...workshopNames,fitCave:'Hang đá sinh sản',fitSkimmer:'Đầu hút mặt',fitAirPump:'Bộ sủi khí',replaceStone:'Đá sủi thay thế',fitHeater:'Máy sưởi',small:'Gói thức ăn nhỏ',large:'Hũ thức ăn lớn',insertRootTab:'Viên dinh dưỡng cắm gốc',get fitQuarantine(){return welfareNames.fitQuarantine;}};
const sourceTasks=new Set(['setWaterSource','topOffSource','addWaterLitres']);
export const isNewHabitatAction=action=>action==='takeWaterSample'||action==='releaseQuarantineTo'||sourceTasks.has(action)||plantHabitatActions.has(action)||welfareActions.has(action);

export function startAdvancedCare(tank,time){
  if(tank.fishLife)return;
  startWaterUpkeep(tank);
  startGarden(tank,time);
  startFishLife(tank,time);
}

export function startFullHabitat(tank,time){
  if(tank.waterSamples)return;
  startMineralWater(tank);
  startFishWelfare(tank,time);
  startPlantHabitat(tank,time);
  tank.waterSamples=[];
}

export function advancedView(tank,time) {
  if(!tank?.fishLife)return {};
  const upkeep=waterUpkeepView(tank);
  const additions=tank.waterSamples?{minerals:mineralWaterView(tank),welfare:welfareView(tank,time),plantHabitat:plantHabitatView(tank,time),
    community:communityPlan(tank.id,tank.fish),waterSamples:tank.waterSamples}:{};
  return {upkeep:{...upkeep,cave:!!tank.upkeep.cave,dimmed:time<(tank.upkeep.dimUntil||0)},garden:gardenView(tank,time),fishLife:fishLifeView(tank,time),...additions,
    ...(tank.workshop?{workshop:workshopView(tank,time)}:{})};
}

export function carePrice(action,value) {
  if(Object.hasOwn(workshopCosts,action))return workshopCosts[action];
  if(action==='insertRootTab')return ROOT_TAB_PRICE;
  if(Object.hasOwn(welfareCosts,action))return welfareCosts[action];
  if(action==='fitCave')return 30000;
  if(action==='buyFood'){
    if(Object.hasOwn(diets,value))return diets[value].price;
    if(!Object.hasOwn(FOOD_JARS,value))throw new Error('Chọn cỡ hũ thức ăn.');
    return FOOD_JARS[value].price;
  }
  return Object.hasOwn(upkeepCosts,action)?upkeepCosts[action]:0;
}

export function applyAdvancedCare(tank,action,value,time) {
  if(!tank?.fishLife)throw new Error('Hãy chọn hồ đang nuôi.');
  if(workshops.has(action))return applyWorkshop(tank,action,value,time,itemsById[tank.filterId]?.mediaSlots||0);
  if(isNewHabitatAction(action)){
    if(!tank.waterSamples)throw new Error('Hồ chưa cập nhật các quy tắc chăm sóc này.');
    if(plantHabitatActions.has(action))return applyPlantHabitatAction(tank,action,value,time);
    if(welfareActions.has(action))return applyWelfareCare(tank,action,value,time);
    if(sourceTasks.has(action))return applyWaterUpkeep(tank,action,value,time);
    if(action!=='takeWaterSample'||value!==undefined)throw new Error('Hãy chọn đúng hồ và thao tác chăm sóc.');
    return takeWaterSample(tank,time);
  }
  if(waterTasks.has(action))return applyWaterUpkeep(tank,action,value);
  if(gardenTasks.has(action))return applyGardenAction(tank,action,value,time);
  if(action==='fitCave'){
    if(tank.upkeep.cave)throw new Error('Hồ đã có hang đá.');
    tank.upkeep.cave=true;
  }else if(action==='dimBag'){
    if(!fishLifeView(tank,time).fish.some(f=>f.bagUntil>time))throw new Error('Hồ chưa có túi cá đang làm quen nước.');
    if(tank.upkeep.dimUntil>time)throw new Error('Ánh đèn đang được giảm.');
    tank.upkeep.dimUntil=time+30*60000;
  }else if(action==='releaseBag'){
    if(!Number.isInteger(value))throw new Error('Chọn túi cá cần thả.');
    return releaseBag(tank,value,time);
  }else if(action==='pairEggs')return startEggBrood(tank,value,time);
  else if(action==='recruitEggs')return releaseEggYoung(tank,time);
  else throw new Error('Thao tác chăm hồ không hợp lệ.');
}

export function feedTankPortion(tank,portion,time){
  const nutrition=tank.garden?consumeFood(tank,portion,time):1;
  return servePortion(tank,portion,time,nutrition);
}

export function recruitLivebearers(tank,time){
  const start=tank.fish.length;
  releaseYoung(tank,time);
  if(tank.fishLife)for(let i=start;i<tank.fish.length;i++)addLifeFish(tank,tank.fish[i],time,false,null,true);
}
