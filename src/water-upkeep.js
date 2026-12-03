import {itemsById} from './catalog.js';
import {coverTransmissionPercent as transmission,illuminatedHours,lampFactor,lightExposure,lightStartHour} from './lighting.js';
import {setWaterSource,topOffMinerals,mixPouredMinerals} from './mineral-water.js';
import {thermalGoal} from './aquarium-workshop.js';
import {roomFootprints} from './studio-room-layout.js';
import {activeRoomWeather,humidityEvaporation} from './room-climate.js';

const HOUR=3_600_000;
const ROOM_TEMP=22;
const EPS=1e-8;
const clamp=(n,lo=0,hi=100)=>Math.max(lo,Math.min(hi,n));
const pct=n=>Math.round(clamp(n));
const stoneOutput=wear=>100-.96*wear;
export const upkeepCosts=Object.freeze({fitSkimmer:35000,fitAirPump:45000,replaceStone:5000,fitHeater:60000});

function workingLitres(id){
  const {width,depth,height,offsetZ}=roomFootprints[id];
  const bow=id==='tank_bow'?offsetZ*2/3:0;
  // The game uses capacity at the filled mark inside the panes, below the rim.
  return Math.round((width-.012)*(depth-.012+bow)*(height-.02-height*.045)*1000);
}

function pourWater(tank,value,time){
  const u=tank.upkeep,water=tank.environment.water;
  const {litres,source}=value??{};
  if(!value||typeof value!=='object'||Object.keys(value).some(k=>k!=='litres'&&k!=='source')||
    !Number.isFinite(litres)||litres<=0||!['ro','source'].includes(source))
    throw new Error('Nhập số lít lớn hơn 0 và chọn loại nước.');
  if(source==='source'&&!tank.minerals)throw new Error('Hồ chưa có nguồn nước đã xử lý.');
  const capacity=workingLitres(tank.id),previous=u.level/100;
  const fill=Math.min(1-previous,litres/capacity);
  const spilled=Math.max(0,litres-(1-previous)*capacity);
  // Once full, each small added volume displaces an equal amount of the
  // current mixture. Exponential dilution also handles pours larger than the tank.
  const retained=Math.exp(-spilled/capacity);
  const fresh=fill+previous*-Math.expm1(-spilled/capacity);
  const next=previous+fill;
  for(const key of ['ammonia','nitrite','nitrate'])water[key]*=retained;
  water.oxygen=(water.oxygen*previous*retained+96*fresh)/next;
  mixPouredMinerals(tank,source==='source',retained,fresh);
  u.level=next*100;
  u.lastPour={litres,spilled,at:time};
}

export function startWaterUpkeep(tank) {
  if(!tank?.environment?.water||tank.upkeep?.level!=null)return;
  tank.upkeep={...tank.upkeep,level:100,film:0,coverScale:0,temperature:ROOM_TEMP,
    hasHeater:false,heaterTarget:null,hasSkimmer:false,skimmerOn:false,
    hasAirPump:false,airPumpOn:false,stoneWear:0};
}

export function waterUpkeepView(tank) {
  const u=tank?.upkeep;
  if(u?.level==null)return null;
  const capacity=workingLitres(tank.id);
  return {levelPercent:Math.round(u.level*10)/10,capacityLitres:capacity,currentLitres:capacity*u.level/100,lastPour:u.lastPour??null,
    filmPercent:pct(u.film),coverScalePercent:pct(u.coverScale),
    lightTransmission:pct(transmission(u.coverScale)),temperature:Math.round(u.temperature*10)/10,
    heaterTarget:u.heaterTarget,hasHeater:u.hasHeater,hasSkimmer:u.hasSkimmer,skimmerOn:u.skimmerOn,
    hasAirPump:u.hasAirPump,airPumpOn:u.airPumpOn,stoneClogPercent:pct(u.stoneWear),
    bubblePercent:u.airPumpOn?pct(stoneOutput(u.stoneWear)):0};
}

export function siphonLitres(upkeep,percent){
  return Math.max(0,Math.min(upkeep.currentLitres*percent/100,upkeep.currentLitres-upkeep.capacityLitres*.65));
}

