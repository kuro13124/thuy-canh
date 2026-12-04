import {tankCapacity} from './tanks.js';
import {appendAdultSex} from './breeding.js';
import {lightingView} from './lighting.js';
import {nachatStock} from './nachat-stock.js';
import {tankVariantsById} from './tank-variants.js';

const HOUR=3_600_000, DAY=24*HOUR, ACCLIMATION=HOUR/2;
const tankLengths={tank:45,tank_long:80,tank_bow:160};
// Body lengths, growth times and swimming-space multipliers are game parameters.
const settings={
  goldfish:[17,18,24],swordtail:[10,22,28],datnoid:[32,24,28],guppy:[4,22,28],
  platy:[6,20,26],molly:[8,23,28],betta:[6,24,28],angelfish:[15,24,29],
  discus:[18,27,30],neon:[3.5,21,26],cardinal:[4.5,24,29],ember:[2,23,28],
  rummy:[5,24,28],harlequin:[4.5,23,27],zebra:[4.5,18,25],snakehead:[40,22,28],
  tiger_barb:[7,21,27],cherry_barb:[5,22,27],roseline:[13,20,26],rainbowfish:[11,24,28],
  pearl_gourami:[11,24,28],honey_gourami:[5.5,23,28],ram:[7,25,29],kribensis:[10,24,27],
  oscar:[28,23,28],kuhli:[10,24,28],clown_loach:[22,25,29],cory_panda:[5,20,26],
  bristlenose:[12,22,28],glass_catfish:[8,24,28],
  white_cloud:[4,16,22],black_skirt:[6,22,27],chili_rasbora:[2,23,28],bronze_cory:[7,22,27],
  dwarf_gourami:[8,24,28],bolivian_ram:[8,23,28],black_neon:[4,23,27],odessa_barb:[6,20,26],
};
const profiles=new Map(Object.entries(settings).map(([id,[adultCm,minTemp,maxTemp]])=>
  [id,Object.freeze({adultCm,minTemp,maxTemp,needsLengthCm:adultCm*4})]));
for(const {id,adultCm,minTemp,maxTemp} of nachatStock)
  profiles.set(id,Object.freeze({adultCm,minTemp,maxTemp,needsLengthCm:adultCm*4}));
export const speciesProfile=id=>profiles.get(id);
export const swimLength=tankId=>tankLengths[tankId]??tankVariantsById[tankId]?.width;
export const isEggLayer=id=>id==='discus'||id==='kribensis';
const longFins=new Set(['betta','angelfish','guppy']);
const eggSpecies=['kribensis','discus'];
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const round1=n=>Math.round(n*10)/10;
const currentTemperature=tank=>tank.upkeep?.temperature??22;

export function temperatureIssue(id,temperature) {
  const p=speciesProfile(id);
  const reading=round1(temperature);
  return p&&(reading<p.minTemp||reading>p.maxTemp)
    ? `Nước ${reading} °C. Loài này hợp khoảng ${p.minTemp}–${p.maxTemp} °C trong game.`:'';
}

function specimen(tank,id,time,scale,inBag,sourceTemperature) {
  let sex=null;
  if(isEggLayer(id)){
    const members=tank.fishLife.fish.filter(f=>f.id===id);
    const females=members.filter(f=>f.sex==='female').length;
    sex=females*2<=members.length?'female':'male';
  }
  return {id,sex,startScale:scale,since:time,bagStart:inBag?time:null,
    bagUntil:inBag?time+ACCLIMATION:null,sourceTemperature,stressUntil:null};
}
export function startFishLife(tank,time) {
  if(tank.fishLife)return;
  tank.fishLife={fish:[],brood:null,lastBrood:null};
  for(const id of tank.fish)tank.fishLife.fish.push(specimen(tank,id,time,1,false,null));
}
// Called once the tank has accepted the fish. New shop stock is smaller than
// its final adult size; offspring start at their grow-out size after release.
export function addLifeFish(tank,id,time,inBag=false,sourceTemperature=null,juvenile=false) {
  if(!tank.fishLife)return;
  const source=sourceTemperature??(speciesProfile(id).minTemp+speciesProfile(id).maxTemp)/2;
  const f=specimen(tank,id,time,juvenile?.42:.65,inBag,source);
  if(tank.welfare&&inBag&&!juvenile)f.shopBag=true;
  if(!inBag&&!juvenile)f.stressUntil=shockUntil(tank,time,source,0);
  tank.fishLife.fish.push(f);
}

