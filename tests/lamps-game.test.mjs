import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';

function store() {
  const data=new Map();
  return createGameStore({storage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)},
    now:()=>new Date('2026-12-02T02:00:00Z'),eventTarget:null,indexedDB:null,locks:null});
}

test('lamp purchases, dimming and switches belong to each tank and survive restore',async()=>{
  const game=store(),state=()=>game.getState();
  await assert.rejects(game.buy('lamp_clip'));
  await game.deposit(200000);await game.buy('tank');
  await assert.rejects(game.buy('lamp_clip'));
  await game.deposit(800000);
  await game.buy('lamp_clip','first-lamp','tank');
  await game.buy('lamp_clip','first-lamp','tank');
  assert.equal(state().balance,765000);
  await assert.rejects(game.buy('lamp_clip'));
  await game.buy('lamp_bar',undefined,'tank');
  await game.changeLamp('level',50,'tank','lamp_bar');
  await game.changeLamp('power',false,'tank','lamp_bar');
  assert.equal(state().ecology.lighting.effectivePercent,0);
  await game.changeLamp('equip',null,'tank','lamp_bar','restore-basic');
  await game.changeLamp('equip',null,'tank','lamp_bar','restore-basic');
  assert.equal(state().ecology.lighting.active,null);
  assert.equal(state().ecology.husbandry.lightOn,true);
  await game.changeLamp('equip','lamp_bar','tank',null);
  assert.equal(state().ecology.lighting.level,50);
  assert.equal(state().ecology.lighting.on,false);
  await assert.rejects(game.changeLamp('power',true,'tank','lamp_clip'));
  await assert.rejects(game.changeLamp('level',25,'tank','lamp_bar'));
  await assert.rejects(game.changeLamp('equip','lamp_planted','tank','lamp_bar'));
  await game.buy('tank_long');
  assert.equal(state().ecology.lighting,null);
  await assert.rejects(game.changeLamp('power',true,'tank','lamp_bar'));
  await game.buy('lamp_planted',undefined,'tank_long');
  assert.deepEqual(state().ecology.lighting.owned,['lamp_planted']);
  assert.equal(state().balance,180000);
  const copy=store();await copy.importSave(game.exportSave());await copy.selectTank('tank');
  const lamp=copy.getState().ecology.lighting;
  assert.deepEqual(lamp.owned,['lamp_clip','lamp_bar']);
  assert.equal(lamp.level,50);assert.equal(lamp.on,false);
});

test('v7 histories retain the built-in lamp and reject inconsistent fixture records',async()=>{
  const game=store();
  await game.deposit(450000);await game.buy('tank');await game.setLight(10,'tank');
  const old=JSON.parse(game.exportSave());old.version=7;old.events.find(e=>e.itemId==='tank').ecologyVersion=4;
  const updated=store();await updated.importSave(JSON.stringify(old));
  assert.equal(updated.getState().balance,250000);
  assert.equal(updated.getState().ecology.lighting,null);
  assert.equal(updated.getState().ecology.husbandry.lightHours,10);
  await updated.buy('lamp_planted');await updated.changeLamp('level',25,'tank','lamp_planted');
  const saved=updated.exportSave();
  for(const mutate of [
    record=>record.version=7,
    record=>record.events.find(e=>e.itemId==='lamp_planted').amount=1,
    record=>record.events.at(-1).from='lamp_bar',
    record=>record.events.at(-1).value=20,
    record=>record.events.at(-1).tankId='tank_bow'
  ]){
    const record=JSON.parse(saved);mutate(record);
    await assert.rejects(updated.importSave(JSON.stringify(record)));
    assert.equal(updated.exportSave(),saved);
  }
});
