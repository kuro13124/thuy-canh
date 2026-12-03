import {lightTransmissionAt,plantLightDose} from './water-upkeep.js';
import {decomposedFood} from './food-decay.js';
import {makeGardenPatch,plantCorners,seedPlantBed,accumulatePlantBeds,finishPlantDay,plantBedsCanSkip} from './plant-habitat.js';

const DAY=86_400_000, HOUR=3_600_000;
const shelfLife=90*DAY;
const maxSnails=24, incubationDays=5;
const corners=plantCorners;
const dailyGrowth={anubias:1.7,java_fern:2,java_moss:3,amazon_sword:3.4,vallisneria:5.2,
  cryptocoryne:2.2,rotala:6.8,ludwigia:5.7,bacopa:4.5,buce:1.4};
const scale=(value,min,max)=>Math.min(max,Math.max(min,value));

export const FOOD_JARS=Object.freeze({
  small:Object.freeze({price:8000,units:12}),large:Object.freeze({price:18000,units:36}),
});
const measures={small:1,normal:2,large:3};

function newJar(size,remaining) {
  return {size,remaining,openedAt:null,storage:'cool',openAgeMs:0};
}

export function startGarden(tank,time) {
  if(tank.garden || !tank.environment)return;
  tank.garden={cursor:time,nextDay:time+DAY,patches:tank.plants.map(id=>makeGardenPatch(id)),
    cuttings:0,snails:0,clutches:[],decomposedFood:0,food:newJar('starter',8)};
}

function gardenOf(tank) {
  if(!tank?.garden)throw new Error('Hãy chọn hồ cần chăm.');
  return tank.garden;
}

export function plantArrived(tank,id,time) {
  const g=gardenOf(tank);
  if(!Object.hasOwn(dailyGrowth,id)||!tank.plants.includes(id)||g.patches.some(p=>p.key===id))
    throw new Error('Cây đã được trồng hoặc chưa được mua cho hồ.');
  const patch=makeGardenPatch(id);
  if(tank.plantHabitat)seedPlantBed(patch,time);
  g.patches.push(patch);
  // Leaf inspection is repeatable for this shipment when a ledger is replayed.
  let stamp=Math.floor(time/DAY);
  for(const c of tank.id+id)stamp=(Math.imul(stamp,31)+c.charCodeAt(0))>>>0;
  if(stamp%3===0)g.clutches.push({count:3,hatchesAt:time+incubationDays*DAY,host:id});
}

function shadeOf(g) {
  const foliage=g.patches.reduce((sum,p)=>sum+p.growth*(dailyGrowth[p.id]>=4?.18:.095),0);
  const thickest=g.patches.reduce((value,p)=>Math.max(value,p.growth),0);
  return scale(foliage+Math.max(0,thickest-70)*.72,0,95);
}

// Growth response saturates sooner in shade-tolerant foliage. The multipliers
// are game parameters in equivalent built-in lamp hours per day.
const lowLight=new Set(['anubias','java_fern','java_moss','buce','cryptocoryne']);
const stemLight=new Set(['rotala','ludwigia','bacopa']);

function growDay(g,hours,transmission,dayEnd,dose=null) {
  const shade=shadeOf(g),dailyLight=dose===null?hours/8*transmission/100:dose/8;
  let dyingLeaves=0,settled=true;
  for(const p of g.patches) {
    const demand=dose===null?1:lowLight.has(p.id)?.75:stemLight.has(p.id)?1.2:1;
    const light=dailyLight/demand;
    const growth=dailyGrowth[p.id]*scale(light,dose===null?.2:0,1.2)*(1-.003*shade);
    const target=scale(105-1.25*Math.max(0,shade-24)-Math.max(0,p.growth-62)*.95
      -Math.max(0,1-light)*26,16,100);
    const daily=p.bed?finishPlantDay(p,light,growth,target):{growth,target};
    const newGrowth=scale(p.growth+daily.growth,p.bed?8:0,100);
    const change=scale(daily.target-p.lowerLeaves,-7,4);
    if(daily.changingReserves||Math.abs(newGrowth-p.growth)>1e-8||Math.abs(change)>1e-8)settled=false;
    dyingLeaves+=Math.max(0,-change);
    p.lowerLeaves+=change;
    p.growth=newGrowth;
  }
  for(const clutch of g.clutches){
    if(clutch.hatchesAt<=dayEnd)g.snails=Math.min(maxSnails,g.snails+clutch.count);
  }
  g.clutches=g.clutches.filter(c=>c.hatchesAt>dayEnd);
  // Sparse snails subsist on biofilm. Surplus decomposing food/leaves support
  // an egg clutch, so removing eggs and excess food interrupts the cycle.
  const available=g.decomposedFood+dyingLeaves*.28;
  if(g.snails>0 && g.snails<maxSnails && g.clutches.length<2 && available>=4){
    g.clutches.push({count:Math.min(6,Math.max(2,Math.floor(available/4))),hatchesAt:dayEnd+incubationDays*DAY,host:null});
  }else if(available<1&&g.snails>3)g.snails--;
  g.decomposedFood=0;
  return settled;
}

