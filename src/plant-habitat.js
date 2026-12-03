const DAY=86_400_000;
export const ROOT_TAB_PRICE=8000;
export const plantCorners=Object.freeze(['frontLeft','frontRight','backRight']);
export const plantHabitatActions=new Set(['anchorPlant','plantInGravel','buryBase','insertRootTab','separateRunner']);

const growthForm={anubias:'rhizome',java_fern:'rhizome',buce:'rhizome',java_moss:'moss',
  amazon_sword:'rosette',cryptocoryne:'rosette',vallisneria:'runner',rotala:'stem',ludwigia:'stem',bacopa:'stem'};
const placementFor={anchorPlant:'hardscape',plantInGravel:'substrate',buryBase:'buried'};
const hasRootsInBed=group=>group==='rosette'||group==='runner'||group==='stem';
const daysLeft=(expiry,time)=>Math.max(0,Math.ceil((expiry-time)/DAY));
const defaultPlacement=id=>hasRootsInBed(growthForm[id])?'substrate':'hardscape';

export function makeGardenPatch(id,corner=null) {
  return {key:corner?id+'-'+corner:id,id,corner,growth:corner?16:38,lowerLeaves:100};
}

export function seedPlantBed(patch,time,established=false) {
  const crypt=patch.id==='cryptocoryne';
  patch.bed={placement:defaultPlacement(patch.id),tabUntil:time,runner:0,darkDays:0,
    establishUntil:established?time:time+(crypt?10:3)*DAY,meltUntil:!established&&crypt?time+4*DAY:time,
    growthDays:0,loss:0,viableDays:0};
}

export function startPlantHabitat(tank,time) {
  if(!tank?.garden||tank.plantHabitat)return;
  tank.plantHabitat={since:time};
  // Old stands arrive at the new simulation established, retaining their leaf condition.
  for(const p of tank.garden.patches){
    seedPlantBed(p,time,true);
    p.bed.growthDays=Math.max(0,Math.min(1,(time-tank.garden.nextDay+DAY)/DAY));
  }
}

function siteStress(p) {
  const site=p.bed.placement,form=growthForm[p.id];
  if(site==='buried')return form==='rhizome'?'rhizome-rot':'crown-rot';
  if(site==='hardscape'&&(form==='rosette'||form==='runner'))return 'roots-exposed';
  return null;
}

// Accumulate exposure up to each care transaction. A capsule bought at dusk or
// an exposed rhizome corrected before the next tick only affects elapsed time.
export function accumulatePlantBeds(patches,from,to,workshop) {
  if(to<=from)return;
  for(const p of patches) {
    const b=p.bed;
    if(!b)continue;
    const form=growthForm[p.id],rootFeeder=hasRootsInBed(form),stress=siteStress(p);
    let t=from;
    while(t<to){
      let stop=to;
      for(const mark of [b.tabUntil,b.meltUntil,b.establishUntil,workshop?.soilUntil])if(mark>t&&mark<stop)stop=mark;
      const days=(stop-t)/DAY;
      if(stress){
        b.loss+=days*(stress==='roots-exposed'?1.8:stress==='rhizome-rot'?4:3);
      }else if(t<b.meltUntil){
        b.loss+=days*2.8;
      }else{
        const hasTab=b.placement==='substrate'&&(t<b.tabUntil||t<(workshop?.soilUntil??0));
        const nutrition=!rootFeeder?1:form==='stem'?(hasTab?1.08:.92):(hasTab?1.24:.74);
        const fraction=t<b.establishUntil?.5:1;
        const carbon=workshop?.co2&&workshop.power!==false&&b.placement!=='emergent'?1.16:1;
        b.growthDays+=days*nutrition*fraction*carbon;
        b.viableDays+=days*fraction;
      }
      t=stop;
    }
  }
}

