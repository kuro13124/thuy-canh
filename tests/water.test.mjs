import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
import {
  startTankEcology,advanceTankEcology,ecologyView,setTankPump,rinseTankFilter,primeTankCycle,changeTankWater,
} from '../src/ecology.js';

const day=86_400_000,hour=day/24;
const start=Date.parse('2026-05-01T07:00:00Z');
const readings=tank=>ecologyView(tank).water;
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`${actual} != ${expected}`);
function room(fish=[],filterId=null){
  const tank={id:'tank',fish:[...fish],plants:[],filterId,filters:filterId?{[filterId]:0}:{},lastFedAt:null};
  startTankEcology(tank,start);
  return tank;
}

function store(){
  const saved=new Map();
  let time=start;
  const game=createGameStore({
    storage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},
    now:()=>new Date(time),locks:null,indexedDB:null,eventTarget:null,
  });
  return {game,set:t=>{time=t;}};
}

test('immediate mechanical filtration and aeration depend on a powered outlet; digestion increases the load',()=>{
  const stock=['goldfish','molly','platy','platy'];
  const unfiltered=room(stock),running=room(stock,'internal'),stopped=room(stock,'internal'),fed=room(stock,'internal');
  setTankPump(stopped,false);
  fed.lastFedAt=new Date(start).toISOString();
  assert.equal(readings(running).maturity,0);
  for(const tank of [unfiltered,running,stopped,fed])advanceTankEcology(tank,start+4*hour);
  assert.equal(readings(unfiltered).flowPercent,0);
  assert.equal(readings(stopped).flowPercent,0);
  assert.equal(readings(running).flowPercent,100);
  close(stopped.environment.waste,unfiltered.environment.waste);
  close(stopped.environment.water.ammonia,unfiltered.environment.water.ammonia);
  close(stopped.environment.water.oxygen,unfiltered.environment.water.oxygen);
  assert.ok(unfiltered.environment.waste>running.environment.waste);
  assert.ok(unfiltered.environment.water.oxygen<running.environment.water.oxygen);
  assert.ok(fed.environment.water.ammonia>running.environment.water.ammonia);
  assert.ok(fed.environment.waste>running.environment.waste);
  assert.ok(running.environment.water.ammonia>0);
  setTankPump(stopped,true);
  assert.equal(readings(stopped).flowPercent,100);
});

test('fishless cycling requires an ammonia source, then produces nitrite and finally nitrate',()=>{
  const tank=room([],'canister');
  advanceTankEcology(tank,start+30*day);
  assert.equal(readings(tank).maturity,0);
  setTankPump(tank,false);
  assert.equal(readings(tank).canPrime,false);
  assert.throws(()=>primeTankCycle(tank),/lọc đang chạy/);
  setTankPump(tank,true);
  primeTankCycle(tank);
  assert.equal(readings(tank).ammonia,18);
  assert.throws(()=>primeTankCycle(tank),/liều trước/);
  advanceTankEcology(tank,start+35*day);
  const firstStage=readings(tank);
  assert.ok(firstStage.nitrite>firstStage.ammonia);
  assert.ok(firstStage.nitrite>firstStage.nitrate);
  assert.ok(firstStage.maturity>0);
  assert.equal(firstStage.canPrime,false);
  advanceTankEcology(tank,start+45*day);
  assert.equal(readings(tank).ammonia,0);
  assert.equal(readings(tank).nitrite,0);
  assert.equal(readings(tank).nitrate,18);
  assert.ok(readings(tank).canPrime);
  const biomass=tank.environment.water.gear.canister.bio,maturity=readings(tank).maturity;
  tank.filters.canister++;
  close(tank.environment.water.gear.canister.bio,biomass);
  assert.ok(readings(tank).maturity<maturity);
  setTankPump(tank,false);
  advanceTankEcology(tank,start+50*day);
  assert.ok(tank.environment.water.gear.canister.bio<biomass);
  tank.fish.push('platy');
  setTankPump(tank,true);
  assert.equal(readings(tank).canPrime,false);
});

