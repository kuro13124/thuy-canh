import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
import {startTankEcology,advanceTankEcology,armTankHunt,cleanTankEcology,ecologyView,stockingRisks} from '../src/ecology.js';

const hour=3_600_000, day=24*hour;
const start=Date.parse('2026-05-01T07:00:00Z');
const iso=n=>new Date(n).toISOString();

function fixture() {
  let time=start;
  const saved=new Map();
  const options={storage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},
    now:()=>new Date(time),locks:null,indexedDB:null,eventTarget:null};
  return {game:createGameStore(options),options,saved,set:n=>{time=n;}};
}

function room(fish=[],filterId=null,matrix=0) {
  const tank={id:'tank_long',fish:[...fish],plants:[],filterId,filters:filterId?{[filterId]:matrix}:{},lastFedAt:null};
  startTankEcology(tank,start);
  return tank;
}

test('waste follows stock and digestion, algae grows with tank age and waste, mechanical filter and plants slow accumulation',()=>{
  const empty=room(),stocked=room(['goldfish','goldfish','goldfish']),fed=room(stocked.fish);
  const filtered=room(stocked.fish,'canister',3);
  filtered.plants.push('anubias','rotala');
  fed.lastFedAt=iso(start);
  for(const tank of [empty,stocked,fed,filtered]) advanceTankEcology(tank,start+day);
  assert.equal(ecologyView(empty).waste,0);
  assert.ok(ecologyView(empty).algae>0);
  assert.ok(fed.environment.waste>stocked.environment.waste);
  assert.ok(stocked.environment.algae>empty.environment.algae);
  assert.ok(filtered.environment.waste<stocked.environment.waste);
  assert.ok(filtered.environment.algae<stocked.environment.algae);
  const algae=ecologyView(fed).algae;
  cleanTankEcology(fed,'waste');assert.equal(ecologyView(fed).waste,0);assert.equal(ecologyView(fed).algae,algae);
  assert.throws(()=>cleanTankEcology(fed,'waste'),/sạch/);
  cleanTankEcology(fed,'algae');assert.equal(ecologyView(fed).algae,0);
  advanceTankEcology(fed,start+2*day);assert.ok(ecologyView(fed).waste>0);
});

test('ecology is independent of update frequency, caps long absences and ignores backwards timestamps',()=>{
  const fast=room(['oscar','neon','ember','ember','zebra']),slow=room(fast.fish);
  for(const t of [fast,slow]){t.lastFedAt=iso(start);armTankHunt(t,start);}
  for(let i=1;i<=500;i++)advanceTankEcology(fast,start+i*.7*hour);
  advanceTankEcology(slow,start+350*hour);
  assert.deepEqual(ecologyView(fast),ecologyView(slow));assert.deepEqual(fast.fish,slow.fish);
  const before=structuredClone(slow);advanceTankEcology(slow,start+hour);assert.deepEqual(slow,before);
  advanceTankEcology(slow,start+3650*day);
  assert.equal(slow.environment.waste,100);assert.equal(slow.environment.algae,100);
  assert.equal(ecologyView(slow).history.length,1);
});

test('three predators only target suitably small game fish; purchase warnings cover both directions',()=>{
  for(const hunter of ['snakehead','datnoid','oscar']) {
    assert.deepEqual(stockingRisks(['neon'],hunter),[{predatorId:hunter,preyId:'neon'}]);
    assert.deepEqual(stockingRisks([hunter],'neon'),[{predatorId:hunter,preyId:'neon'}]);
    for(const neighbor of ['discus','goldfish','cory_panda','bristlenose',hunter])
      assert.deepEqual(stockingRisks([hunter],neighbor),[]);
  }
  assert.deepEqual(stockingRisks(['betta','swordtail','discus'],'ember'),[]);
  assert.deepEqual(stockingRisks(['snakehead','neon'],'bristlenose'),[]);
});

test('feeding and harmless stocking retain the hunt deadline; one loss per absence survives backup replay',async()=>{
  const f=fixture(), g=f.game;
  await g.deposit(1_000_000);await g.buy('tank_long');await g.buy('snakehead');
  await g.buy('ember');await g.buy('ember');
  f.set(start+2*hour);await g.feed();
  f.set(start+12*hour);await g.buy('cory_panda');
  const balance=g.getState().balance;
  f.set(start+23*hour);await g.feed();
  assert.equal(g.getState().ecology.nextHuntAt,iso(start+day));
  f.set(start+day-1);assert.equal(g.getState().fish.length,4);
  f.set(start+day);const after=g.getState();
  assert.deepEqual(after.fish,['snakehead','ember','cory_panda']);
  assert.equal(after.ecology.lastPredation.at,iso(start+day));
  assert.equal(after.balance,balance);
  f.set(start+90*day);
  assert.deepEqual(g.getState().ecology.history,after.ecology.history);
  const fresh=fixture();fresh.set(start+90*day);await fresh.game.importSave(g.exportSave());
  assert.deepEqual(fresh.game.getState(),g.getState());
  await g.feed();f.set(start+91*day);
  assert.deepEqual(g.getState().fish,['snakehead','cory_panda']);
  assert.equal(g.getState().ecology.history.length,2);
});

