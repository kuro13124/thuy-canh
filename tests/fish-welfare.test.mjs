import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
import {startTankEcology,ecologyView,advanceTankEcology} from '../src/ecology.js';
import {applyWelfareCare,feedingAccess,welfareView,quarantineDestinationIssue,releaseQuarantineTo} from '../src/fish-welfare.js';
import {applyAdvancedCare,feedTankPortion} from '../src/advanced-care.js';
import {addLifeFish} from '../src/fish-life.js';
import {appendAdultSex} from '../src/breeding.js';
import {itemsById} from '../src/catalog.js';
import {schoolTarget,shoalHeight,foodFallRate} from '../src/fish-care.js';

const HOUR=3_600_000,DAY=24*HOUR,start=Date.UTC(2026,11,2,2);
function tank(fish=[],version=5) {
  const room={id:'tank_long',fish:[...fish],plants:[],filters:{},filterId:null,lastFedAt:null};
  startTankEcology(room,start,true,version);
  return room;
}
function store() {
  let time=start;
  const data=new Map();
  return {game:createGameStore({storage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},
    now:()=>new Date(time),indexedDB:null,eventTarget:null,locks:null}),at:d=>{time=start+d*DAY;}};
}
function bag(room,id,time,sex) {
  room.fish.push(id);appendAdultSex(room,id,sex);addLifeFish(room,id,time,true);
}
function care(room,action,value,time=room.environment.cursor) {
  return applyWelfareCare(room,action,value,time);
}
async function healthyFinish(game,id='tank',token=1) {
  await game.habitat('waterQuarantine',token,id);
  await game.habitat('feedQuarantine',token,id);
  await game.habitat('observeQuarantine',token,id);
}

test('the station holds a shop purchase outside main population, persists across restore, then transfers the same growing, sexed animal',async()=>{
  const f=store(),g=f.game;
  const purchase=(request='fish-1')=>g.buy('guppy',request,'tank',undefined,undefined,'female',true,true);
  await g.deposit(700000);await g.buy('tank');
  await assert.rejects(purchase(),/lắp bể cách ly/);
  await g.habitat('fitQuarantine',undefined,'tank','station-1');
  await g.habitat('fitQuarantine',undefined,'tank','station-1');
  await purchase();await purchase();
  const before=g.getState(),balance=700000-200000-75000-itemsById.guppy.price;
  assert.equal(before.balance,balance);assert.equal(before.fish.length,0);
  assert.equal(before.ecology.fishLife.fish.length,0);
  assert.deepEqual(before.ecology.breeding.adults,[]);assert.equal(before.ecology.welfare.bagCandidates.length,0);
  assert.equal(before.ecology.welfare.quarantine.id,'guppy');assert.equal(before.ecology.welfare.quarantine.token,1);
  await assert.rejects(purchase('other-fish'),/đang theo dõi/);
  await assert.rejects(g.habitat('releaseQuarantine',1,'tank'),/28 ngày/);
  await assert.rejects(g.habitat('observeQuarantine',0,'tank'));
  await g.habitat('observeQuarantine',1,'tank');
  await assert.rejects(g.habitat('observeQuarantine',1,'tank'),/24 giờ/);
  f.at(28);
  const later=g.getState();
  assert.ok(later.ecology.welfare.quarantine.lengthCm>before.ecology.welfare.quarantine.lengthCm);
  assert.equal(later.ecology.waste,0);
  assert.equal(later.fish.length,0);
  const loaded=store();loaded.at(28);await loaded.game.importSave(g.exportSave());
  assert.deepEqual(loaded.game.getState().ecology.welfare,later.ecology.welfare);
  await healthyFinish(g);
  assert.equal(g.getState().ecology.garden.food.remaining,7);
  await g.habitat('releaseQuarantine',1,'tank','release-1');await g.habitat('releaseQuarantine',1,'tank','release-1');
  const end=g.getState();
  assert.deepEqual(end.fish,['guppy']);assert.equal(end.ecology.welfare.quarantine,null);
  assert.equal(end.ecology.fishLife.fish[0].sex,'female');assert.equal(end.ecology.fishLife.fish[0].lengthCm,later.ecology.welfare.quarantine.lengthCm);
  assert.equal(end.ecology.fishLife.fish[0].bagUntil,start+28*DAY+HOUR/2);
  assert.equal(end.balance,balance);
  await assert.rejects(g.habitat('isolateBag',0,'tank'));
  await purchase('new-occupation');assert.equal(g.getState().ecology.welfare.quarantine.token,2);
  await assert.rejects(g.habitat('feedQuarantine',1,'tank'));
});

