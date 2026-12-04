import {lightingView} from './lighting.js';
import {itemsById} from './catalog.js';
import {ageTankWater,startTankWater,waterView} from './water.js';
import {startHusbandry,husbandryView} from './husbandry.js';
import {startBreeding,advanceBreeding,nextBreedingEvent,removeAdultSex,breedingView,fryCount} from './breeding.js';
import {advancedView,startAdvancedCare,startFullHabitat} from './advanced-care.js';
import {advanceFishLife,eligiblePreyIndex,speciesProfile,lifeMilestone,removeLifeFish,fishLengthAt,fullSizeAt} from './fish-life.js';
import {advanceGarden} from './garden-life.js';
export {startTankWater,setTankPump,rinseTankFilter,changeTankWater,primeTankCycle} from './water.js';

const HOUR = 3_600_000;
export const huntGraceMs = 24 * HOUR;
const digestMs = 4 * HOUR;

// Relative sizes of the adult specimens in this game. These values and safe
// stocking thresholds are simulation parameters rather than husbandry limits.
const adultLength=id=>speciesProfile(id).adultCm;

// Species documented to consume fish. The perch and snakehead take a wider
// range of prey in this simplified adult community than the opportunistic Oscar.
const gapeFraction = {snakehead:.25,datnoid:.25,oscar:.21,donko:.24,oyanirami:.23};
const excludedPrey = new Set(['cory_panda','bristlenose','clown_loach','kuhli','bronze_cory','sterbai','otocinclus']);

export function stockingRisks(fish, addition) {
  const species = new Set(fish);
  if (addition) species.add(addition);
  const pairs = [];
  for (const predatorId of species) {
    if (!Object.hasOwn(gapeFraction,predatorId)) continue;
    for (const preyId of species) {
      if (addition && addition !== predatorId && addition !== preyId) continue;
      if (preyId === predatorId || excludedPrey.has(preyId)) continue;
      if (adultLength(preyId) <= adultLength(predatorId)*gapeFraction[predatorId]) pairs.push({predatorId,preyId});
    }
  }
  return pairs.sort((a,b)=>adultLength(a.preyId)-adultLength(b.preyId) || adultLength(b.predatorId)-adultLength(a.predatorId));
}

// Between acquisition and full size each body grows linearly. At most two
// endpoints suffice to locate the first time this particular prey fits.
function firstFit(predator,prey,now) {
  const gap=t=>fishLengthAt(predator,t)*gapeFraction[predator.id]-fishLengthAt(prey,t);
  let start=now,previous=gap(now);
  if(previous>=0)return now;
  const ends=[fullSizeAt(predator),fullSizeAt(prey)].sort((a,b)=>a-b);
  for(const end of ends){
    if(end<=start)continue;
    const next=gap(end);
    if(next>=0)return Math.ceil(start+(end-start)*(-previous)/(next-previous));
    start=end;previous=next;
  }
  return Infinity;
}
function growthRisks(fish,now,addition) {
  const pairs=new Map();
  for(const predator of fish){
    if(!Object.hasOwn(gapeFraction,predator.id))continue;
    for(const prey of fish){
      if(prey.id===predator.id||excludedPrey.has(prey.id))continue;
      if(addition&&predator.id!==addition&&prey.id!==addition)continue;
      const time=firstFit(predator,prey,now);
      if(!Number.isFinite(time))continue;
      const key=predator.id+'/'+prey.id;
      if(!pairs.has(key)||pairs.get(key).time>time)pairs.set(key,{predatorId:predator.id,preyId:prey.id,time});
    }
  }
  return [...pairs.values()].sort((a,b)=>adultLength(a.preyId)-adultLength(b.preyId)||adultLength(b.predatorId)-adultLength(a.predatorId));
}
export function stockingPreview(tank,addition,time=tank?.environment?.cursor??0,entrant=null) {
  if(!tank?.fishLife)return stockingRisks(tank?.fish||[],addition);
  const fish=tank.fishLife.fish;
  const candidates=addition?[...fish,entrant??{id:addition,startScale:.65,since:time}]:fish;
  return growthRisks(candidates,time,addition).map(({predatorId,preyId})=>({predatorId,preyId}));
}

export function startTankEcology(tank,time,withWater=true,version=2,sexes) {
  if (tank.environment) return;
  tank.environment = {cursor:time,waste:0,algae:0,due:null,history:[]};
  if(withWater)startTankWater(tank);
  if(version>=3){startHusbandry(tank);startBreeding(tank,sexes);}
  if(version>=4)startAdvancedCare(tank,time);
  if(version>=5)startFullHabitat(tank,time);
  armTankHunt(tank,time);
}

// One window can cost at most one fish. Keeping the incompatible fish
// together retains the deadline, even if the predator eats another meal.
export function armTankHunt(tank,time) {
  const env = tank.environment;
  if (!env) return;
  if(tank.fishLife){
    const now=Math.max(env.cursor,time);
    const first=Math.min(...growthRisks(tank.fishLife.fish,now).map(pair=>pair.time));
    if(!Number.isFinite(first)){env.due=null;return;}
    const due=first+huntGraceMs;
    if(env.due===null||env.due>due||env.due<first)env.due=due;
    return;
  }
  if (!stockingRisks(tank.fish).length) {
    env.due=null;
  } else if (env.due===null || !env.water) {
    // Earlier ledgers reset the window on each feed or stocking change.
    env.due=Math.max(time,env.cursor)+huntGraceMs;
  }
}

