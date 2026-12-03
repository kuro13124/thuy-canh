import test from 'node:test';
import assert from 'node:assert/strict';
import {startTankEcology,advanceTankEcology} from '../src/ecology.js';
import {changeTankWater,waterView} from '../src/water.js';
import {applyWaterUpkeep,lightTransmissionAt,startWaterUpkeep,upkeepCosts,waterUpkeepView} from '../src/water-upkeep.js';
import {startMineralWater} from '../src/mineral-water.js';
import {createGameStore} from '../src/game.js';

const hour=3_600_000,day=24*hour;
const start=Date.parse('2026-05-12T08:00:00+07:00');
const close=(x,y)=>assert.ok(Math.abs(x-y)<.00001,`${x} != ${y}`);
function tank(stock=[],plants=[],filterId=null) {
  const result={id:'tank',fish:[...stock],plants:[...plants],filters:filterId?{[filterId]:1}:{},filterId,lastFedAt:null};
  startTankEcology(result,start,true,3);startWaterUpkeep(result);
  return result;
}

test('evaporation retains nitrogen; top-off restores the mark while a water change exports dissolved nitrogen',()=>{
  const t=tank();t.environment.water.nitrate=48;
  advanceTankEcology(t,start+10*day);
  assert.ok(waterUpkeepView(t).levelPercent<90);
  assert.ok(waterView(t).nitrate>48);
  close(t.environment.water.nitrate,48);
  const wet=structuredClone(t);
  applyWaterUpkeep(wet,'topOff');
  assert.equal(waterUpkeepView(wet).levelPercent,100);
  assert.equal(waterView(wet).nitrate,48);
  assert.throws(()=>applyWaterUpkeep(wet,'topOff'));
  changeTankWater(t,start+10*day);close(t.environment.water.nitrate,36);
  applyWaterUpkeep(t,'topOff');assert.equal(waterView(t).nitrate,36);
});

test('a measured pour raises the level by only the selected quantity and retains existing solutes',()=>{
  const t=tank();
  t.upkeep.level=80;
  startMineralWater(t);
  const w=t.environment.water;
  w.nitrate=40;
  const startView=waterUpkeepView(t);
  applyWaterUpkeep(t,'addWaterLitres',{litres:2.5,source:'ro'});
  const view=waterUpkeepView(t);
  close(view.currentLitres,startView.currentLitres+2.5);
  close(w.nitrate,40);
  close(t.minerals.khMass,4);
  assert.equal(view.lastPour.spilled,0);
});

test('overflow mixes with existing water, transfers source minerals, and is safe to split across pours',()=>{
  const t=tank();
  t.upkeep.level=80;
  startMineralWater(t);
  applyWaterUpkeep(t,'setWaterSource','hard');
  t.environment.water.nitrate=36;
  const split=structuredClone(t),capacity=waterUpkeepView(t).capacityLitres;
  applyWaterUpkeep(t,'addWaterLitres',{litres:capacity*1.2,source:'source'});
  close(waterUpkeepView(t).lastPour.spilled,capacity);
  assert.equal(t.upkeep.level,100);
  close(t.environment.water.nitrate,36/Math.E);
  close(t.minerals.ghMass,(8*.8+16*.2)/Math.E+16*(1-1/Math.E));
  for(let i=0;i<2;i++)applyWaterUpkeep(split,'addWaterLitres',{litres:capacity*.6,source:'source'});
  close(split.minerals.ghMass,t.minerals.ghMass);
  close(split.environment.water.nitrate,t.environment.water.nitrate);
});

test('selected litres persist on the right tank and invalid amounts leave its save intact',async()=>{
  const memory=new Map(),use=()=>createGameStore({edition:'studio',now:()=>start,eventTarget:null,indexedDB:null,locks:null,
    storage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)}});
  const game=use();
  await game.buy('tank');
  await game.placeFromInventory('tank','tank');
  await game.habitat('addWaterLitres',{litres:120.125,source:'ro'},'tank','pour-id');
  const view=use().getState().ecology.upkeep;
  assert.equal(view.lastPour.litres,120.125);
  assert.equal(view.lastPour.spilled,120.125);
  for(const litres of [-1,0,'1 lít',Infinity,NaN]){
    await assert.rejects(game.habitat('addWaterLitres',{litres,source:'ro'},'tank'));
  }
  assert.deepEqual(use().getState().ecology.upkeep,view);
});

