import test from 'node:test';
import assert from 'node:assert/strict';
import {startTankEcology,advanceTankEcology} from '../src/ecology.js';
import {changeTankWater,waterView} from '../src/water.js';
import {applyWaterUpkeep} from '../src/water-upkeep.js';
import {startMineralWater,mineralWaterView,bufferSupport} from '../src/mineral-water.js';

const hour=3600000,start=Date.UTC(2026,11,2,1); // 08:00 in Viet Nam
function setup({fish=['guppy'],plants=[],minerals=true}={}) {
  const tank={id:'tank_long',fish,plants,filterId:'hangon',filters:{hangon:1},lastFedAt:null};
  startTankEcology(tank,start,true,4);
  if(minerals)startMineralWater(tank);
  return tank;
}
function near(actual,expected,tolerance=1e-6) {
  assert.ok(Math.abs(actual-expected)<tolerance,`${actual} vs ${expected}`);
}

test('upgrading an evaporated tank initializes present concentrations and leaves its old history alone',()=>{
  const t=setup({minerals:false});
  advanceTankEcology(t,start+100*hour);
  const prior=structuredClone(t);
  assert.equal(mineralWaterView(t),null);
  assert.throws(()=>applyWaterUpkeep(t,'setWaterSource','hard'));
  assert.throws(()=>applyWaterUpkeep(t,'topOffSource'));
  startMineralWater(t);
  const view=mineralWaterView(t);
  assert.equal(view.gh,8);assert.equal(view.kh,5);
  assert.deepEqual(t.environment,prior.environment);assert.deepEqual(t.upkeep,prior.upkeep);
  applyWaterUpkeep(t,'setWaterSource','soft');startMineralWater(t);
  assert.equal(mineralWaterView(t).source,'soft');
});

test('RO restores evaporated volume; mineral top-ups add solute, while a quarter change removes and replaces solute at the current level',()=>{
  const t=setup(),other=structuredClone(t);
  t.upkeep.level=80;other.upkeep.level=80;
  assert.equal(mineralWaterView(t).gh,10);
  applyWaterUpkeep(t,'setWaterSource','hard');
  assert.equal(mineralWaterView(t).gh,10);
  applyWaterUpkeep(t,'topOff');assert.equal(mineralWaterView(t).gh,8);
  applyWaterUpkeep(other,'setWaterSource','hard');
  applyWaterUpkeep(other,'topOffSource');near(mineralWaterView(other).gh,11.2);
  t.upkeep.level=80;
  const w=t.environment.water;
  w.nitrate=40;
  changeTankWater(t,start);
  near(t.minerals.ghMass,8*.75+.8*.25*16);
  near(t.minerals.khMass,5*.75+.8*.25*10);
  assert.equal(t.upkeep.level,80);near(w.nitrate,30);
  assert.throws(()=>applyWaterUpkeep(t,'setWaterSource','__proto__'));
  assert.throws(()=>applyWaterUpkeep(other,'topOffSource'));
});

test('oxidation draws down alkalinity, a depleted buffer slows removal, and replacement restores it',()=>{
  const normal=setup({fish:[]});
  normal.environment.water.ammonia=18;
  waterView(normal);
  normal.environment.water.gear.hangon.bio=1;
  const poor=structuredClone(normal);poor.minerals.khMass=.01;
  const noFlow=structuredClone(normal);noFlow.environment.water.gear.hangon.on=false;
  for(const t of [normal,poor,noFlow])advanceTankEcology(t,start+12*hour);
  assert.ok(normal.minerals.khMass<5);assert.equal(noFlow.minerals.khMass,5);
  assert.equal(poor.minerals.khMass,0);assert.ok(bufferSupport(poor)<bufferSupport(normal));
  assert.ok(poor.environment.water.ammonia>normal.environment.water.ammonia);
  applyWaterUpkeep(poor,'setWaterSource','hard');changeTankWater(poor,start+12*hour);
  assert.equal(bufferSupport(poor),1);
});

test('splash leaves more visible deposits when regular water changes supply more minerals',()=>{
  const hard=setup(),soft=structuredClone(hard);
  for(const [tank,recipe] of [[hard,'hard'],[soft,'soft']]){
    applyWaterUpkeep(tank,'setWaterSource',recipe);
    changeTankWater(tank,start);
    advanceTankEcology(tank,start+30*24*hour);
  }
  assert.ok(hard.upkeep.coverScale>soft.upkeep.coverScale);
});

test('planted water loses CO₂ through daylight and accumulates it at night; pH and warmth alter the free NH₃ fraction',()=>{
  const t=setup({plants:['java_fern','rotala','anubias','java_moss','bacopa']});
  advanceTankEcology(t,start+7.9*hour);
  const lit=mineralWaterView(t);
  advanceTankEcology(t,start+24*hour);
  const dawn=mineralWaterView(t);
  assert.ok(dawn.co2>lit.co2);assert.ok(dawn.pH<lit.pH);
  t.environment.water.ammonia=20;
  const standard=mineralWaterView(t);
  t.upkeep.temperature=29;
  assert.ok(mineralWaterView(t).freeAmmoniaPercent>standard.freeAmmoniaPercent);
  t.minerals.khMass*=2;
  assert.ok(mineralWaterView(t).ammoniaRisk>standard.ammoniaRisk);
  t.minerals.ghMass=2;
  assert.deepEqual(mineralWaterView(t).hardnessIssues,[{id:'guppy',min:8,max:18}]);
});

test('carbon and buffer evolution remain independent of reopening cadence over long absences',()=>{
  const one=setup({fish:['molly','guppy','platy'],plants:['rotala','java_moss']});
  waterView(one);one.environment.water.gear.hangon.bio=.7;
  one.minerals.khMass=1.1;
  const split=structuredClone(one),days=4000;
  advanceTankEcology(one,start+days*24*hour);
  for(let offset=.25;offset<200;offset+=.25)advanceTankEcology(split,start+offset*hour);
  for(let offset=200;offset<days*24;offset+=113.3)advanceTankEcology(split,start+offset*hour);
  advanceTankEcology(split,start+days*24*hour);
  for(const key of ['co2','khMass','ghMass'])near(one.minerals[key],split.minerals[key]);
  assert.deepEqual(waterView(one),waterView(split));
  assert.deepEqual(mineralWaterView(one),mineralWaterView(split));
});
