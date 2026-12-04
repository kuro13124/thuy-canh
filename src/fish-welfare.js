import {appendAdultSex,removeAdultSex} from './breeding.js';
import {itemsById} from './catalog.js';
import {stockingPreview} from './ecology.js';
import {fishLengthAt,removeLifeFish,transferFromQuarantine} from './fish-life.js';
import {consumeFood} from './garden-life.js';
import {lampLitAt} from './lighting.js';
import {stockingIssue} from './tanks.js';
import {diets,foodSuitability,temperatureAppetite} from './aquarium-workshop.js';
import {nachatStockById} from './nachat-stock.js';

const HOUR=3_600_000,DAY=24*HOUR;
const hold=28*DAY;
const groups=['surface','middle','bottom'];
const bottomFish=new Set(['cory_panda','bronze_cory','bolivian_ram','bristlenose','kuhli','clown_loach']);
const surfaceFish=new Set(['zebra','betta','white_cloud','dwarf_gourami']);
export const welfareCosts=Object.freeze({fitQuarantine:75000});
export const welfareNames=Object.freeze({fitQuarantine:'Bể cách ly có lọc riêng'});
export const welfareActions=new Set(['fitQuarantine','isolateBag','observeQuarantine','feedQuarantine','waterQuarantine','releaseQuarantine','setFeedMode']);

export function startFishWelfare(tank) {
  if(tank.welfare||!tank.fishLife)return;
  tank.welfare={hasQuarantine:false,quarantine:null,sequence:0,feedMode:'split',lastMeal:null};
  // Freshly purchased fish still sealed when an older tank upgrades can enter isolation.
  for(const f of tank.fishLife.fish){
    if(f.bagUntil>tank.environment.cursor&&f.bagStart===f.since&&f.startScale===.65)f.shopBag=true;
  }
}

function feedingGroup(id) {
  return nachatStockById[id]?.layer??(bottomFish.has(id)?'bottom':surfaceFish.has(id)?'surface':'middle');
}

// One portion is shared. A school nearest the food eats first. Unclaimed
// flakes or wafers are less accessible when the other school is far away.
export function feedingAccess(tank,time) {
  if(!tank.welfare)return null;
  const counts={surface:0,middle:0,bottom:0},eaten={surface:0,middle:0,bottom:0};
  let nocturnal=0;
  const eligible={surface:0,middle:0,bottom:0};
  for(const f of tank.fishLife.fish) {
    if(f.bagUntil>time)continue;
    const group=feedingGroup(f.id);
    counts[group]++;
    eligible[group]+=foodSuitability(tank,f.id,time)*temperatureAppetite(tank,f.id);
    if(f.id==='kuhli')nocturnal++;
  }
  const total=counts.surface+counts.middle+counts.bottom,mode=diets[tank.workshop?.diet]?.mode??tank.welfare.feedMode;
  function distribute(portion,nearest,furthest) {
    for(const [group,access] of [[nearest,1],['middle',.94],[furthest,.30]]){
      const take=Math.min(Math.max(0,eligible[group]-eaten[group]),portion*access);
      eaten[group]+=take;portion-=take;
    }
  }
  const day=lampLitAt(tank,time);
  const exposed=nocturnal>0&&day&&!tank.upkeep.cave&&!tank.plants.length;
  if(mode!=='sinking')distribute(total*(mode==='split'?.5:1),'surface','bottom');
  if(mode!=='floating')distribute(total*(mode==='split'?.5:1),'bottom','surface');
  if(exposed)eaten.bottom*=1-.25*nocturnal/counts.bottom;
  const served=eaten.surface+eaten.middle+eaten.bottom;
  return {fraction:total?served/total:1,mode,exposed,groups:groups.filter(g=>counts[g]).map(layer=>({
    layer,count:counts[layer],reach:Math.round(100*eaten[layer]/counts[layer])
  }))};
}

function stationSlot(tank,token) {
  const slot=tank.welfare.quarantine;
  if(!slot||slot.token!==token)throw new Error('Cá trong bể cách ly đã thay đổi. Hãy chọn lại.');
  return slot;
}

function availableBag(f,time) {
  return f?.shopBag===true&&f.bagUntil>time;
}

export function quarantinePurchaseIssue(tank) {
  if(!tank?.welfare?.hasQuarantine)return 'Hãy lắp bể cách ly trước.';
  return tank.welfare.quarantine?'Bể cách ly đang theo dõi một con cá.':'';
}

function isolate(tank,index,time) {
  const w=tank.welfare;
  const issue=quarantinePurchaseIssue(tank);if(issue)throw new Error(issue);
  const f=tank.fishLife.fish[index];
  if(!Number.isInteger(index)||!availableBag(f,time))throw new Error('Cần cá mới mua còn ở trong túi.');
  const litter=tank.breeding?.brood,eggs=tank.fishLife.brood;
  if(litter?.stage==='pregnant'&&litter.mother===index||eggs&&(eggs.mother===index||eggs.father===index))
    throw new Error('Cá bố mẹ đang giữ lứa trong hồ.');
  const sex=removeAdultSex(tank,index);
  removeLifeFish(tank,index);tank.fish.splice(index,1);
  f.bagStart=null;f.bagUntil=null;f.stressUntil=null;delete f.shopBag;
  w.quarantine={token:++w.sequence,fish:f,sex,at:time,observations:0,lastCountedAt:null,lastObservedAt:null,lastNote:null,settled:false,
    lastFedAt:null,waterAt:time};
}

