import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/catalog.js';
import {startBreeding,pairLivebearers,breedingView} from '../src/breeding.js';
import {startHusbandry,servePortion} from '../src/husbandry.js';
import {armTankHunt,stockingPreview,advanceTankEcology,startTankEcology} from '../src/ecology.js';
import {
  startFishLife,addLifeFish,releaseBag,moveLifeFish,removeLifeFish,advanceFishLife,
  fishLifeView,lifeMilestone,speciesProfile,eligiblePreyIndex,startEggBrood,releaseEggYoung,
} from '../src/fish-life.js';

const H=3_600_000, D=24*H;
function room(ids=[],id='tank',temperature=25){
  const t={id,fish:[...ids],plants:[],filters:{},upkeep:{temperature,cave:false},environment:{cursor:0,water:{oxygen:90,ammonia:0,nitrite:0}}};
  startBreeding(t);startFishLife(t,0);return t;
}
function bought(t,id,bag=true,time=0){
  t.fish.push(id);t.breeding.sexes.push(null);addLifeFish(t,id,time,bag);
}
function tick(t,time){t.environment.cursor=time;advanceFishLife(t,time);return fishLifeView(t,time);}

test('all catalog fish have profiles; adult swimming length is independent of filtration and grows over time',()=>{
  for(const {id} of catalog.filter(i=>i.kind==='fish')){
    const p=speciesProfile(id);assert.ok(p.adultCm>0&&p.maxTemp>p.minTemp&&p.needsLengthCm>p.adultCm,id);
  }
  const t=room(['goldfish']);bought(t,'goldfish',false);
  const first=fishLifeView(t,0);assert.ok(first.fish[0].tooLarge);assert.equal(first.fish[1].tooLarge,false);
  t.filters.sump=5;t.filterId='sump';
  const grown=tick(t,200*D);assert.equal(grown.swimLengthCm,first.swimLengthCm);
  assert.equal(grown.fish[1].lengthCm,grown.fish[1].adultCm);assert.ok(grown.fish[1].tooLarge);
  const river=room([],'tank_long'),bow=room([],'tank_bow');
  bought(river,'clown_loach');assert.equal(fishLifeView(river,0).fish[0].tooLarge,false);
  assert.equal(tick(river,200*D).fish[0].tooLarge,true);
  moveLifeFish(river,bow,0,200*D);assert.equal(fishLifeView(bow,200*D).fish[0].tooLarge,false);
});
test('an acclimating fish is isolated, an early release incurs temporary stress, transfer preserves size and sex',()=>{
  const a=room(['snakehead'],'tank_long',22),b=room([],'tank_bow',28);bought(a,'discus');bought(a,'neon');
  a.upkeep.dimUntil=H/2;
  assert.ok(fishLifeView(a,0).dimLight);assert.equal(eligiblePreyIndex(a,'snakehead','neon',0,.25),-1);
  assert.equal(lifeMilestone(a,0),H/2);
  releaseBag(a,1,H/4);assert.equal(fishLifeView(a,H/4).fish[1].stress,true);
  assert.throws(()=>releaseBag(a,1,H/4),/đã ra/);
  const old=tick(a,24*H);assert.equal(old.dimLight,false);assert.equal(old.fish[1].stress,false);
  assert.equal(eligiblePreyIndex(a,'snakehead','neon',24*H,.25),2);
  moveLifeFish(a,b,1,24*H,true);b.fish.push(a.fish.splice(1,1)[0]);
  const moved=fishLifeView(b,24*H).fish[0];
  assert.equal(moved.lengthCm,old.fish[1].lengthCm);assert.equal(moved.sex,old.fish[1].sex);assert.ok(moved.bagUntil>24*H);
});
test('long-fin harassment eases when five free-swimming tiger barbs form a school',()=>{
  const t=room(['betta','tiger_barb']);for(let i=0;i<4;i++)bought(t,'tiger_barb');
  assert.equal(fishLifeView(t,0).fish[0].nipIntensity,1);
  const v=tick(t,H);assert.ok(v.fish[0].nipIntensity>0&&v.fish[0].nipIntensity<1);
  const remaining=room(['betta']);assert.deepEqual(fishLifeView(remaining,0).nipping,[]);
});
test('cave brood has distinct milestones and independent weaned young; nursery net is for livebearers',()=>{
  const t=room(['kribensis','kribensis']);assert.throws(()=>startEggBrood(t,'kribensis',0),/hang/);
  t.upkeep.cave=true;startEggBrood(t,'kribensis',0);
  assert.deepEqual(fishLifeView(t,0).fish.map(f=>f.sex),['female','male']);
  t.breeding.net=true;
  let b=tick(t,3*D).brood;assert.equal(b.stage,'larvae');
  b=tick(t,b.freeAt).brood;assert.equal(b.stage,'fry');assert.equal(b.feedingParent,null);
  tick(t,b.weanAt);
  for(let i=0;i<2;i++){removeLifeFish(t,0);t.fish.splice(0,1);t.breeding.sexes.splice(0,1);}
  assert.equal(tick(t,b.readyAt).brood.stage,'ready');assert.equal(releaseEggYoung(t,b.readyAt),4);
  const v=fishLifeView(t,b.readyAt);assert.equal(v.lastBrood.count,4);assert.equal(v.fish.length,t.fish.length);
  assert.ok(v.fish.every(f=>f.scale<.65));
});
test('discus fry alternate mucus-feeding parents and can lose a dependent brood if both leave',()=>{
  const t=room(['neon','discus','discus'],'tank_long',24);
  assert.throws(()=>startEggBrood(t,'discus',0),/°C/);
  t.upkeep.temperature=26.99;startEggBrood(t,'discus',0);
  const at=t.fishLife.brood.freeAt;
  const first=tick(t,at).brood.feedingParent,second=tick(t,at+2*H).brood.feedingParent;
  assert.notEqual(first,second);
  // Removing another fish shifts both parent references.
  removeLifeFish(t,0);t.fish.splice(0,1);assert.equal(fishLifeView(t,at+2*H).brood.feedingParent,second-1);
  for(let i=0;i<2;i++){removeLifeFish(t,0);t.fish.splice(0,1);}
  assert.equal(t.fishLife.brood,null);assert.equal(t.fishLife.lastBrood.result,'parents-lost');
});