function shockUntil(tank,time,source,acclimated) {
  // Handling after immediate release and temperature mismatch both ease with time.
  const underSoftLight=tank.upkeep?.dimUntil>time || (tank.lighting && lightingView(tank,time).effectivePercent<=35);
  const handling=underSoftLight ? .5 : 1;
  const hours=(1-acclimated)*(handling+Math.min(11,Math.abs(currentTemperature(tank)-source)*1.5));
  return hours>0?time+hours*HOUR:null;
}
export function releaseBag(tank,index,time) {
  const f=tank.fishLife?.fish[index];
  if(!f||f.bagUntil==null||time>=f.bagUntil)throw new Error('Cá đã ra khỏi túi hoặc đã chuyển chỗ.');
  const fraction=clamp((time-f.bagStart)/ACCLIMATION,0,1);
  f.stressUntil=shockUntil(tank,time,f.sourceTemperature,fraction);
  f.bagUntil=null;f.bagStart=null;
  delete f.shopBag;
}
function finishBrood(tank,result,time) {
  const life=tank.fishLife;
  life.lastBrood={speciesId:life.brood.speciesId,result,at:time,count:result==='released'?life.brood.released:life.brood.count};
  life.brood=null;
}
export function removeLifeFish(tank,index) {
  const life=tank.fishLife;
  if(!life)return;
  const b=life.brood;
  if(b){
    const parent=index===b.mother?'mother':index===b.father?'father':null;
    if(parent)b[parent]=null;
    if(b.mother>index)b.mother--;
    if(b.father>index)b.father--;
    if(['eggs','larvae','fry'].includes(b.stage)&&b.mother==null&&b.father==null)finishBrood(tank,'parents-lost',tank.environment.cursor);
  }
  return life.fish.splice(index,1)[0];
}
export function moveLifeFish(source,target,index,time,inBag=false) {
  if(!source.fishLife||!target.fishLife)return;
  const f=removeLifeFish(source,index);
  const sourceTemp=currentTemperature(source);
  delete f.shopBag;
  f.bagStart=inBag?time:null;f.bagUntil=inBag?time+ACCLIMATION:null;
  f.sourceTemperature=sourceTemp;
  f.stressUntil=inBag?null:shockUntil(target,time,sourceTemp,0);
  target.fishLife.fish.push(f);
}
export function transferFromQuarantine(tank,f,time) {
  const profile=speciesProfile(f.id);
  f.sourceTemperature=(profile.minTemp+profile.maxTemp)/2;
  f.bagStart=time;f.bagUntil=time+ACCLIMATION;f.stressUntil=null;
  tank.fishLife.fish.push(f);
}
export const fullSizeAt=f=>f.since+(speciesProfile(f.id).adultCm>=17?180:90)*DAY;
function scaleAt(f,time) {
  return f.startScale+(1-f.startScale)*clamp((time-f.since)/(fullSizeAt(f)-f.since),0,1);
}
export const fishLengthAt=(f,time)=>scaleAt(f,time)*speciesProfile(f.id).adultCm;
function isFree(f,time){return f.bagUntil==null||time>=f.bagUntil;}
export function eligiblePreyIndex(tank,predatorId,preyId,time,maxFraction){
  if(!tank.fishLife)return tank.fish.indexOf(preyId);
  let largest=0,smallest=Infinity,index=-1;
  for(const [i,f] of tank.fishLife.fish.entries()){
    if(!isFree(f,time))continue;
    const cm=scaleAt(f,time)*speciesProfile(f.id).adultCm;
    if(f.id===predatorId)largest=Math.max(largest,cm);
    if(f.id===preyId&&cm<smallest){smallest=cm;index=i;}
  }
  return smallest<=largest*maxFraction?index:-1;
}