test('v4 feeds reconstruct their historical deadline and v5 feeds retain it after upgrading',async()=>{
  const f=fixture(),g=f.game;
  await g.deposit(1_000_000);await g.buy('tank_long');await g.buy('snakehead');await g.buy('neon');
  f.set(start+16*hour);await g.feed();
  const backup=JSON.parse(g.exportSave());
  backup.version=4;
  backup.events.find(e=>e.itemId==='tank_long').ecologyVersion=1;
  const old=fixture();old.set(start+26*hour);
  await old.game.importSave(JSON.stringify(backup));
  assert.equal(old.game.getState().ecology.nextHuntAt,iso(start+40*hour));
  await old.game.startEcology();
  await old.game.feed();
  assert.equal(old.game.getState().ecology.nextHuntAt,iso(start+40*hour));
  old.set(start+40*hour);
  assert.equal(old.game.getState().ecology.history[0].at,iso(start+40*hour));
  assert.deepEqual(old.game.getState().fish,['snakehead']);
});

test('move a fish away before a hunt, validate tier, capacity, stale selection and retry without charging',async()=>{
  const f=fixture(),g=f.game;
  await g.deposit(1_000_000);await g.buy('tank');await g.buy('tank_long');await g.buy('datnoid');await g.buy('neon');
  const balance=g.getState().balance;
  assert.match(g.moveIssue('datnoid','tank','tank_long'),/hồ suối dài/);
  assert.equal(g.moveIssue('neon','tank','tank_long'),'');
  f.set(start+23*hour);await g.moveFish('neon','tank','tank_long','move-1','[]');
  await g.moveFish('neon','tank','tank_long','move-1','[]');
  assert.deepEqual(g.getState().tanks.tank.fish,['neon']);assert.equal(g.getState().ecology.nextHuntAt,null);
  f.set(start+7*day);assert.equal(g.getState().ecology.history.length,0);
  await g.selectTank('tank');
  assert.match(g.moveIssue('neon','tank_long','tank_long'),/chọn lại hồ/);
  assert.deepEqual(g.stockingRisks('neon','tank_long'),[{predatorId:'datnoid',preyId:'neon'}]);
  await assert.rejects(g.moveFish('neon','tank_long','tank',undefined,'[]'),/nguy cơ/);
  assert.equal(g.getState().balance,balance);
  for(let i=0;i<5;i++)await g.buy('neon');
  await g.selectTank('tank_long');await g.buy('neon');
  assert.match(g.moveIssue('neon','tank','tank_long'),/đã đầy/);
  await assert.rejects(g.moveFish('neon','tank','tank_long'),/đã đầy/);
});

test('maintenance is isolated per tank, transactional and idempotent; forged types are rejected on import',async()=>{
  const f=fixture(),g=f.game;
  await g.deposit(1_000_000);await g.buy('tank');await g.buy('goldfish');await g.buy('tank_long');await g.buy('swordtail');
  f.set(start+day);const before=g.getState();
  await g.cleanTank('waste','tank_long','vacuum');await g.cleanTank('waste','tank_long','vacuum');
  assert.equal(g.getState().ecology.waste,0);assert.equal(g.getState().ecology.algae,before.ecology.algae);
  assert.deepEqual(g.getState().tanks.tank.ecology,before.tanks.tank.ecology);
  await g.cleanTank('algae','tank_long');
  assert.equal(g.getState().ecology.algae,0);assert.equal(g.getState().balance,before.balance);
  await assert.rejects(g.cleanTank('waste','tank'),/chọn lại/);
  await assert.rejects(g.cleanTank('all','tank_long'),/không hợp lệ/);
  const tamper=JSON.parse(g.exportSave());tamper.events.at(-1).kind='all';
  await assert.rejects(g.importSave(JSON.stringify(tamper)),/không hợp lệ/);
});

test('an old populated tank gets a full grace window from activation, with no ageing during previous absences',async()=>{
  const f=fixture(),g=f.game;
  for(let i=0;i<10;i++){f.set(start+i*day);await g.deposit(50_000);}
  await g.buy('tank_long');await g.buy('snakehead');await g.buy('neon');
  const backup=JSON.parse(g.exportSave());backup.version=3;
  for(const e of backup.events) delete e.ecologyVersion;
  const old=fixture(), now=start+100*day;old.set(now);
  await old.game.importSave(JSON.stringify(backup));
  const inactive=old.game.getState();assert.ok(inactive.needsEcologyStart);
  assert.deepEqual(inactive.fish,['snakehead','neon']);assert.equal(inactive.ecology.algae,0);
  await Promise.all([old.game.startEcology(),old.game.startEcology()]);
  const saved=JSON.parse(old.game.exportSave());assert.equal(saved.events.filter(e=>e.type==='startEcology').length,1);
  assert.equal(old.game.getState().ecology.nextHuntAt,iso(now+day));assert.equal(old.game.getState().balance,inactive.balance);
  old.set(now+day-1);assert.equal(old.game.getState().fish.length,2);
  old.set(now+day);assert.deepEqual(old.game.getState().fish,['snakehead']);
});