test('bagged livebearers cannot mate or take a meal; poor water also reduces intake',()=>{
  const t=room();startHusbandry(t);bought(t,'guppy');bought(t,'guppy');
  t.breeding.sexes=['female','male'];
  assert.deepEqual(breedingView(t,0).eligible,[]);assert.equal(breedingView(t,0).waitingInBag,true);
  assert.throws(()=>pairLivebearers(t,'guppy',0),/túi/);
  const healthy=structuredClone(t),poor=structuredClone(t);tick(healthy,H);tick(poor,H);
  poor.environment.water.ammonia=60;
  for(const tank of [t,healthy,poor])servePortion(tank,'normal',tank===t?0:H);
  assert.equal(t.environment.husbandry.mealStrength,0);
  assert.ok(poor.environment.husbandry.mealStrength<healthy.environment.husbandry.mealStrength);
  assert.ok(poor.environment.husbandry.leftovers>healthy.environment.husbandry.leftovers);
  tick(t,H);assert.deepEqual(breedingView(t,H).eligible,['guppy']);
  assert.doesNotThrow(()=>pairLivebearers(t,'guppy',H));
});

test('a mature perch can catch a juvenile of a normally too-large species, with one grace window and a single offline loss',()=>{
  const t=room(['datnoid','swordtail'],'tank_long');
  // Keep the well-tested water engine initialized through the normal entry point.
  delete t.environment;
  startTankEcology(t,0,true,3);
  bought(t,'swordtail');bought(t,'swordtail');
  assert.deepEqual(stockingPreview(t),[{predatorId:'datnoid',preyId:'swordtail'}]);
  armTankHunt(t,0);assert.equal(t.environment.due,D);
  advanceTankEcology(t,12*H);armTankHunt(t,12*H);assert.equal(t.environment.due,D);
  advanceTankEcology(t,100*D);
  assert.equal(t.environment.history.length,1);assert.deepEqual(t.fish,['datnoid','swordtail','swordtail']);
  assert.equal(t.fishLife.fish[1].startScale,1);assert.equal(t.fishLife.fish[2].startScale,.65);
  assert.deepEqual(stockingPreview(t),[]);
});
