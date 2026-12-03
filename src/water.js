import {itemsById} from './catalog.js';
import {foodDecayBand} from './food-decay.js';
import {fryCount} from './breeding.js';
import {illuminatedHours,lampFactor} from './lighting.js';
import {algaeUnderLamp} from './husbandry.js';
import {upkeepInterval,ageUpkeep,oxygenAfterLamp} from './water-upkeep.js';
import {mineralWaterView,replaceMinerals,bufferSupport,bufferInterval,useBuffer} from './mineral-water.js';

const HOUR=3_600_000;
const EPS=1e-8;
const bound=n=>Math.min(100,Math.max(0,n));
const percent=n=>Math.round(bound(n));
const roundToZero=n=>n<EPS?0:n;
// These are normalized game indices, not measured concentrations or L/h.
// The first stage of the biofilter becomes effective before the second.
const newCartridge=()=>({on:true,clog:0,bio:0});
const mediaCapacity=(tank,id)=>1+.25*(tank.filters[id]||0);
const pumpFlow=gear=>gear?.on?1-.0082*gear.clog:0;

export function startTankWater(tank) {
  if(!tank.environment || tank.environment.water)return;
  tank.environment.water={ammonia:0,nitrite:0,nitrate:0,oxygen:93,lastWaterChangeAt:null,gear:{}};
}

function cartridge(tank) {
  const water=tank?.environment?.water,id=tank?.filterId;
  if(!water || !id || !Object.hasOwn(tank.filters,id))return null;
  return water.gear[id]??=newCartridge();
}

export function setTankPump(tank,on) {
  const gear=cartridge(tank);
  if(!gear||typeof on!=='boolean')throw new Error('Hãy chọn bộ lọc đang lắp trong hồ.');
  gear.on=on;
}

export function rinseTankFilter(tank) {
  const gear=cartridge(tank);
  if(!gear)throw new Error('Hồ chưa lắp bộ lọc.');
  if(percent(gear.clog)===0)throw new Error('Bông lọc vẫn sạch.');
  // Only the mechanical prefilter is rinsed. Colonized media remains wet.
  gear.clog=0;
}

export function changeTankWater(tank,time) {
  const water=tank?.environment?.water;
  if(!water)throw new Error('Hãy chọn hồ cần thay nước.');
  replaceMinerals(tank,.25);
  for(const label of ['ammonia','nitrite','nitrate'])water[label]*=.75;
  water.oxygen=water.oxygen*.75+96*.25;
  water.lastWaterChangeAt=new Date(time).toISOString();
}

function canPrime(tank,water,gear) {
  const volume=(tank?.upkeep?.level??100)/100;
  return !!(water&&gear?.on&&!tank.fish.length&&!fryCount(tank)&&water.ammonia<=3*volume&&water.nitrite<=3*volume);
}

export function primeTankCycle(tank) {
  const water=tank?.environment?.water,gear=cartridge(tank);
  if(!canPrime(tank,water,gear))throw new Error('Chỉ bổ sung nguồn amoni khi hồ trống, lọc đang chạy và liều trước đã được xử lý.');
  water.ammonia+=18;
}

export function waterView(tank) {
  const water=tank?.environment?.water,gear=cartridge(tank);
  // Store solute amounts relative to a full tank. Evaporation exports no
  // solute; replacing a quarter of the remaining water exports a quarter.
  const volume=(tank?.upkeep?.level??100)/100;
  const ammonia=percent((water?.ammonia||0)/volume),nitrite=percent((water?.nitrite||0)/volume),nitrate=percent((water?.nitrate||0)/volume);
  const oxygen=percent(water?.oxygen??93);
  const minerals=mineralWaterView(tank);
  const ammoniaStress=minerals?Math.max(ammonia*.35,minerals.ammoniaRisk):ammonia*1.25;
  return {pumpOn:!!gear?.on,flowPercent:percent(100*pumpFlow(gear)),clogPercent:percent(gear?.clog||0),
    maturity:gear?percent(100*gear.bio/mediaCapacity(tank,tank.filterId)):0,
    ammonia,nitrite,nitrate,oxygen,stress:tank&&(tank.fish.length||fryCount(tank))?percent(Math.max(ammoniaStress,nitrite*1.5,(nitrate-40)*.65,(70-oxygen)*1.75)):0,
    lastWaterChangeAt:water?.lastWaterChangeAt||null,canPrime:canPrime(tank,water,gear),
    canRinse:!!gear&&percent(gear.clog)>0,canChangeWater:!!water};
}

function timeToEmpty(level,netRate) {
  return level>EPS&&netRate<0?level/-netRate:Infinity;
}