test('a working skimmer exports slick, dirty covers dim the lamp, and replacing a stone leaves the pump installed',()=>{
  const t=tank(['molly','guppy'],['rotala'],'hangon');
  applyWaterUpkeep(t,'fitAirPump');
  assert.equal(waterUpkeepView(t).bubblePercent,100);
  const projected=lightTransmissionAt(t,start+12*day);
  advanceTankEcology(t,start+12*day);
  close(projected,lightTransmissionAt(t,t.environment.cursor));
  const worn=waterUpkeepView(t);
  assert.ok(worn.filmPercent>12&&worn.lightTransmission<92&&worn.bubblePercent<90);
  applyWaterUpkeep(t,'switchAirPump',false);
  advanceTankEcology(t,start+14*day);
  assert.equal(waterUpkeepView(t).stoneClogPercent,worn.stoneClogPercent);
  assert.equal(waterUpkeepView(t).bubblePercent,0);
  applyWaterUpkeep(t,'replaceStone');assert.ok(upkeepCosts.replaceStone<upkeepCosts.fitAirPump);
  applyWaterUpkeep(t,'switchAirPump',true);assert.equal(waterUpkeepView(t).bubblePercent,100);
  assert.throws(()=>applyWaterUpkeep(t,'fitAirPump'));assert.throws(()=>applyWaterUpkeep(t,'replaceStone'));
  applyWaterUpkeep(t,'fitSkimmer');applyWaterUpkeep(t,'wipeCover');
  assert.equal(waterUpkeepView(t).lightTransmission,100);
  advanceTankEcology(t,start+17*day);assert.equal(waterUpkeepView(t).filmPercent,0);
  applyWaterUpkeep(t,'switchSkimmer',false);
  advanceTankEcology(t,start+19*day);assert.ok(waterUpkeepView(t).filmPercent>0);
  applyWaterUpkeep(t,'skimFilm');assert.equal(waterUpkeepView(t).filmPercent,0);
});

test('heater moves gradually; warm tanks, darkness and decaying food reduce oxygen; aeration helps',()=>{
  const base=tank(['goldfish','goldfish','molly'],Array(5).fill('anubias'));
  const warm=structuredClone(base),aerated=structuredClone(base),fed=structuredClone(base);
  for(const t of [warm,aerated]){
    applyWaterUpkeep(t,'fitHeater');applyWaterUpkeep(t,'setHeater',29);
    assert.equal(waterUpkeepView(t).temperature,22);
    assert.throws(()=>applyWaterUpkeep(t,'setHeater',99));
  }
  applyWaterUpkeep(aerated,'fitAirPump');fed.environment.husbandry.leftovers=90;
  for(const t of [base,warm,aerated,fed])advanceTankEcology(t,start+7*hour);
  assert.ok(waterView(warm).oxygen<waterView(base).oxygen);
  assert.ok(waterView(aerated).oxygen>waterView(warm).oxygen);
  assert.ok(waterView(fed).oxygen<waterView(base).oxygen);
  assert.equal(waterUpkeepView(warm).temperature,27.6);
  const afternoon=waterView(base).oxygen;
  advanceTankEcology(base,start+23*hour);assert.ok(waterView(base).oxygen<afternoon);
  applyWaterUpkeep(warm,'setHeater',null);
  advanceTankEcology(warm,start+24*hour);assert.equal(waterUpkeepView(warm).temperature,22);
});

test('multi-year unattended upkeep matches irregular visits through heat, filter, lamp and wear boundaries',()=>{
  const a=tank(['goldfish','platy','molly'],['anubias','rotala'],'hangon');
  a.environment.husbandry.leftovers=82;
  applyWaterUpkeep(a,'fitAirPump');applyWaterUpkeep(a,'fitHeater');
  applyWaterUpkeep(a,'setHeater',29);
  const b=structuredClone(a);
  let elapsed=0;
  for(const [span,action,arg] of [[16*day,'fitSkimmer'],[60*day,'setHeater',null],[3600*day,'wipeCover']]){
    while(elapsed<span){
      elapsed=Math.min(span,elapsed+(span>100*day?32.7*day:6.73*hour));
      advanceTankEcology(b,start+elapsed);
    }
    advanceTankEcology(a,start+elapsed);
    for(const k of ['ammonia','nitrite','nitrate','oxygen'])close(a.environment.water[k],b.environment.water[k]);
    for(const k of ['level','film','coverScale','stoneWear','temperature'])close(a.upkeep[k],b.upkeep[k]);
    close(a.environment.algae,b.environment.algae);
    for(const t of [a,b])applyWaterUpkeep(t,action,arg);
  }
});