test('a clogged prefilter slows circulation and rinsing only that filter restores flow without stripping biofilm',()=>{
  const tank=room(Array(5).fill('goldfish'),'internal');
  advanceTankEcology(tank,start+14*day);
  const before=readings(tank),solids=tank.environment.waste;
  assert.ok(before.flowPercent<85);
  assert.ok(before.clogPercent>10);
  assert.ok(before.maturity>0);
  assert.ok(before.canRinse);
  tank.filters.hangon=1;
  tank.filterId='hangon';
  assert.equal(readings(tank).flowPercent,100);
  assert.equal(readings(tank).maturity,0);
  assert.equal(readings(tank).canRinse,false);
  setTankPump(tank,false);
  tank.filterId='internal';
  assert.equal(readings(tank).clogPercent,before.clogPercent);
  rinseTankFilter(tank);
  assert.equal(readings(tank).maturity,before.maturity);
  assert.equal(readings(tank).flowPercent,100);
  assert.equal(tank.environment.waste,solids);
  assert.equal(readings(tank).ammonia,before.ammonia);
  assert.throws(()=>rinseTankFilter(tank),/sạch/);
  tank.filterId='hangon';
  assert.equal(readings(tank).pumpOn,false);
  assert.equal(tank.filters.hangon,1);
  const bioBeforeStorage=tank.environment.water.gear.internal.bio;
  advanceTankEcology(tank,start+19*day);
  assert.ok(tank.environment.water.gear.internal.bio<bioBeforeStorage);
});

test('a partial change dilutes dissolved substances and preserves the substrate, algae and established media',()=>{
  const tank=room(['goldfish','goldfish'],'canister');
  advanceTankEcology(tank,start+5*day);
  const env=tank.environment,prior=structuredClone(env);
  const time=start+5*day;
  assert.ok(prior.water.ammonia>0&&prior.water.nitrite>0&&prior.water.nitrate>0);
  changeTankWater(tank,time);
  for(const label of ['ammonia','nitrite','nitrate'])close(env.water[label],prior.water[label]*.75);
  assert.equal(env.water.lastWaterChangeAt,new Date(time).toISOString());
  assert.deepEqual(env.water.gear,prior.water.gear);
  assert.equal(env.algae,prior.algae);
  assert.equal(env.waste,prior.waste);
});

test('multi-year water simulation matches irregular visits across pump, feeding, stocking, clogging and biofilm thresholds',()=>{
  const fast=room(['molly','goldfish','swordtail'],'canister');
  fast.filters.canister=2;
  fast.plants.push('anubias');
  fast.lastFedAt=new Date(start).toISOString();
  const slow=structuredClone(fast);
  const intervals=[11*day,17*day,83*day,3650*day];
  let elapsed=0;
  for(const [index,end] of intervals.entries()){
    for(let n=0;elapsed<end;n++){
      const step=index===3?177*day:(2+n%53)*hour;
      elapsed=Math.min(end,elapsed+step);
      advanceTankEcology(fast,start+elapsed);
    }
    advanceTankEcology(slow,start+end);
    assert.deepEqual(ecologyView(slow),ecologyView(fast));
    for(const label of ['ammonia','nitrite','nitrate','oxygen'])close(slow.environment.water[label],fast.environment.water[label]);
    for(const tank of [fast,slow]){
      if(index===0)setTankPump(tank,false);
      if(index===1){setTankPump(tank,true);tank.fish.push('goldfish');}
      if(index===2){rinseTankFilter(tank);changeTankWater(tank,start+end);}
    }
  }
  assert.equal(readings(slow).clogPercent,100);
  assert.ok(readings(slow).flowPercent<25);
});