function dailyChecks(slot,time) {
  const waterDue=time-slot.waterAt>=7*DAY,hungry=slot.lastFedAt===null||time-slot.lastFedAt>=36*HOUR;
  const settled=!waterDue&&!hungry&&time-slot.at>=DAY;
  const newDay=slot.lastCountedAt===null||time-slot.lastCountedAt>=DAY;
  return {waterDue,hungry,canFeed:slot.lastFedAt===null||time-slot.lastFedAt>=12*HOUR,
    newDay,settled,canObserve:newDay||(!slot.settled&&settled)};
}

function releaseIssue(target,slot,time,checks) {
  if(!target?.fishLife||!target.welfare)return 'Hãy chọn hồ đã sở hữu để nhận cá.';
  if(time<slot.at+hold)return 'Cá còn trong thời gian cách ly 28 ngày.';
  if(slot.observations<2)return 'Cần ghi quan sát vào ít nhất hai ngày cách nhau 24 giờ.';
  if(time-slot.lastObservedAt>2*DAY)return 'Cần có lần quan sát mới trong vòng 48 giờ trước khi nhập hồ.';
  if(checks.waterDue)return 'Hãy thay nước bể cách ly trước khi nhập cá.';
  if(checks.hungry)return 'Hãy cho cá cách ly ăn và theo dõi phản ứng trước khi nhập hồ.';
  if(!slot.settled)return 'Hãy quan sát lại cá sau khi chăm bể cách ly.';
  const id=slot.fish.id,issue=stockingIssue(target,itemsById[id],true);
  if(issue)return issue;
  const pair=stockingPreview(target,id,time,slot.fish)[0];
  if(pair)return itemsById[pair.predatorId].name+' có thể ăn '+itemsById[pair.preyId].name.toLocaleLowerCase('vi')+'. Hãy tách cá có nguy cơ trước khi nhập đàn.';
  return '';
}

export function quarantineDestinationIssue(source,target,token,time) {
  const slot=source?.welfare?.quarantine;
  if(!slot||slot.token!==token)return 'Cá trong bể cách ly đã thay đổi. Hãy chọn lại.';
  return releaseIssue(target,slot,time,dailyChecks(slot,time));
}

export function releaseQuarantineTo(source,target,token,time) {
  const issue=quarantineDestinationIssue(source,target,token,time);if(issue)throw new Error(issue);
  const slot=source.welfare.quarantine;
  target.fish.push(slot.fish.id);
  appendAdultSex(target,slot.fish.id,slot.sex);
  transferFromQuarantine(target,slot.fish,time);
  source.welfare.quarantine=null;
}

export function welfareView(tank,time=tank?.environment?.cursor) {
  const w=tank?.welfare;
  if(!w)return null;
  const feed=feedingAccess(tank,time),slot=w.quarantine;
  const bags=tank.fishLife.fish.flatMap((f,index)=>availableBag(f,time)?[{id:f.id,index,bagStart:f.bagStart}]:[]);
  let quarantine=null;
  if(slot){
    const checks=dailyChecks(slot,time);
    quarantine={id:slot.fish.id,token:slot.token,days:Math.floor((time-slot.at)/DAY),readyAt:slot.at+hold,
      lengthCm:Math.round(10*fishLengthAt(slot.fish,time))/10,observations:slot.observations,
      lastNote:slot.lastNote,lastObservedAt:slot.lastObservedAt,lastFedAt:slot.lastFedAt,waterAt:slot.waterAt,
      ...checks,canChangeWater:time-slot.waterAt>=DAY,releaseIssue:releaseIssue(tank,slot,time,checks)};
  }
  return {feedMode:w.feedMode,groups:feed.groups,exposed:feed.exposed,lastMeal:w.lastMeal,
    hasQuarantine:w.hasQuarantine,quarantine,bagCandidates:bags};
}

export function applyWelfareCare(tank,action,value,time) {
  const w=tank?.welfare;
  if(!w)throw new Error('Hồ chưa sẵn sàng cho thao tác này.');
  if(action==='fitQuarantine'){
    if(value!==undefined||w.hasQuarantine)throw new Error('Hãy kiểm tra lại bể cách ly của hồ.');
    w.hasQuarantine=true;return;
  }
  if(action==='setFeedMode'){
    if(!['floating','sinking','split'].includes(value))throw new Error('Hãy chọn cách rải thức ăn.');
    w.feedMode=value;return;
  }
  if(action==='isolateBag')return isolate(tank,value,time);
  const slot=stationSlot(tank,value),checks=dailyChecks(slot,time);
  switch(action){
    case 'observeQuarantine':
      if(!checks.canObserve)throw new Error('Hãy quan sát lại sau 24 giờ.');
      if(checks.newDay){slot.observations++;slot.lastCountedAt=time;}
      slot.lastObservedAt=time;slot.settled=checks.settled;
      slot.lastNote=checks.waterDue?'Đã đến lịch thay nước bể cách ly.':checks.hungry?'Chưa ghi nhận bữa ăn gần đây.':time-slot.at<DAY?'Cá đang làm quen bể cách ly.':'Cá bơi ổn định và đã ăn trong bể cách ly.';
      return;
    case 'waterQuarantine':
      if(time-slot.waterAt<DAY)throw new Error('Bể cách ly vừa được thay nước trong 24 giờ qua.');
      slot.waterAt=time;return;
    case 'feedQuarantine':
      if(!checks.canFeed)throw new Error('Cá cách ly vừa ăn trong 12 giờ qua.');
      consumeFood(tank,'small',time);slot.lastFedAt=time;return;
    case 'releaseQuarantine':
      return releaseQuarantineTo(tank,tank,slot.token,time);
    default:throw new Error('Thao tác theo dõi cá không hợp lệ.');
  }
}
