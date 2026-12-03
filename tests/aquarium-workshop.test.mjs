import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';

const hour=3_600_000;
function fixture(){
  let now=Date.parse('2026-12-04T10:00:00Z');
  const memory=new Map(),options={edition:'studio',now:()=>now,eventTarget:null,indexedDB:null,locks:null,
    storage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)}};
  const game=createGameStore(options),id='tank_clear60';
  const buy=async(item,opts,position)=>{await game.buy(item);await game.placeFromInventory(item,item===id?id:game.getState().activeTankId,position,opts);};
  return {game,buy,id,wait(hours){now+=hours*hour;},reopen:()=>createGameStore(options)};
}
test('studio tank variants and individual filter settings survive ledger replay',async()=>{
  const {game:g,buy,id,reopen}=fixture();
  await buy(id);
  await buy('sump');
  const care=(action,value)=>g.habitat(action,value,id);
  await care('setPumpSpec',{type:'DC',turnover:6,speed:75});
  await care('setPipePart',{part:'valve',mm:27,open:50});
  const water=()=>g.getState().ecology.water;
  assert.equal(water().turnover,2.1);
  await care('setMediaPack',['wool','lava','jmat','ceramic']);
  assert.ok(g.getState().ecology.workshop.media.denit>0);
  await care('switchSupplyPower',false);
  assert.equal(water().flowPercent,0);
  await care('switchSupplyPower',true);
  assert.equal(water().turnover,2.1);
  await assert.rejects(care('setPipePart',{part:'valve',mm:15,open:50}));
  await assert.rejects(care('setMediaPack',Array(9).fill('wool')));
  assert.deepEqual(reopen().getState().tanks[id].workshop,g.getState().tanks[id].workshop);
});

test('climate affects fish appetite and a chiller corrects a hot tank while preserving its fish',async()=>{
  const {game:g,buy,id,wait}=fixture();
  await buy(id);
  await buy('goldfish',{inBag:false});
  await buy('supply_diet_fine');
  await g.habitat('setRoomClimate','summer',id);
  wait(30);
  assert.equal(g.getState().ecology.upkeep.temperature,31);
  assert.ok(g.getState().ecology.workshop.warnings[0].stress>0);
  await g.feedSpoons(1,id);
  const underHeat=g.getState().ecology.husbandry.eatenSpoons;
  assert.ok(underHeat>0&&underHeat<.5);
  await buy('supply_chiller');
  wait(72);
  assert.equal(g.getState().ecology.upkeep.temperature,23);
  assert.equal(g.getState().fish[0],'goldfish');
  await buy('supply_diet_growth');
  assert.equal(g.getState().ecology.garden.food.remaining,12);
  await g.habitat('setDiet','fine',id);
  assert.equal(g.getState().ecology.garden.food.remaining,11);
  await g.feedSpoons(1,id);
  assert.ok(g.getState().ecology.husbandry.eatenSpoons>underHeat);
});

test('emergent plants and CO₂ with soil are installed independently of the optional play style',async()=>{
  const {game:g,buy,id}=fixture();
  await buy(id);
  await g.habitat('setApproach','plants',id);
  await buy('sand_pale',{coverage:'full'});
  await buy('rotala',{}, {x:.25,z:.4});
  await buy('supply_soil');
  await buy('supply_co2');
  await g.habitat('setEmergent',{key:'rotala',enabled:true},id);
  const state=g.getState();
  assert.equal(state.ecology.workshop.soilDays,45);
  assert.equal(state.ecology.workshop.co2,true);
  assert.equal(state.ecology.garden.patches[0].placement,'emergent');
  assert.equal(state.ecology.workshop.uptake,2);
});