function eggPairIssue(tank,id,time){
  if(!isEggLayer(id))return 'Chọn cá hoàng kim bụng tím hoặc cá đĩa.';
  if(tank.fishLife.brood)return 'Hồ đang chăm một ổ trứng hoặc lứa cá con.';
  const eligible=tank.fishLife.fish.filter(f=>f.id===id&&isFree(f,time)&&!(f.stressUntil>time)&&scaleAt(f,time)>=.65);
  if(!eligible.some(f=>f.sex==='female')||!eligible.some(f=>f.sex==='male'))return 'Cần một cá mái và một cá trống trưởng thành đã vào hồ và ổn định.';
  if(id==='kribensis'&&!tank.upkeep?.cave)return 'Cần đặt hang trú cho cặp cá đẻ trứng.';
  const thermal=temperatureIssue(id,currentTemperature(tank));
  if(thermal)return thermal;
  const w=tank.environment?.water;
  return w&&(w.oxygen<40||w.ammonia>=40||w.nitrite>=40)?'Cần cải thiện chất lượng nước trước khi cá đẻ.':'';
}
export function startEggBrood(tank,id,time) {
  if(!tank.fishLife)throw new Error('Hồ chưa bắt đầu theo dõi cá.');
  advanceFishLife(tank,time);
  const issue=eggPairIssue(tank,id,time);if(issue)throw new Error(issue);
  const parent=sex=>tank.fishLife.fish.findIndex(f=>f.id===id&&f.sex===sex&&isFree(f,time)&&!(f.stressUntil>time)&&scaleAt(f,time)>=.65);
  const hatchAt=time+3*DAY,freeAt=hatchAt+(id==='discus'?4:3)*DAY;
  tank.fishLife.brood={speciesId:id,mother:parent('female'),father:parent('male'),stage:'eggs',
    count:4,released:0,hatchAt,freeAt,weanAt:freeAt+14*DAY,readyAt:freeAt+84*DAY};
}
export function advanceFishLife(tank,time) {
  const life=tank.fishLife;if(!life)return;
  for(const f of life.fish){if(f.bagUntil!=null&&time>=f.bagUntil){f.bagUntil=null;f.bagStart=null;delete f.shopBag;}}
  const b=life.brood;if(!b)return;
  b.stage=time>=b.readyAt?'ready':time>=b.weanAt?'young':time>=b.freeAt?'fry':time>=b.hatchAt?'larvae':'eggs';
}
export function lifeMilestone(tank,time) {
  if(!tank.fishLife)return null;
  const b=tank.fishLife.brood;
  let soon=Infinity;
  for(const t of [...tank.fishLife.fish.map(f=>f.bagUntil),...(b?[b.hatchAt,b.freeAt,b.weanAt,b.readyAt]:[])])
    if(t!=null&&t>time)soon=Math.min(soon,t);
  return Number.isFinite(soon)?soon:null;
}
export function releaseEggYoung(tank,time){
  if(!tank.fishLife)throw new Error('Hồ chưa bắt đầu theo dõi cá.');
  advanceFishLife(tank,time);
  const b=tank.fishLife.brood;
  if(b?.stage!=='ready')throw new Error('Cá con chưa đủ lớn để nhập đàn.');
  const count=Math.min(b.count,tankCapacity(tank)-tank.fish.length);
  if(count<1)throw new Error('Hồ đã đầy. Hãy chuyển bớt cá lớn.');
  for(let i=0;i<count;i++){
    tank.fish.push(b.speciesId);appendAdultSex(tank,b.speciesId,null);
    addLifeFish(tank,b.speciesId,time,false,null,true);
  }
  b.count-=count;b.released+=count;
  if(!b.count)finishBrood(tank,'released',time);
  return count;
}

export function fishLifeView(tank,time=tank?.environment?.cursor){
  const life=tank?.fishLife;if(!life)return null;
  const temperatureC=round1(currentTemperature(tank)),swimLengthCm=swimLength(tank.id);
  const barbCount=life.fish.filter(f=>f.id==='tiger_barb'&&isFree(f,time)).length;
  const fish=life.fish.map((f,index)=>{
    const p=speciesProfile(f.id),scale=scaleAt(f,time),cm=p.adultCm*scale;
    const inBag=!isFree(f,time),lengthCm=round1(cm);
    const nipped=!inBag&&longFins.has(f.id)&&barbCount>0;
    const shock=f.stressUntil>time;
    return {id:f.id,index,sex:f.sex??tank.breeding?.sexes[index]??null,scale,lengthCm,adultCm:p.adultCm,
      bagUntil:inBag?f.bagUntil:null,stress:shock,stressUntil:shock?f.stressUntil:null,
      tooLarge:4*cm>swimLengthCm,temperatureIssue:temperatureIssue(f.id,temperatureC),
      nipped,nipIntensity:nipped?(barbCount>=5?.25:1):0};
  });
  const b=life.brood;
  let brood=null;
  if(b){
    const feeding=b.speciesId==='discus'&&b.stage==='fry';
    const first=Math.floor((time-b.freeAt)/(2*HOUR))%2===0?b.mother:b.father;
    brood={...b,feedingParent:feeding?(first??b.mother??b.father):null,
      nextAt:({eggs:b.hatchAt,larvae:b.freeAt,fry:b.weanAt,young:b.readyAt})[b.stage]??null};
  }
  return {fish,swimLengthCm,temperatureC,cave:!!tank.upkeep?.cave,dimLight:tank.upkeep?.dimUntil>time,
    nipping:fish.filter(f=>f.nipped).map(f=>f.index),barbCount,
    eggOptions:eggSpecies.map(id=>({id,issue:eggPairIssue(tank,id,time)})),brood,lastBrood:life.lastBrood};
}
