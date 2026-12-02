import test from 'node:test';
import assert from 'node:assert/strict';
import {startGarden,advanceGarden,plantArrived,gardenView,applyGardenAction} from '../src/garden-life.js';
import {startPlantHabitat,applyPlantHabitatAction as act,plantHabitatView as view} from '../src/plant-habitat.js';
import {buyLamp,setLampPower} from '../src/lighting.js';
import {plantingPanel} from '../src/planting-panel.js';

const DAY=86_400_000;
function room(plants=[],activate=true){
  const tank={id:'tank',plants:[...plants],environment:{cursor:0,husbandry:{lightHours:8,leftovers:0}}};
  startGarden(tank,0);
  if(activate)startPlantHabitat(tank,0);
  return tank;
}
function step(tank,t){
  advanceGarden(tank,t);tank.environment.cursor=t;
}
const clump=(tank,id)=>tank.garden.patches.find(p=>p.key===id);

test('burying an epiphyte damages existing biomass and leaves; exposing the rhizome reverses the loss',()=>{
  const tank=room(['anubias','java_moss']);
  act(tank,'buryBase','anubias',0);step(tank,5*DAY);
  const damaged=clump(tank,'anubias');
  assert.ok(damaged.growth<25&&damaged.lowerLeaves<75);
  assert.equal(view(tank).patches[0].condition,'rhizome-rot');
  assert.throws(()=>act(tank,'buryBase','java_moss',5*DAY));
  act(tank,'plantInGravel','anubias',5*DAY);
  step(tank,19*DAY);assert.ok(damaged.growth>30&&damaged.lowerLeaves>85);
  assert.equal(view(tank).patches[0].condition,'established');
  assert.throws(()=>act(tank,'insertRootTab','anubias',19*DAY));
  assert.throws(()=>act(tank,'plantInGravel','anubias',19*DAY));
});

test('root tabs target rooted patches in substrate, expire and only affect time after application',()=>{
  const plain=room(['amazon_sword','anubias','rotala']),late=structuredClone(plain),full=structuredClone(plain);
  act(full,'insertRootTab','amazon_sword',0);
  step(late,DAY-.001*DAY);act(late,'insertRootTab','amazon_sword',late.environment.cursor);
  for(const t of [plain,late,full])step(t,DAY);
  const growth=t=>clump(t,'amazon_sword').growth;
  assert.ok(growth(full)>growth(late)&&growth(late)-growth(plain)<.01);
  assert.equal(clump(full,'anubias').growth,clump(plain,'anubias').growth);
  assert.equal(view(full).patches[0].rootTabDays,29);
  assert.throws(()=>act(full,'insertRootTab','amazon_sword',DAY));
  act(full,'anchorPlant','rotala',DAY);assert.throws(()=>act(full,'insertRootTab','rotala',DAY));
  step(full,30*DAY);assert.ok(view(full).patches[0].canTab);
  act(full,'insertRootTab','amazon_sword',30*DAY);assert.equal(view(full).patches[0].rootTabDays,30);
  assert.throws(()=>act(full,'insertRootTab','not-in-tank',30*DAY));
});

test('established imports keep their original leaves; fresh Cryptocoryne melts and grows back without replanting',()=>{
  const old=room(['cryptocoryne'],false);
  step(old,3.5*DAY);
  const before=structuredClone(clump(old,'cryptocoryne'));
  startPlantHabitat(old,3.5*DAY);
  assert.equal(view(old).patches[0].condition,'established');assert.equal(before.growth,clump(old,'cryptocoryne').growth);
  assert.deepEqual(before.lowerLeaves,clump(old,'cryptocoryne').lowerLeaves);
  assert.equal(clump(old,'cryptocoryne').bed.growthDays,.5);
  const fresh=room();
  fresh.plants.push('cryptocoryne');plantArrived(fresh,'cryptocoryne',0);
  assert.equal(view(fresh).patches[0].condition,'melting');
  step(fresh,4*DAY);const early=clump(fresh,'cryptocoryne');
  assert.ok(early.growth<30&&early.lowerLeaves<85);assert.equal(view(fresh).patches[0].condition,'settling');
  step(fresh,24*DAY);assert.ok(early.growth>45&&early.lowerLeaves>=85);
  act(fresh,'anchorPlant','cryptocoryne',24*DAY);assert.equal(view(fresh).patches[0].condition,'roots-exposed');
});

test('rooted Vallisneria forms daughters in light; a chosen corner is shared safely with stem cuttings',()=>{
  const t=room(['vallisneria','rotala']);
  const dark=structuredClone(t);buyLamp(dark,'lamp_bar');setLampPower(dark,false);
  step(t,24*DAY);step(dark,24*DAY);
  assert.equal(view(dark).runnerReady,false);
  assert.equal(view(t).runnerReady,true);
  act(t,'separateRunner','frontLeft',24*DAY);
  assert.equal(clump(t,'vallisneria-frontLeft').growth,16);
  assert.equal(view(t).freeCorners.includes('frontLeft'),false);
  assert.equal(view(t).runnerReady,false);
  assert.throws(()=>act(t,'separateRunner','backRight',24*DAY));
  applyGardenAction(t,'trimPlant','rotala',24*DAY);
  assert.throws(()=>applyGardenAction(t,'plantCutting','frontLeft',24*DAY));
  applyGardenAction(t,'plantCutting','backRight',24*DAY);
  assert.ok(clump(t,'rotala-backRight').bed);
});

test('long offline plant development matches frequent visits across establishment, tab expiry and leaf loss',()=>{
  const a=room(['vallisneria','anubias','amazon_sword']);
  a.plants.push('cryptocoryne');plantArrived(a,'cryptocoryne',0);
  act(a,'insertRootTab','amazon_sword',0);act(a,'buryBase','anubias',0);
  const b=structuredClone(a);
  const final=4000.5*DAY;
  step(a,final);
  for(let h=1;h<=24*80;h++)step(b,h*DAY/24);
  step(b,final);
  assert.deepEqual(view(a),view(b));assert.deepEqual(gardenView(a),gardenView(b));
  assert.equal(clump(a,'anubias').growth,8);
  const html=plantingPanel({plantHabitat:view(a)},{group:(s,b)=>s+b,button:(a,l,v)=>a+' '+l+' '+v});
  assert.match(html,/Thân rễ bị lấp/);assert.match(html,/separateRunner/);
});

test('a short blackout is tolerated, sustained darkness depletes foliage and relighting permits recovery',()=>{
  const t=room(['java_fern']);buyLamp(t,'lamp_bar');setLampPower(t,false);
  step(t,2*DAY);assert.equal(clump(t,'java_fern').growth,38);
  step(t,20*DAY);const low=clump(t,'java_fern').growth;
  assert.ok(low<20);assert.equal(view(t).patches[0].condition,'light-starved');
  setLampPower(t,true);step(t,34*DAY);
  assert.ok(clump(t,'java_fern').growth>low+10);
  assert.equal(view(t).patches[0].condition,'established');
});