export function finishPlantDay(p,light,growth,target) {
  const b=p.bed;
  if(!b)return {growth,target};
  // Plants draw on reserves in prolonged shade. A normal night or a single
  // dim day should never make a healthy clump shrink in this daily model.
  const previousDark=b.darkDays;
  if(light<.2)b.darkDays=Math.min(10,b.darkDays+b.viableDays*(1-light/.2));
  else b.darkDays=Math.max(0,b.darkDays-b.viableDays*1.5);
  const lightLoss=light<.2?b.viableDays*Math.max(0,b.darkDays-3)*.32:0;
  const loss=b.loss+lightLoss;
  const nextGrowth=growth*b.growthDays-loss;
  // In a melting/rotting stand, old leaves continue to drop until placement
  // improves. The surviving base allows the player to rescue the clump.
  const nextTarget=loss>0?Math.max(16,p.lowerLeaves-loss*2.2):target;
  if(p.id==='vallisneria'&&!p.corner){
    if(p.growth>=60&&p.lowerLeaves>=45&&loss===0){
      b.runner=Math.min(1,b.runner+b.viableDays*Math.min(1,light)/8);
    }else if(loss>0)b.runner=Math.max(0,b.runner-loss*.08);
  }
  b.growthDays=0;b.viableDays=0;b.loss=0;
  return {growth:nextGrowth,target:nextTarget,changingReserves:Math.abs(b.darkDays-previousDark)>1e-8};
}

export function plantBedsCanSkip(g,time,lightAvailable) {
  return !g.patches.some(p=>{
    const b=p.bed;
    if(!b)return false;
    if(Math.max(b.meltUntil,b.tabUntil,b.establishUntil)>time)return true;
    return lightAvailable&&p.id==='vallisneria'&&!p.corner&&p.growth>=60&&p.lowerLeaves>=45&&!siteStress(p)&&b.runner<1;
  });
}

function runnerMother(g) {
  return g.patches.find(p=>p.key==='vallisneria'&&p.bed?.runner>=1&&p.bed.placement==='substrate');
}

export function applyPlantHabitatAction(tank,action,value,time) {
  const g=tank?.garden;
  if(!tank?.plantHabitat||!g||g.cursor!==time)throw new Error('Hãy chọn hồ và cập nhật thời gian trước khi chăm cây.');
  if(action==='separateRunner'){
    const parent=runnerMother(g);
    if(!parent||!plantCorners.includes(value)||g.patches.some(p=>p.corner===value))throw new Error('Cần chồi cỏ lươn đã ra rễ và một góc trống.');
    const young=makeGardenPatch('vallisneria',value);
    seedPlantBed(young,time);
    parent.bed.runner=0;g.patches.push(young);return;
  }
  const patch=g.patches.find(p=>p.key===value);
  if(!patch?.bed)throw new Error('Hãy chọn đúng cụm cây của hồ.');
  const bed=patch.bed,form=growthForm[patch.id];
  if(action==='insertRootTab'){
    if(bed.placement!=='substrate'||!hasRootsInBed(form))throw new Error('Chọn một cụm có rễ đang cắm trong nền.');
    if(bed.tabUntil>time)throw new Error('Viên dinh dưỡng ở gốc vẫn còn tác dụng.');
    bed.tabUntil=time+30*DAY;return;
  }
  if(!Object.hasOwn(placementFor,action))throw new Error('Thao tác trồng cây không hợp lệ.');
  const next=placementFor[action];
  if(next===bed.placement)throw new Error('Cụm cây đang được trồng theo cách này.');
  if(next==='buried'&&(form==='moss'||form==='stem'))throw new Error('Cụm cây này không có thân rễ hoặc cổ lá để vùi.');
  bed.placement=next;
  bed.establishUntil=time+(patch.id==='cryptocoryne'?10:3)*DAY;
  if(patch.id==='cryptocoryne')bed.meltUntil=time+4*DAY;
  if(patch.id==='vallisneria')bed.runner=0;
}

export function plantHabitatView(tank,time=tank?.garden?.cursor) {
  if(!tank?.plantHabitat)return null;
  const g=tank.garden;
  return {patches:g.patches.map(p=>{
    const b=p.bed,group=growthForm[p.id],stress=siteStress(p);
    const establishDays=daysLeft(b.establishUntil,time),meltDays=daysLeft(b.meltUntil,time);
    return {key:p.key,id:p.id,corner:p.corner,placement:b.placement,group,preferred:defaultPlacement(p.id),
      condition:stress||(meltDays?'melting':establishDays?'settling':b.darkDays>3?'light-starved':'established'),rootTabDays:daysLeft(b.tabUntil,time),
      canTab:hasRootsInBed(group)&&b.placement==='substrate'&&b.tabUntil<=time,establishDays,meltDays,
      runnerPercent:p.key==='vallisneria'?Math.round(b.runner*100):null};
  }),runnerReady:!!runnerMother(g),freeCorners:plantCorners.filter(c=>!g.patches.some(p=>p.corner===c))};
}