export function siphonTank(tank,percent){
  if(![10,15,25].includes(percent))throw new Error('Chọn mức hút từ bảng thao tác.');
  const env=tank.environment,view=waterUpkeepView(tank);
  if(env.waste<.5&&(env.husbandry?.leftovers??0)<=.01)throw new Error('Đáy hồ đang sạch.');
  const litres=siphonLitres(view,percent);
  if(litres<.01)throw new Error('Hãy châm nước trước khi hút thêm.');
  const fraction=litres/view.currentLitres,retained=1-fraction;
  const sediment=1-Math.min(.95,fraction*4);
  tank.upkeep.level=clamp(tank.upkeep.level*retained,65);
  env.waste*=sediment;
  if(env.husbandry)env.husbandry.leftovers*=sediment;
  for(const key of ['ammonia','nitrite','nitrate'])env.water[key]*=retained;
  if(tank.minerals){
    tank.minerals.ghMass*=retained;tank.minerals.khMass*=retained;
  }
}

export function applyWaterUpkeep(tank,action,value,time=tank?.environment?.cursor) {
  const u=tank?.upkeep;
  if(u?.level==null)throw new Error('Hãy chọn hồ đang hoạt động.');
  switch(action){
    case 'addWaterLitres':
      pourWater(tank,value,time);
      break;
    case 'setWaterSource':
      setWaterSource(tank,value);
      break;
    case 'topOff':
    case 'topOffSource':
      if(action==='topOffSource'&&(!tank.minerals||value!==undefined))throw new Error('Hãy chọn hồ có nguồn nước đã xử lý.');
      if(u.level>=99.95)throw new Error('Nước đang ở vạch đầy.');
      topOffMinerals(tank,action==='topOffSource');
      u.level=100;
      break;
    case 'skimFilm':
      if(pct(u.film)===0)throw new Error('Mặt nước đang sạch.');
      u.film=0;
      break;
    case 'wipeCover':
      if(pct(u.coverScale)===0)throw new Error('Kính che đèn đang sạch.');
      u.coverScale=0;
      break;
    case 'fitSkimmer':
      if(u.hasSkimmer)throw new Error('Hồ đã có đầu hút mặt.');
      u.hasSkimmer=true;u.skimmerOn=true;
      break;
    case 'switchSkimmer':
      if(!u.hasSkimmer||typeof value!=='boolean')throw new Error('Hãy chọn đầu hút mặt đã lắp.');
      u.skimmerOn=value;
      break;
    case 'fitAirPump':
      if(u.hasAirPump)throw new Error('Hồ đã có máy sủi.');
      u.hasAirPump=true;u.airPumpOn=true;
      break;
    case 'switchAirPump':
      if(!u.hasAirPump||typeof value!=='boolean')throw new Error('Hãy chọn máy sủi đã lắp.');
      u.airPumpOn=value;
      break;
    case 'replaceStone':
      if(!u.hasAirPump||pct(u.stoneWear)===0)throw new Error('Đá sủi chưa cần thay.');
      u.stoneWear=0;
      break;
    case 'fitHeater':
      if(u.hasHeater)throw new Error('Hồ đã có máy sưởi.');
      u.hasHeater=true;u.heaterTarget=26;
      break;
    case 'setHeater':
      if(!u.hasHeater||!(value===null||(Number.isInteger(value)&&value>=22&&value<=30)))
        throw new Error('Chọn máy sưởi đã lắp và mức 22–30 °C, hoặc tắt sưởi.');
      u.heaterTarget=value;
      break;
    default:throw new Error('Thao tác chăm nước không hợp lệ.');
  }
}

function coverRate(tank) {
  const splashing=tank.filterId&&tank.environment.water.gear[tank.filterId]?.on!==false;
  const rate=splashing?(['hangon','overhead'].includes(tank.filterId)?.095:.048):.012;
  // Splash deposits depend on the calcium/magnesium inventory. This proxy
  // stays fixed between water changes and top-ups, including offline replay.
  return tank.minerals?rate*(.4+.6*Math.min(3,tank.minerals.ghMass/8)):rate;
}

// Between player actions the filter design and its power switch stay fixed.
// Garden growth can query light at an intermediate time before water is aged.
export function lightTransmissionAt(tank,time) {
  if(tank?.upkeep?.level==null)return 100;
  const hours=Math.max(0,(time-tank.environment.cursor)/HOUR);
  return transmission(clamp(tank.upkeep.coverScale+hours*coverRate(tank)));
}

// The lid slowly loses light as minerals accumulate. Integrate the timer
// against that linear change, splitting only at the dimmer or dirt limit.
export function plantLightDose(tank,from,to) {
  const hours=illuminatedHours(tank);
  if(to<=from||!hours)return 0;
  const u=tank.upkeep, endDim=u?.dimUntil??-Infinity;
  const cap=u?tank.environment.cursor+(100-u.coverScale)/coverRate(tank)*HOUR:Infinity;
  const edges=[from,...[endDim,cap].filter(t=>t>from&&t<to).sort((a,b)=>a-b),to];
  let total=0;
  for(let i=1;i<edges.length;i++){
    const start=edges[i-1],end=edges[i],span=(end-start)/HOUR;
    if(!span)continue;
    const lit=lightExposure(start,span,hours);
    const first=lightTransmissionAt(tank,start)/100,last=lightTransmissionAt(tank,end)/100;
    total+=lampFactor(tank,start)*(first*lit.hours+(last-first)*lit.moment/span);
  }
  return Math.max(0,total);
}