// Between a change of media/clog band and exhaustion of a nitrogen pool,
// all rates are constant. Integrating to the next such boundary keeps a
// multi-year absence bounded and identical to many small advances.
export function ageTankWater(tank,end,load,digesting) {
  const env=tank.environment,w=env.water,gear=cartridge(tank);
  const volume=itemsById[tank.id].capacity/6;
  const strength=(itemsById[tank.filterId]?.capacityBonus||0)/2;
  const maxBio=gear?mediaCapacity(tank,tank.filterId):0;
  const biomass=load/volume,plantCount=tank.plants.length;
  let remaining=(end-env.cursor)/HOUR;
  const totalHours=remaining;
  const care=env.husbandry;
  const litHours=illuminatedHours(tank);
  const eaten=digesting?(care?.mealStrength??1):0;
  while(remaining>EPS) {
    const fed=1+.65*eaten;
    const foodDecay=foodDecayBand(care?.leftovers??0,care?.lastSpoons!==undefined);
    const decay=foodDecay.rate;
    const clogBand=gear?Math.min(10,Math.floor((gear.clog+EPS)/10)):0;
    const flow=gear?.on?1-.082*clogBand:0;
    const step=tank.upkeep?.level!=null?upkeepInterval(tank,flow,load,decay):null;
    const capture=flow*strength/(1+strength);
    const food=load>0||w.ammonia>EPS||w.nitrite>EPS;
    const foodSolids=step ? .025*decay : 0;
    const clogRate=flow&&gear.clog<100-EPS?(.035*load*fed+foodSolids)/(.8+strength*.3):0;
    const agitation=flow*strength/(.55+volume*.45);
    const target=bound(89+Math.min(10,9*agitation)-Math.min(60,biomass*4.1*fed/(1+agitation)));
    const plants=Math.min(10,plantCount/volume);
    const exchange=step?target-1.65*step.thermal-18*step.film/(1+agitation)-1.6*decay+step.bubble*12/(1+agitation):target;
    const respiration=step?1.2*plants:0;
    const nightTarget=bound(exchange-respiration);
    const from=end-remaining*HOUR;
    const lamp=tank.lighting?lampFactor(tank,from):1;
    const dimEnd=(tank.lighting||tank.minerals)&&tank.upkeep?.dimUntil>from?(tank.upkeep.dimUntil-from)/HOUR:Infinity;
    const daylightTarget=tank.lighting&&step?bound(exchange-respiration+2.9*plants*step.light*lamp)
      :step?bound(exchange+1.7*plants*step.light):target;
    const oxygenSupport=step?Math.min(1,Math.max(.16,nightTarget/65)):1;
    const bioSupport=oxygenSupport*bufferSupport(tank);
    const bioRate=flow&&food&&gear.bio<maxBio-EPS?flow*bioSupport/(24*28):0;
    const bioBand=gear?Math.floor((gear.bio+EPS)*10)/10:0;
    const source=.24*biomass*fed+.52*decay;
    const ammoniaCapacity=flow*strength*bioSupport*(.014+bioBand*1.15)/volume;
    const nitriteCapacity=flow*strength*bioSupport*(.002+Math.max(0,bioBand-.22)*1.65)/volume;
    const oxidizedAmmonia=w.ammonia>EPS?ammoniaCapacity:Math.min(source,ammoniaCapacity);
    const oxidizedNitrite=w.nitrite>EPS?nitriteCapacity:Math.min(oxidizedAmmonia,nitriteCapacity);
    const aRate=source-oxidizedAmmonia,iRate=oxidizedAmmonia-oxidizedNitrite;
    const clogEdge=clogRate?(Math.min(100,(clogBand+1)*10)-gear.clog)/clogRate:Infinity;
    const bioEdge=bioRate?(Math.min(maxBio,bioBand+.1)-gear.bio)/bioRate:Infinity;
    const dt=Math.min(remaining,dimEnd,step?.hours??Infinity,clogEdge,bioEdge,bufferInterval(tank.minerals,oxidizedAmmonia),foodDecay.hours,
      timeToEmpty(w.ammonia,aRate),timeToEmpty(w.nitrite,iRate));
    if(decay)care.leftovers=roundToZero(Math.max(0,care.leftovers-dt*decay));
    w.ammonia=roundToZero(bound(w.ammonia+aRate*dt));
    w.nitrite=roundToZero(bound(w.nitrite+iRate*dt));
    w.nitrate=bound(w.nitrate+(oxidizedNitrite-.006*plantCount/volume)*dt);
    w.oxygen=step?oxygenAfterLamp(w.oxygen,end-remaining*HOUR,dt,daylightTarget,nightTarget,litHours)
      :target+(w.oxygen-target)*Math.exp(-dt/5);
    if(tank.minerals){
      const m=tank.minerals;
      useBuffer(m,oxidizedAmmonia*dt);
      // Increased surface exchange vents carbon dioxide from respiration.
      // Illuminated submerged plants take it up during the simulated day.
      const darkCO2=1.4+(3+biomass*.9*fed+plants*.55+decay*.7)/(1+agitation+step.bubble*.9);
      const litCO2=Math.max(.55,darkCO2-plants*.95*step.light*lampFactor(tank,from));
      m.co2=oxygenAfterLamp(m.co2,from,dt,litCO2,darkCO2,litHours);
    }
    if(gear){
      gear.clog=bound(gear.clog+clogRate*dt);
      if(bioRate)gear.bio=Math.min(maxBio,gear.bio+bioRate*dt);
      else if(!gear.on)gear.bio*=Math.exp(-dt/(24*5));
    }
    // Settled solids remain in the bed; the mechanical filter catches only
    // the suspended portion. Sand cleaning and replacement water are separate.
    const rate=.34*biomass*(1+eaten)*(1-.65*capture)+.30*decay;
    const prior=env.waste,growing=rate?Math.min(dt,(100-prior)/rate):dt;
    const wasteHours=prior*dt+rate*growing*(dt-growing/2);
    env.waste=bound(prior+rate*dt);
    const growth=care?algaeUnderLamp(end-remaining*HOUR,dt,growing,prior,rate,litHours):.19*dt+.009*wasteHours;
    env.algae=bound(env.algae+growth*lamp*(step?.light??1)/(1+Math.min(8,plantCount)*.08));
    if(step)ageUpkeep(tank.upkeep,dt,step);
    remaining-=dt;
  }
  for(const [id,spare] of Object.entries(w.gear)){
    if(id!==tank.filterId)spare.bio*=Math.exp(-totalHours/(24*5));
  }
  env.cursor=end;
}
