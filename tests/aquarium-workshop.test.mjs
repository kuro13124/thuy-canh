import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
import {filterChambers} from '../src/aquarium-workshop.js';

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

test('filter compartments retain empty slots and account for Matrix when saved, reopened and recovered',async()=>{
  const {game:g,buy,id,reopen}=fixture();
  await buy(id);
  await buy('canister');
  await g.habitat('setMediaPack',['wool'],id);
  await buy('matrix');
  const initial=['matrix','wool',null,null],next=['wool',null,'matrix','lava'];
  const slots=(store=g)=>filterChambers(store.getState().tanks[id],'canister',4);
  assert.deepEqual(slots(),initial);
  await assert.rejects(g.setFilterChambers(id,'canister',['matrix','matrix',null,null],initial),/Kho chưa đủ/);
  await g.setFilterChambers(id,'canister',next,initial);
  assert.deepEqual(slots(reopen()),next);
  assert.equal(g.getState().inventory.matrix,undefined);
  await assert.rejects(g.setFilterChambers(id,'canister',initial,initial),/đã thay đổi/);
  await g.buyStock('matrix',1);
  await g.placeFromInventory('matrix',id);
  assert.deepEqual(slots(),['wool','matrix','matrix','lava']);
  await g.recoverItem('canister',id);
  assert.equal(g.getState().inventory.matrix,2);
  await g.placeFromInventory('canister',id);
  assert.deepEqual(slots(reopen()),['wool',null,null,'lava']);
});

test('new mechanical and biological media affect their own filtration properties',async()=>{
  const {game:g,buy,id,reopen}=fixture();
  await buy(id);await buy('canister');
  const empty=Array(4).fill(null),mechanical=['sponge_coarse','sponge_fine','ceramic_prefilter',null];
  const biological=['bio_balls','sintered_glass','ceramic_block',null];
  const save=(slots,previous)=>g.setFilterChambers(id,'canister',slots,previous);
  await save(mechanical,empty);
  const screened=g.getState().ecology.workshop.media;
  await save(biological,mechanical);
  const grown=reopen().getState().ecology.workshop.media;
  assert.ok(screened.screen>grown.screen&&screened.bio<grown.bio);
  assert.deepEqual(filterChambers(reopen().getState().tanks[id],'canister',4),biological);
});

test('siphoning requires the reusable tool and removes sediment with tank water',async()=>{
  const {game:g,buy,id,wait,reopen}=fixture();
  await buy(id);
  await buy('goldfish',{inBag:false});
  await buy('supply_diet_fine');
  await g.feedSpoons(8,id);
  wait(.2);
  await g.habitat('addWaterLitres',{litres:100,source:'ro'},id);
  const before=g.getState().ecology;
  assert.ok(before.waste>0||before.husbandry.canSkim);
  await assert.rejects(g.siphon(id,10),/hút cặn/);
  await g.buyStock('supply_siphon',1);
  await g.siphon(id,10);
  await g.siphon(id,25);
  const after=reopen().getState();
  assert.equal(after.inventory.supply_siphon,1);
  assert.ok(after.ecology.waste<before.waste||!after.ecology.husbandry.canSkim);
  assert.equal(after.ecology.upkeep.levelPercent,67.5);
  await g.siphon(id,25);
  assert.equal(g.getState().ecology.upkeep.levelPercent,65);
  await assert.rejects(g.siphon(id,25),/châm nước/);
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
