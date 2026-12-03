import {itemsById} from './catalog.js';
import {fryCount} from './breeding.js';
import {lightStartHour,lightExposure,lampLitAt} from './lighting.js';
import {feedingAccess} from './fish-welfare.js';
import {mealNutrition} from './aquarium-workshop.js';

const HOUR=3_600_000;
const DAY=24;
const lightStart=lightStartHour;
const courses={small:26,normal:55,large:100};
const allowedSchedules=[8,10,14];

export function startHusbandry(tank) {
  const env=tank.environment;
  if(!env || env.husbandry)return;
  const fedAt=Date.parse(tank.lastFedAt);
  const wasFed=Number.isFinite(fedAt);
  env.husbandry={lightHours:8,leftovers:0,lastPortion:null,mealStrength:1,
    fullness:wasFed?100:45,fullnessAt:wasFed?fedAt:env.cursor};
}

function careOf(tank) {
  const care=tank?.environment?.husbandry;
  if(!care)throw new Error('Hồ chưa sẵn sàng để chăm sóc.');
  return care;
}

export function setLightHours(tank,hours) {
  const care=careOf(tank);
  if(!allowedSchedules.includes(hours))throw new Error('Chọn lịch đèn 8, 10 hoặc 14 giờ mỗi ngày.');
  care.lightHours=hours;
}

const fullnessAt=(care,time)=>Math.max(0,care.fullness-Math.max(0,time-care.fullnessAt)/HOUR*100/24);
const population=tank=>tank.fish.length+.2*fryCount(tank);

function appetite(tank,time) {
  if(!tank.fishLife)return 1;
  const waiting=tank.fishLife.fish.filter(f=>f.bagUntil>time).length;
  const egg=tank.fishLife.brood;
  const dependent=egg&&(egg.stage==='larvae'||egg.stage==='fry'&&egg.speciesId==='discus')?egg.count:0;
  const free=population(tank)-waiting-.2*dependent;
  const water=tank.environment.water;
  const stressed=water&&(water.oxygen<40||water.ammonia>=40||water.nitrite>=40);
  return Math.max(0,free)/Math.max(.2,population(tank))*(stressed?.55:1);
}

export function servePortion(tank,portion,time,nutrition=1) {
  if(typeof portion!=='string'||!Object.hasOwn(courses,portion))throw new Error('Khẩu phần không hợp lệ.');
  if(population(tank)===0)throw new Error('Hồ đang trống.');
  serveMeal(tank,courses[portion],portion,time,nutrition);
}

export function serveSpoons(tank,spoons,time,nutrition) {
  const count=population(tank);
  // The spoon has a fixed volume. The same amount has to be shared by all the fish present.
  const offered=spoons*courses.small/Math.max(.2,count);
  serveMeal(tank,offered,spoons===1?'small':spoons===2?'normal':'large',time,nutrition,spoons);
}

function serveMeal(tank,offered,portion,time,nutrition,spoons) {
  const care=careOf(tank);
  if(!Number.isFinite(time))throw new Error('Thời điểm cho ăn không hợp lệ.');
  const fullness=fullnessAt(care,time);
  const feeding=feedingAccess(tank,time);
  const available=Math.min(offered,spoons===undefined?70:100,100-fullness)*appetite(tank,time);
  const eaten=available*(feeding?.fraction??1);
  if(feeding)tank.welfare.lastMeal={at:time,mode:feeding.mode,groups:feeding.groups.map(g=>({
    layer:g.layer,count:g.count,share:Math.round(g.reach*available/offered)
  }))};
  const volume=itemsById[tank.id].capacity/6;
  // Larger schools share larger portions. What the fish leave behind sinks
  // to the substrate and can still be removed before it decomposes.
  if(spoons===undefined){
    care.leftovers=Math.min(100,care.leftovers+(offered-eaten)*.55*population(tank)/volume);
    care.mealStrength=eaten/courses.normal;
  }else{
    const eatenSpoons=eaten*population(tank)/courses.small;
    care.lastSpoons=spoons;care.eatenSpoons=eatenSpoons;
    care.leftovers+=(spoons-eatenSpoons)*courses.small*.55/volume;
    const previous=care.lastEatenAt,age=(time-previous)/(4*HOUR);
    if(eaten>0){
      const digesting=previous==null?0:Math.max(0,1-age)*care.mealStrength;
      care.mealStrength=Math.min(100/courses.normal,digesting+eaten/courses.normal);
      care.lastEatenAt=time;
    }else if(previous===undefined){care.lastEatenAt=null;care.mealStrength=0;}
  }
  care.fullness=Math.min(100,fullness+eaten*nutrition*mealNutrition(tank));
  care.fullnessAt=time;
  care.lastPortion=portion;
}

export function skimLeftovers(tank) {
  const care=careOf(tank);
  if(care.leftovers<=.01)throw new Error('Đáy hồ đã hết thức ăn thừa.');
  care.leftovers=0;
}

export function husbandryView(tank,time=tank?.environment?.cursor) {
  const care=tank?.environment?.husbandry;
  if(!care)return null;
  const localHour=((Math.floor(time/HOUR)+7)%DAY+DAY)%DAY;
  const lightEnd=lightStart+care.lightHours;
  return {lightHours:care.lightHours,lightStart,lightEnd,localHour,
    lightOn:lampLitAt(tank,time),
    leftovers:Math.round(care.leftovers*10)/10,canSkim:care.leftovers>.01,
    ...(care.lastSpoons===undefined?{}:{lastSpoons:care.lastSpoons,eatenSpoons:care.eatenSpoons,uneatenSpoons:care.lastSpoons-care.eatenSpoons}),
    satiety:population(tank)?Math.round(fullnessAt(care,time)):0,lastPortion:care.lastPortion,
    limitedAppetite:!!tank.fishLife&&population(tank)>0&&appetite(tank,time)<.99};
}

export function algaeUnderLamp(from,hours,growing,waste,rate,lightHours) {
  const lit=lightExposure(from,hours,lightHours);
  const rising=growing>=hours?lit:lightExposure(from,growing,lightHours);
  const litWaste=waste*rising.hours+rate*rising.moment+100*(lit.hours-rising.hours);
  return .46*lit.hours+.024*litWaste;
}