// Biological rates change at a finite set of maintenance bands. Advancing to
// each crossing keeps years offline cheap and gives the same result on replay.
function band(value,speed,step,min,max) {
  const i=clamp(Math.floor((value+(speed<0?-EPS:EPS))/step),Math.floor(min/step),Math.floor(max/step));
  const edge=speed>0?Math.min(max,(i+1)*step):Math.max(min,i*step);
  const until=(edge-value)/speed;
  return {value:clamp(i*step,min,max),hours:until>EPS?until:Infinity};
}

export function upkeepInterval(tank,flow,load,decay,from=tank.environment.cursor) {
  const u=tank.upkeep,weather=activeRoomWeather(tank.roomWeather,from+.001);
  const goal=tank.workshop||weather?thermalGoal(tank,weather?.target):u.heaterTarget??ROOM_TEMP;
  const heat=Math.abs(goal-u.temperature)>EPS?Math.sign(goal-u.temperature)*(weather ? .42 : .8):0;
  const [usualLow,usualHigh]=tank.workshop?[16,32]:[ROOM_TEMP,30];
  const temp=band(u.temperature,heat,1,weather||u.temperature<usualLow?12:usualLow,
    weather||u.temperature>usualHigh?35:usualHigh);
  const evaporation=(.059+.002*(temp.value-ROOM_TEMP)+.012*flow)*humidityEvaporation(weather?.humidity)/
    Math.sqrt(itemsById[tank.id].capacity/6);
  const filmRate=.038+.046*Math.min(2,load)+.095*decay-.020*flow-(u.skimmerOn?1.2:0);
  const film=band(u.film,filmRate,10,0,100);
  const scaleRate=coverRate(tank),cover=band(u.coverScale,scaleRate,10,0,100);
  const wearRate=u.airPumpOn ? .055 : 0;
  const stone=band(u.stoneWear,wearRate,10,0,100);
  const bubble=u.airPumpOn?stoneOutput(stone.value)/100:0;
  const untilTarget=heat?(goal-u.temperature)/heat:Infinity;
  const forecastHours=weather?(weather.until-from)/HOUR:Infinity;
  return {hours:Math.min(temp.hours,untilTarget,forecastHours,film.hours,cover.hours,stone.hours),
    temperature:temp.value,thermal:temp.value-ROOM_TEMP,film:film.value/100,bubble,light:transmission(cover.value)/100,
    heat,goal,evaporation,filmRate,scaleRate,wearRate};
}

export function ageUpkeep(u,dt,step) {
  // The lowest visible level represents the simulated reserve in the tank.
  u.level=clamp(u.level-dt*step.evaporation,65,100);
  u.film=clamp(u.film+dt*step.filmRate);
  u.coverScale=clamp(u.coverScale+dt*step.scaleRate);
  u.stoneWear=clamp(u.stoneWear+dt*step.wearRate);
  const temperature=u.temperature+step.heat*dt;
  u.temperature=step.heat>0?Math.min(step.goal,temperature):Math.max(step.goal,temperature);
}

// Solve gas exchange (a five-hour response) across a repeating day/night
// schedule, including fractional first/last days. Whole days form an affine
// recurrence so the cost is independent of how long the phone was closed.
export function oxygenAfterLamp(initial,from,hours,dayTarget,nightTarget,lightHours) {
  const relax=(value,target,t)=>target+(value-target)*Math.exp(-t/5);
  if(dayTarget===nightTarget)return relax(initial,dayTarget,hours);
  const partial=(value,offset,duration)=>{
    const lit=Math.min(duration,Math.max(0,lightHours-offset));
    return relax(relax(value,dayTarget,lit),nightTarget,duration-lit);
  };
  const offset=((from/HOUR+7-lightStartHour)%24+24)%24;
  const lead=Math.min(hours,24-offset);
  let value=partial(initial,offset,lead);
  const remaining=hours-lead,days=Math.floor(remaining/24);
  if(days>0){
    const cycle=Math.exp(-24/5);
    const equilibrium=partial(0,0,24)/(1-cycle);
    value=equilibrium+(value-equilibrium)*Math.exp(-days*24/5);
  }
  return partial(value,0,remaining-days*24);
}