test('water care is retriable, validates actual tank and installed equipment, rejects forged records and never spends savings',async()=>{
  const f=store(),g=f.game;
  await g.deposit(1_000_000);
  await g.buy('tank');
  await assert.rejects(g.setPump(false,'tank',null),/Bộ lọc/);
  await g.buy('internal');
  const balance=g.getState().balance;
  await Promise.all([g.primeCycle('tank','dose'),g.primeCycle('tank','dose')]);
  assert.equal(g.getState().ecology.water.ammonia,18);
  await assert.rejects(g.primeCycle('tank'),/liều trước/);
  await g.setPump(false,'tank','internal','off');
  await assert.rejects(g.setPump('yes','tank','internal'),/bộ lọc/);
  await assert.rejects(g.setPump(true,'tank','canister'),/vừa thay đổi/);
  await assert.rejects(g.changeWater('tank_long'),/chọn lại hồ/);
  await Promise.all([g.changeWater('tank','water'),g.changeWater('tank','water')]);
  assert.equal(g.getState().ecology.water.ammonia,14);
  assert.equal(g.getState().balance,balance);
  const backup=g.exportSave();
  for(const [type,field,value] of [['changeWater','percent',100],['setPump','on','false'],['setPump','filterId','canister']]){
    const forged=JSON.parse(backup);
    forged.events.find(e=>e.type===type)[field]=value;
    await assert.rejects(g.importSave(JSON.stringify(forged)),/không hợp lệ/);
  }
  assert.equal(g.exportSave(),backup);
  await g.setPump(true,'tank','internal');
  await g.buy('goldfish');
  await assert.rejects(g.primeCycle('tank'),/hồ trống/);
  f.set(start+5*day);
  await g.rinseFilter('tank','internal','rinse');
  await g.rinseFilter('tank','internal','rinse');
  const fresh=store();fresh.set(start+5*day);
  await fresh.game.importSave(g.exportSave());
  assert.deepEqual(fresh.game.getState(),g.getState());
});

test('v4 upgrade preserves an existing male pair, old hunt deadline, savings, waste and media; future stocking uses territorial rules',async()=>{
  const f=store(),g=f.game;
  await g.deposit(1_000_000);
  await g.buy('tank');
  await g.buy('betta');
  await g.buy('internal');
  await g.buy('matrix');
  await g.buy('tank_long');
  await g.buy('neon');
  await g.buy('snakehead');
  const old=JSON.parse(g.exportSave());
  old.version=4;
  for(const event of old.events)if(event.ecologyVersion===5)event.ecologyVersion=1;
  const betta=old.events.findIndex(event=>event.itemId==='betta');
  old.events.splice(betta,0,{...old.events[betta],id:'legacy-second-betta'});
  const fresh=store(),upgraded=fresh.game;fresh.set(start+20*hour);
  await upgraded.importSave(JSON.stringify(old));
  const legacy=upgraded.getState(),legacyTank=legacy.tanks.tank;
  assert.ok(legacy.needsEcologyStart);
  assert.ok(legacyTank.ecology.waste>0);
  assert.equal(legacy.ecology.nextHuntAt,new Date(start+day).toISOString());
  await Promise.all([upgraded.startEcology(),upgraded.startEcology()]);
  const modern=upgraded.getState();
  assert.deepEqual(modern.tanks.tank.fish,['betta','betta']);
  assert.equal(modern.tanks.tank.ecology.water.ammonia,0);
  assert.equal(modern.tanks.tank.ecology.water.maturity,0);
  assert.equal(modern.tanks.tank.filters.internal,1);
  assert.equal(modern.tanks.tank.ecology.waste,legacyTank.ecology.waste);
  assert.equal(modern.ecology.nextHuntAt,legacy.ecology.nextHuntAt);
  assert.equal(modern.spent,legacy.spent);
  assert.equal(modern.balance,legacy.balance);
  const exported=JSON.parse(upgraded.exportSave());
  assert.equal(exported.events.filter(e=>e.type==='startEcology').length,1);
  fresh.set(start+day);assert.equal(upgraded.getState().ecology.history.length,1);
  await upgraded.selectTank('tank');
  assert.match(upgraded.purchaseIssue('betta'),/betta trống/);
  await assert.rejects(upgraded.buy('betta'),/betta trống/);
  await upgraded.moveFish('betta','tank_long','tank');
  assert.match(upgraded.moveIssue('betta','tank_long','tank'),/betta trống/);
  await assert.rejects(upgraded.moveFish('betta','tank_long','tank'),/betta trống/);
  await upgraded.selectTank('tank_long');
  await assert.rejects(upgraded.moveFish('betta','tank','tank_long'),/betta trống/);
  const copy=store();copy.set(start+day);
  await copy.game.importSave(upgraded.exportSave());
  assert.deepEqual(copy.game.getState(),upgraded.getState());
});
