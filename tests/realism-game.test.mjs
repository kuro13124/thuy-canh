import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
import {communityPlan} from '../src/community-plan.js';

const DAY=86_400_000, morning=Date.parse('2026-12-02T02:00:00Z');
function fixture() {
  const values=new Map();let time=morning;
  const game=createGameStore({storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},
    now:()=>new Date(time),eventTarget:null,indexedDB:null,locks:null});
  return {game,setDay:day=>{time=morning+day*DAY;}};
}

test('a v8 lamp-equipped tank starts new chemistry on upgrade, preserving the old balance and established plants',async()=>{
  const f=fixture(),g=f.game;await g.deposit(600000);await g.buy('tank');await g.buy('anubias');await g.buy('lamp_bar');await g.changeLamp('level',50,'tank','lamp_bar');
  const old=JSON.parse(g.exportSave());old.version=8;old.events.find(e=>e.itemId==='tank').ecologyVersion=4;
  f.setDay(12);await g.importSave(JSON.stringify(old));
  const before=g.getState();assert.equal(before.ecology.minerals,undefined);
  await Promise.all([g.startEcology(),g.startEcology()]);
  const after=g.getState();assert.equal(after.balance,before.balance);assert.deepEqual(after.ecology.lighting,before.ecology.lighting);
  assert.deepEqual(after.plants,before.plants);
  const garden=after.ecology.garden,legacyPatches=garden.patches.map(({placement,...patch})=>patch);
  assert.deepEqual({...garden,patches:legacyPatches},before.ecology.garden);
  assert.equal(after.ecology.minerals.gh,8);assert.equal(after.ecology.plantHabitat.patches[0].establishDays,0);
  assert.equal(JSON.parse(g.exportSave()).events.filter(e=>e.type==='startEcology'&&e.ecologyVersion===5).length,1);
  const forged=JSON.parse(g.exportSave());forged.version=8;
  await assert.rejects(g.importSave(JSON.stringify(forged)));
});

test('water measurements compare two actual states at one time, remain per tank and survive restore',async()=>{
  const f=fixture(),g=f.game;await g.deposit(1000000);await g.buy('tank');
  await g.habitat('takeWaterSample',undefined,'tank','baseline');
  await g.habitat('takeWaterSample',undefined,'tank','baseline');
  await assert.rejects(g.habitat('takeWaterSample',undefined,'tank'));
  await g.habitat('setWaterSource','hard','tank');
  assert.equal(g.getState().ecology.minerals.gh,8);
  await g.changeWater('tank');
  await g.habitat('takeWaterSample',undefined,'tank');
  assert.deepEqual(g.getState().ecology.waterSamples.map(s=>s.gh),[10,8]);
  for(let day=1;day<=8;day++){f.setDay(day);await g.habitat('takeWaterSample',undefined,'tank');}
  assert.equal(g.getState().ecology.waterSamples.length,8);
  await g.buy('tank_long');assert.deepEqual(g.getState().ecology.waterSamples,[]);
  const copy=fixture();copy.setDay(8);await copy.game.importSave(g.exportSave());await copy.game.selectTank('tank');
  assert.deepEqual(copy.game.getState().ecology.waterSamples,g.getState().tanks.tank.waterSamples);
  assert.equal(copy.game.getState().balance,440000);
});

test('quarantined fish can join another owned tank after care, with destination validated on replay',async()=>{
  const f=fixture(),g=f.game;await g.deposit(1300000);await g.buy('tank_long');await g.buy('tank');
  await g.habitat('fitQuarantine',undefined,'tank');await g.buy('clown_loach','shop-isolation','tank',undefined,undefined,undefined,true,true);
  assert.deepEqual(g.getState().fish,[]);const token=g.getState().ecology.welfare.quarantine.token;
  await g.habitat('observeQuarantine',token,'tank');
  await assert.rejects(g.habitat('releaseQuarantineTo',{to:'tank_long',token},'tank'));
  f.setDay(28);
  for(const action of ['waterQuarantine','feedQuarantine','observeQuarantine'])await g.habitat(action,token,'tank');
  await assert.rejects(g.habitat('releaseQuarantine',token,'tank'));
  const value={to:'tank_long',token};
  await g.habitat('releaseQuarantineTo',value,'tank','join-long');
  await g.habitat('releaseQuarantineTo',value,'tank','join-long');
  assert.equal(g.getState().ecology.welfare.quarantine,null);
  assert.deepEqual(g.getState().tanks.tank_long.fish,['clown_loach']);
  const record=JSON.parse(g.exportSave());record.events.at(-1).value.to='tank_bow';
  await assert.rejects(g.importSave(JSON.stringify(record)));
});

test('community plan identifies incompatible temperatures and adult space regardless of filter',()=>{
  const mixed=communityPlan('tank',['discus','goldfish']);
  assert.deepEqual([mixed.warmest,mixed.coldest,mixed.min,mixed.max],['discus','goldfish',27,24]);
  assert.ok(mixed.tooLarge.includes('discus'));
  const pair=communityPlan('tank_bow',['guppy','swordtail']);
  assert.deepEqual([pair.min,pair.max,pair.tooLarge],[22,28,[]]);
});
