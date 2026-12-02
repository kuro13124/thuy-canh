import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
const start=Date.UTC(2026,11,2,2),HOUR=3600000;
function fixture(){
  let t=start;
  const mem=new Map();
  const game=createGameStore({storage:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},now:()=>new Date(t),eventTarget:null,indexedDB:null,locks:null});
  return {game,at:hours=>t=start+hours*HOUR};
}
test('habitat gear spends đồng once and authenticates amount, room and affordability on import and retry',async()=>{
  const {game:g}=fixture();
  await g.deposit(400000);
  await g.buy('tank');
  const r=()=>g.getState();
  await g.habitat('fitCave',undefined,'tank','cave-request');
  await g.habitat('fitCave',undefined,'tank','cave-request');
  assert.equal(r().balance,170000);assert.equal(r().ecology.upkeep.cave,true);
  for(const [name,price] of [['fitHeater',60000],['fitSkimmer',35000],['fitAirPump',45000]]){
    const before=r().balance;await g.habitat(name,undefined,'tank');
    assert.equal(r().balance,before-price);
  }
  const saved=g.exportSave();
  for(const tamper of [e=>e.amount=1,e=>e.tankId='tank_bow',e=>e.action='bogus']){
    const edit=JSON.parse(saved);tamper(edit.events.find(e=>e.type==='habitat'));
    await assert.rejects(g.importSave(JSON.stringify(edit)));assert.equal(g.exportSave(),saved);
  }
  await g.importSave(saved);assert.equal(r().spent,370000);
  assert.equal(r().transactions.filter(x=>x.kind==='supply').length,4);
});
test('hydrology, bag release and food stock retain their state through replay, save and restore',async()=>{
  const f=fixture(),g=f.game;
  await g.deposit(1200000);await g.buy('tank_long');await g.buy('hangon');await g.buy('rotala');await g.buy('guppy');
  let s=g.getState();assert.ok(s.ecology.fishLife.fish[0].bagUntil);
  await g.habitat('dimBag',undefined,'tank_long');assert.equal(g.getState().ecology.upkeep.dimmed,true);
  await g.habitat('releaseBag',0,'tank_long');assert.ok(g.getState().ecology.fishLife.fish[0].stress);
  await g.feed(undefined,'tank_long','small');
  assert.equal(g.getState().ecology.garden.food.remaining,7);
  f.at(24*12);
  s=g.getState();assert.ok(s.ecology.upkeep.levelPercent<100);assert.ok(s.ecology.garden.patches[0].canTrim);
  await g.habitat('trimPlant','rotala','tank_long');await g.habitat('plantCutting','frontLeft','tank_long');
  await g.habitat('topOff',undefined,'tank_long');assert.equal(g.getState().ecology.upkeep.levelPercent,100);
  const copy=fixture();copy.at(24*12);await copy.game.importSave(g.exportSave());
  assert.deepEqual(copy.game.getState().ecology,g.getState().ecology);
  assert.equal(g.getState().ecology.garden.patches.length,2);
});
test('1.6 ledger activates new ecology on update, retaining fish, active brood, wallet and old food history',async()=>{
  const f=fixture(),g=f.game;await g.deposit(900000);await g.buy('tank');await g.buy('guppy');await g.buy('guppy',undefined,undefined,undefined,undefined,'female');f.at(1);await g.feed();await g.startBreeding('guppy','tank');
  const old=JSON.parse(g.exportSave());old.version=6;old.events.find(e=>e.itemId==='tank').ecologyVersion=3;
  f.at(24*2);await g.importSave(JSON.stringify(old));
  const before=g.getState();assert.ok(before.needsEcologyStart);
  await Promise.all([g.startEcology(),g.startEcology()]);
  const after=g.getState();assert.equal(before.balance,after.balance);assert.deepEqual(before.fish,after.fish);
  assert.equal(after.ecology.breeding.stage,'pregnant');assert.deepEqual(after.ecology.breeding,before.ecology.breeding);
  assert.equal(after.ecology.garden.food.remaining,8);assert.equal(after.ecology.upkeep.levelPercent,100);
  assert.equal(after.ecology.fishLife.fish[0].scale,1);assert.equal(after.ecology.fishLife.fish[0].bagUntil,null);
  assert.equal(JSON.parse(g.exportSave()).events.filter(e=>e.type==='startEcology'&&e.ecologyVersion===5).length,1);
});