test('observation can be updated after corrective care without counting extra days; full tanks and predators still prevent release',async()=>{
  const f=store(),g=f.game;
  await g.deposit(1100000);await g.buy('tank');await g.habitat('fitQuarantine',undefined,'tank');
  for(let i=0;i<6;i++)await g.buy('guppy');
  await assert.rejects(g.buy('guppy'),/đã đầy/);
  await g.buy('guppy',undefined,'tank',undefined,undefined,'female',true,true);
  assert.equal(g.getState().fish.length,6);await g.habitat('observeQuarantine',1,'tank');
  f.at(29);await g.habitat('observeQuarantine',1,'tank');
  await g.habitat('waterQuarantine',1,'tank');await g.habitat('feedQuarantine',1,'tank');
  await assert.rejects(g.habitat('releaseQuarantine',1,'tank'),/quan sát lại/);
  await g.habitat('observeQuarantine',1,'tank');assert.equal(g.getState().ecology.welfare.quarantine.observations,2);
  await assert.rejects(g.habitat('releaseQuarantine',1,'tank'),/đã đầy/);
  assert.equal(g.getState().ecology.welfare.quarantine.id,'guppy');
  await g.buy('internal');await g.habitat('releaseQuarantine',1,'tank');assert.equal(g.getState().fish.length,7);

  const r=tank(['snakehead']);
  care(r,'fitQuarantine');bag(r,'guppy',start,'female');care(r,'isolateBag',1);
  care(r,'observeQuarantine',1);
  advanceTankEcology(r,start+29*DAY);
  care(r,'waterQuarantine',1);care(r,'feedQuarantine',1);care(r,'observeQuarantine',1);
  assert.match(welfareView(r).quarantine.releaseIssue,/lóc đồng.*ăn/i);
  assert.throws(()=>care(r,'releaseQuarantine',1),/lóc đồng/i);assert.deepEqual(r.fish,['snakehead']);
  assert.equal(welfareView(r).quarantine.id,'guppy');
});

test('isolating a sealed bag keeps parental indices aligned; closed/moved bags and invalid identifiers fail without mutation',()=>{
  const r=tank(['guppy']);
  care(r,'fitQuarantine');bag(r,'guppy',start,'male');
  bag(r,'guppy',start,'female');
  r.breeding.brood={stage:'pregnant',mother:2,speciesId:'guppy',count:0};
  for(const index of [-1,3,0,'1',1.2])assert.throws(()=>care(r,'isolateBag',index));
  care(r,'isolateBag',1);
  assert.deepEqual(r.fish,['guppy','guppy']);assert.deepEqual(r.breeding.sexes,['male','female']);
  assert.equal(r.breeding.brood.mother,1);
  const other=tank();care(other,'fitQuarantine');bag(other,'betta',start);
  advanceTankEcology(other,start+HOUR/2);
  assert.throws(()=>care(other,'isolateBag',0));assert.equal(other.fish.length,1);
  const old=tank(['betta'],4);
  assert.equal(welfareView(old),null);assert.throws(()=>care(old,'fitQuarantine'));
});

test('food delivery reaches different strata, records actual uptake and leaves rejected food in the substrate',()=>{
  const make=mode=>{
    const r=tank(['zebra','cory_panda']);
    care(r,'setFeedMode',mode);feedTankPortion(r,'normal',start);return r;
  };
  const floating=make('floating'),sinking=make('sinking'),split=make('split');
  const groups=r=>Object.fromEntries(r.welfare.lastMeal.groups.map(g=>[g.layer,g.share]));
  assert.ok(groups(floating).surface>groups(floating).bottom);
  assert.ok(groups(sinking).bottom>groups(sinking).surface);
  assert.ok(groups(split).bottom>groups(floating).bottom);
  assert.ok(floating.environment.husbandry.leftovers>split.environment.husbandry.leftovers);
  assert.ok(ecologyView(split).husbandry.satiety>ecologyView(floating).husbandry.satiety);
  const loach=tank(['kuhli']);care(loach,'setFeedMode','sinking');
  assert.equal(feedingAccess(loach,start).exposed,true);
  assert.ok(feedingAccess(loach,start).fraction<feedingAccess(loach,start+12*HOUR).fraction);
  applyAdvancedCare(loach,'fitCave',undefined,start);assert.equal(feedingAccess(loach,start).exposed,false);
  assert.throws(()=>care(loach,'setFeedMode','double'));
});

test('a shoal of panda corys forages at the bed while tetras school midwater and split portions reach both strata',()=>{
  assert.equal(schoolTarget('cory_panda'),5);
  assert.equal(schoolTarget('bristlenose'),0);
  for(const turn of [-1.5,0,1.5])for(const offset of [-.3,.42]){
    assert.ok(shoalHeight('cory_panda',turn,offset,.20)<.2);
    assert.ok(shoalHeight('neon',turn,offset,.20)>.5);
  }
  const surface=foodFallRate('floating',0),bed=foodFallRate('sinking',0);
  assert.ok(bed>surface*10);
  assert.equal(foodFallRate('split',2),surface);assert.equal(foodFallRate('split',3),bed);
});

test('quarantine transfer validates the destination tank and occupation before removing the fish from its own station',()=>{
  const source=tank(['betta']),target=tank(),wrong=tank(['betta']);
  bag(source,'betta',start);care(source,'fitQuarantine');care(source,'isolateBag',1);care(source,'observeQuarantine',1);
  advanceTankEcology(source,start+28*DAY);
  const time=source.environment.cursor;
  care(source,'waterQuarantine',1);care(source,'feedQuarantine',1);care(source,'observeQuarantine',1);
  assert.match(quarantineDestinationIssue(source,wrong,1,time),/betta trống/);
  assert.throws(()=>releaseQuarantineTo(source,target,42,time),/đã thay đổi/);
  assert.deepEqual(target.fish,[]);assert.equal(welfareView(source).quarantine.id,'betta');
  assert.equal(quarantineDestinationIssue(source,target,1,time),'');
  releaseQuarantineTo(source,target,1,time);
  assert.deepEqual(target.fish,['betta']);assert.deepEqual(source.fish,['betta']);
  assert.equal(target.fishLife.fish[0].since,start);
  assert.equal(source.welfare.quarantine,null);
});
