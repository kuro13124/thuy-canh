import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';

const start=Date.parse('2026-06-01T01:00:00Z'),day=86_400_000;
function fixture() {
  let clock=start;
  const records=new Map();
  const game=createGameStore({storage:{getItem:key=>records.get(key)??null,setItem:(key,v)=>records.set(key,v)},
    now:()=>new Date(clock),eventTarget:null,indexedDB:null,locks:null});
  return {game,on:days=>{clock=start+days*day;}};
}
const buyAdult=(g,id,sex)=>g.buy(id,undefined,undefined,undefined,undefined,sex,false);

test('v5 tanks activate husbandry once at current time without changing historic water, fish, or savings',async()=>{
  const f=fixture(),g=f.game;
  await g.deposit(1_000_000);
  await g.buy('tank');await g.buy('internal');await g.buy('matrix');
  await g.buy('guppy');await g.feed();await g.buy('guppy');
  const old=JSON.parse(g.exportSave());
  old.version=5;old.events.find(e=>e.itemId==='tank').ecologyVersion=2;
  f.on(23);
  const before=await g.importSave(JSON.stringify(old));
  assert.equal(before.needsEcologyStart,true);
  const unchanged=structuredClone(before.ecology.water);
  const after=await g.startEcology();
  assert.equal(after.needsEcologyStart,false);
  assert.deepEqual(after.ecology.water,unchanged);
  assert.equal(after.ecology.algae,before.ecology.algae);
  assert.equal(after.ecology.waste,before.ecology.waste);
  assert.equal(after.balance,before.balance);
  assert.equal(after.saved,before.saved);
  assert.deepEqual(after.ecology.breeding.sexes,['male','male']);
  assert.equal(after.ecology.breeding.stage,'idle');
  assert.equal(after.ecology.husbandry.lightHours,8);
  assert.equal(after.ecology.husbandry.leftovers,0);
  await g.startEcology();
  assert.equal(JSON.parse(g.exportSave()).events.filter(e=>e.type==='startEcology').length,1);
  await assert.rejects(g.startBreeding('guppy','tank'),/cá mái/);
  const direct=fixture();direct.on(23);
  await direct.game.importSave(JSON.stringify(old));
  assert.equal((await direct.game.setLight(10,'tank')).ecology.husbandry.lightHours,10);
});

test('sex follows the individual, births survive offline play, fry-only tanks can be fed and safe releases respect capacity',async()=>{
  const f=fixture(),g=f.game;
  await g.deposit(1_000_000);
  await g.buy('tank_long');await g.buy('tank');await g.buy('internal');
  await buyAdult(g,'guppy','male');await buyAdult(g,'guppy','female');
  const balance=g.getState().balance;
  await g.startBreeding('guppy','tank','pair');
  await g.startBreeding('guppy','tank','pair');
  assert.equal(g.getState().ecology.breeding.dueAt,start+28*day);
  await g.moveFish('guppy','tank_long','tank',undefined,undefined,'female');
  assert.equal(g.getState().ecology.breeding.stage,'idle');
  await g.selectTank('tank_long');
  assert.deepEqual(g.getState().ecology.breeding.sexes,['female']);
  assert.equal(g.getState().ecology.breeding.dueAt,start+28*day);
  await g.setNursery(true,'tank_long');
  f.on(28);
  assert.equal(g.getState().ecology.breeding.count,4);
  await g.moveFish('guppy','tank','tank_long',undefined,undefined,'female');
  assert.deepEqual(g.getState().fish,[]);
  assert.equal(g.getState().canFeed,true);
  await g.feed('fry-meal','tank_long','small');
  assert.equal(g.getState().ecology.husbandry.lastPortion,'small');
  await g.buy('hangon');
  await assert.rejects(g.primeCycle('tank_long'),/hồ trống/);
  await assert.rejects(g.releaseFry('tank_long'),/chưa đủ lớn/);
  const spentOnFilter=g.priceFor('hangon');
  f.on(112);assert.equal(g.getState().ecology.breeding.stage,'ready');
  await Promise.all([g.releaseFry('tank_long','release'),g.releaseFry('tank_long','release')]);
  assert.deepEqual(g.getState().fish,Array(4).fill('guppy'));
  assert.deepEqual(g.getState().ecology.breeding.sexes,['female','male','female','male']);
  assert.equal(g.getState().balance,balance-spentOnFilter);
  f.on(1120);
  assert.equal(g.getState().ecology.breeding.stage,'idle');
  const copy=fixture();copy.on(1120);
  await copy.game.importSave(g.exportSave());
  assert.deepEqual(copy.game.getState(),g.getState());
});

test('care actions require current tank and valid values, retries and rejected imports leave the ledger consistent',async()=>{
  const f=fixture(),g=f.game;
  await g.deposit(1_000_000);await g.buy('tank');
  await buyAdult(g,'platy','female');await buyAdult(g,'platy','male');
  await g.setLight(14,'tank','long-day');await g.setLight(14,'tank','long-day');
  assert.equal(g.getState().ecology.husbandry.lightEnd,22);
  await g.feed('dinner','tank','large');
  assert.ok(g.getState().ecology.husbandry.leftovers>0);
  await g.removeLeftovers('tank','net-food');await g.removeLeftovers('tank','net-food');
  assert.equal(g.getState().ecology.husbandry.leftovers,0);
  await g.startBreeding('platy','tank');await g.setNursery(true,'tank');
  await g.buy('tank_long');
  const stable=g.exportSave();
  await assert.rejects(g.setNursery(false,'tank'),/chọn lại hồ/);
  await assert.rejects(g.releaseFry('tank'),/chọn lại hồ/);
  await assert.rejects(g.setLight(24,'tank_long'),/lịch đèn/);
  await assert.rejects(buyAdult(g,'betta','female'),/Giới tính/);
  for(const [type,field,bad] of [['setLight','hours','14'],['setNursery','on',1],['feed','portion',['large']],['startBreeding','speciesId','goldfish']]){
    const invalid=JSON.parse(stable);invalid.events.find(e=>e.type===type)[field]=bad;
    await assert.rejects(g.importSave(JSON.stringify(invalid)),/không hợp lệ/);
  }
  for(const version of [3,4,5]){
    const invalid=JSON.parse(stable);invalid.version=version;
    await assert.rejects(g.importSave(JSON.stringify(invalid)),/không hợp lệ/);
  }
  assert.equal(g.exportSave(),stable);
});