export function advanceGarden(tank,end) {
  const g=tank?.garden;
  if(!g||end<=g.cursor)return;
  const start=g.cursor,jar=g.food;
  if(jar.openedAt!==null)jar.openAgeMs=Math.min(shelfLife,jar.openAgeMs+(end-start)*(jar.storage==='warm'?3:1));
  const care=tank.environment.husbandry;
  let scraps=care?.leftovers||0, cursor=start;
  function decayUntil(stop) {
    if(tank.plantHabitat)accumulatePlantBeds(g.patches,cursor,stop,tank.workshop);
    if(tank.lighting)tank.lighting.gardenDose+=plantLightDose(tank,cursor,stop);
    const decayed=decomposedFood(scraps,(stop-cursor)/HOUR,care?.lastSpoons!==undefined);
    g.decomposedFood+=decayed;scraps-=decayed;cursor=stop;
  }
  while(g.nextDay<=end) {
    decayUntil(g.nextDay);
    const transmission=lightTransmissionAt(tank,g.nextDay);
    const dose=tank.lighting?.gardenDose??null;
    const settled=growDay(g,care?.lightHours??8,transmission,g.nextDay,dose);
    if(tank.lighting)tank.lighting.gardenDose=0;
    g.nextDay+=DAY;
    // Once fully grown with stable leaves and no incoming nutrients, all
    // future days are identical until the next feeding or care transaction.
    if(!scraps && !g.clutches.length && g.snails<=3 && g.nextDay<=end &&
        settled && (!tank.plantHabitat||plantBedsCanSkip(g,g.nextDay-DAY,dose===null||dose>0)) &&
        !(tank.upkeep?.dimUntil>g.nextDay-DAY) && transmission===lightTransmissionAt(tank,end) &&
        (dose===null||Math.abs(dose-plantLightDose(tank,g.nextDay-DAY,g.nextDay))<1e-8)) {
      const skipped=Math.floor((end-g.nextDay)/DAY)+1;
      g.nextDay+=skipped*DAY;cursor=g.nextDay-DAY;
    }
  }
  decayUntil(end);g.cursor=end;
}

function canTrim(p){return p.growth>=65;}

export function gardenView(tank,time=tank?.environment?.cursor) {
  const g=tank?.garden;
  if(!g)return null;
  const jar=g.food,extra=jar.openedAt===null?0:Math.max(0,time-g.cursor)*(jar.storage==='warm'?3:1);
  const age=Math.min(shelfLife,jar.openAgeMs+extra);
  return {patches:g.patches.map(({bed,...p})=>({...p,...(bed?{placement:bed.placement}:{}),growth:Math.round(p.growth),lowerLeaves:Math.round(p.lowerLeaves),canTrim:canTrim(p)})),
    shade:Math.round(shadeOf(g)),snails:g.snails,eggs:g.clutches.reduce((sum,c)=>sum+c.count,0),
    clutches:g.clutches.map(c=>({...c})),cuttings:g.cuttings,freeCorners:corners.filter(c=>!g.patches.some(p=>p.corner===c)),
    food:{size:jar.size,remaining:jar.remaining,storage:jar.storage,openedAt:jar.openedAt,
      freshness:Math.ceil((shelfLife-age)*100/shelfLife),spoiled:age>=shelfLife,canBuy:jar.remaining===0||age>=shelfLife}};
}

export function applyGardenAction(tank,action,value,time) {
  const g=gardenOf(tank);
  if(g.cursor!==time)throw new Error('Hãy cập nhật thời gian của hồ trước khi chăm.');
  switch(action) {
    case 'trimPlant': {
      const p=g.patches.find(p=>p.key===value);
      if(!p||!canTrim(p))throw new Error('Hãy chọn bụi đã mọc đủ dày để tỉa.');
      p.growth=37;
      if(p.id==='rotala')g.cuttings=Math.min(corners.length,g.cuttings+1);
      return;
    }
    case 'plantCutting': {
      if(!g.cuttings||!corners.includes(value)||g.patches.some(p=>p.corner===value))
        throw new Error('Cần ngọn Rotala đã tỉa và một góc trống.');
      const cutting=makeGardenPatch('rotala',value);
      if(tank.plantHabitat)seedPlantBed(cutting,time);
      g.cuttings--;g.patches.push(cutting);return;
    }
    case 'pickSnails':
      if(!g.snails)throw new Error('Hồ chưa có ốc để bắt.');
      g.snails=Math.max(0,g.snails-3);return;
    case 'removeEggs':
      if(!g.clutches.length)throw new Error('Chưa thấy ổ trứng ốc trong hồ.');
      g.clutches=[];return;
    case 'storeFood':
      if(!['cool','warm'].includes(value)||value===g.food.storage)throw new Error('Hãy chọn chỗ cất thức ăn khác.');
      g.food.storage=value;return;
    case 'buyFood':
      if(!Object.hasOwn(FOOD_JARS,value))throw new Error('Cỡ lọ thức ăn không hợp lệ.');
      if(!gardenView(tank,time).food.canBuy)throw new Error('Trong lọ vẫn còn thức ăn dùng được.');
      g.food=newJar(value,FOOD_JARS[value].units);return;
    default: throw new Error('Thao tác chăm hồ không hợp lệ.');
  }
}

export function consumeFood(tank,portion,time) {
  if(!Object.hasOwn(measures,portion))throw new Error('Khẩu phần không hợp lệ.');
  return consumeFoodSpoons(tank,measures[portion],time);
}

export function consumeFoodSpoons(tank,spoons,time) {
  const jar=gardenOf(tank).food;
  if(!Number.isSafeInteger(spoons)||spoons<1)throw new Error('Số muỗng phải là số nguyên dương.');
  if(jar.openAgeMs>=shelfLife)throw new Error('Thức ăn đã hỏng. Hãy thay lọ mới.');
  if(jar.remaining<spoons)throw new Error('Lọ thiếu thức ăn cho khẩu phần này. Mở thêm thức ăn hoặc chọn ít muỗng hơn.');
  jar.remaining-=spoons;jar.openedAt??=time;
  return 1-.35*jar.openAgeMs/shelfLife;
}