function ageWater(tank,time) {
  const env = tank.environment;
  if (time <= env.cursor) return;
  const filter = itemsById[tank.filterId];
  const installedMatrix = tank.filters[tank.filterId] || 0;
  const load = tank.fish.reduce((sum,id)=>sum+Math.max(.6,adultLength(id)/9),0) + (tank.breeding ? fryCount(tank)*.2 : 0);
  const volume = itemsById[tank.id].capacity/6;
  const wasteRate = .34*load/(volume*(1+(filter?.capacityBonus||0)*.14));
  const competition = 1+Math.min(8,tank.plants.length)*.08;
  const lastMeal = env.husbandry?.lastEatenAt===undefined?Date.parse(tank.lastFedAt):(env.husbandry.lastEatenAt??NaN);
  const digestUntil = lastMeal+digestMs;
  if(env.water){
    if(digestUntil>env.cursor&&lastMeal<=env.cursor)ageTankWater(tank,Math.min(time,digestUntil),load,true);
    if(time>env.cursor)ageTankWater(tank,time,load,false);
    return;
  }

  // Integrating below the cap keeps the result independent of how often the
  // player opens the game. A long absence takes at most two intervals per meal.
  function ageUntil(end,rate) {
    const hours = (end-env.cursor)/HOUR;
    const before = env.waste;
    const growing = rate ? Math.min(hours,(100-before)/rate) : hours;
    const wasteHours = before*hours + rate*growing*(hours-growing/2);
    env.waste = Math.min(100,before+hours*rate);
    const nutrients = .009*wasteHours/(1+installedMatrix*.07);
    env.algae = Math.min(100,env.algae+(.19*hours+nutrients)/competition);
    env.cursor = end;
  }

  if (digestUntil > env.cursor && lastMeal <= env.cursor) ageUntil(Math.min(time,digestUntil),wasteRate*2);
  if (time > env.cursor) ageUntil(time,wasteRate);
}

export function advanceTankEcology(tank,time) {
  const env = tank?.environment;
  if (!env || time <= env.cursor) return;
  // A birth, fry loss or hunt changes the subsequent load on the filter.
  // Integrate only to those finite milestones, even after years offline.
  while (env.cursor<time) {
    const nextBrood=tank.breeding ? nextBreedingEvent(tank) : null;
    const when=Math.min(time,nextBrood??Infinity,env.due??Infinity,lifeMilestone(tank,env.cursor)??Infinity);
    if(tank.garden)advanceGarden(tank,when);
    ageWater(tank,when);
    if(tank.breeding)advanceBreeding(tank,when);
    if(tank.fishLife)advanceFishLife(tank,when);
    if(env.due===when) {
      const pair=stockingPreview(tank,null,when).find(p=>eligiblePreyIndex(tank,p.predatorId,p.preyId,when,gapeFraction[p.predatorId])>=0);
      if(pair) {
        const index=eligiblePreyIndex(tank,pair.predatorId,pair.preyId,when,gapeFraction[pair.predatorId]);
        let individuals={};
        if(tank.fishLife){
          const records=tank.fishLife.fish,minimum=fishLengthAt(records[index],when)/gapeFraction[pair.predatorId];
          const predatorIndex=records.findIndex(f=>f.id===pair.predatorId&&(f.bagUntil==null||when>=f.bagUntil)&&fishLengthAt(f,when)>=minimum);
          individuals={preyIndex:index,predatorIndex};
        }
        if(tank.fishLife)removeLifeFish(tank,index);
        if(tank.breeding)removeAdultSex(tank,index);
        tank.fish.splice(index,1);
        env.history.unshift({id:tank.id+'-'+when,at:new Date(when).toISOString(),...pair,...individuals});
      }
      env.due=null;
      if(!pair&&tank.fishLife)armTankHunt(tank,when);
    }
  }
}

export function cleanTankEcology(tank,kind) {
  if (!['waste','algae'].includes(kind)) throw new Error('Cách vệ sinh hồ không hợp lệ.');
  if (!tank?.environment || Math.round(tank.environment[kind])===0) {
    throw new Error(kind==='waste'?'Đáy hồ đang sạch.':'Kính hồ đang sạch.');
  }
  tank.environment[kind]=0;
}

export function ecologyView(tank) {
  const env=tank?.environment;
  const history=env?.history||[];
  return {
    waste:Math.round(env?.waste||0),algae:Math.round(env?.algae||0),water:waterView(tank),
    husbandry:env?.husbandry?husbandryView(tank,env.cursor):null,
    breeding:tank?.breeding?breedingView(tank,env.cursor):null,
    risks:stockingPreview(tank),nextHuntAt:env?.due!=null?new Date(env.due).toISOString():null,
    lastPredation:history[0]||null,history,lighting:lightingView(tank,env?.cursor),...advancedView(tank,env?.cursor),
  };
}
