import assert from 'node:assert/strict';
import test from 'node:test';
import {startGarden,plantArrived,advanceGarden,applyGardenAction,consumeFood,gardenView,FOOD_JARS} from '../src/garden-life.js';
import {servePortion} from '../src/husbandry.js';

const DAY=86_400_000;
function room(plants=[],time=0) {
  const tank={id:'tank',plants:[...plants],fish:['neon'],filters:{},filterId:null,
    environment:{cursor:time,water:{},husbandry:{lightHours:8,leftovers:0,fullness:0,fullnessAt:time}}};
  startGarden(tank,time);return tank;
}
function step(tank,time) {
  const env=tank.environment,dt=(time-env.cursor)/3_600_000;
  advanceGarden(tank,time);
  env.husbandry.leftovers=Math.max(0,env.husbandry.leftovers-dt*4);
  env.cursor=time;
}

test('dense stems shade their lower leaves; cut Rotala roots in a separately chosen corner',()=>{
  const t=room(['rotala','bacopa','ludwigia','amazon_sword','anubias']);
  assert.throws(()=>applyGardenAction(t,'trimPlant','rotala',0),/đủ dày/);
  step(t,19*DAY);
  const before=gardenView(t);
  assert.ok(before.shade>60&&before.patches[0].lowerLeaves<70);
  applyGardenAction(t,'trimPlant','rotala',19*DAY);
  assert.ok(gardenView(t).shade<before.shade);
  applyGardenAction(t,'plantCutting','frontRight',19*DAY);
  assert.equal(t.plants.length,5);
  const next=gardenView(t);
  assert.equal(next.patches.at(-1).corner,'frontRight');
  assert.deepEqual([next.cuttings,next.patches.at(-1).growth],[0,16]);
  assert.throws(()=>applyGardenAction(t,'plantCutting','frontRight',19*DAY));
  step(t,23*DAY);
  assert.ok(gardenView(t).patches.at(-1).growth>16);
});

test('hitchhiking clutches can be removed, otherwise hatch; decaying food then supports more eggs',()=>{
  let live;
  for(let day=0;day<15;day++) {
    const t=room([],day*DAY);
    t.plants.push('rotala');plantArrived(t,'rotala',day*DAY);
    if(gardenView(t).eggs){live=t;break;}
  }
  assert.ok(live);
  const clean=structuredClone(live),origin=live.environment.cursor;
  applyGardenAction(clean,'removeEggs',undefined,origin);
  step(clean,origin+8*DAY);assert.equal(gardenView(clean).snails,0);
  step(live,origin+5*DAY);assert.equal(gardenView(live).snails,3);
  const skimmed=structuredClone(live);
  live.environment.husbandry.leftovers=45;
  step(live,origin+6*DAY);step(skimmed,origin+6*DAY);
  assert.ok(gardenView(live).eggs>gardenView(skimmed).eggs);
  applyGardenAction(live,'pickSnails',undefined,origin+6*DAY);
  assert.equal(gardenView(live).snails,0);
  assert.ok(gardenView(live).eggs>0);
});

test('jars age only after opening, carry accumulated wear across storage changes and cost units by portion',()=>{
  const t=room();
  step(t,100*DAY);assert.equal(gardenView(t).food.freshness,100);
  assert.equal(consumeFood(t,'normal',100*DAY),1);
  assert.equal(gardenView(t).food.remaining,6);
  step(t,115*DAY);
  applyGardenAction(t,'storeFood','warm',115*DAY);
  step(t,125*DAY);
  assert.equal(gardenView(t).food.freshness,50);
  const strength=consumeFood(t,'large',125*DAY);
  assert.ok(strength<1);
  servePortion(t,'normal',125*DAY,strength);
  assert.ok(t.environment.husbandry.fullness<55);
  assert.equal(gardenView(t).food.remaining,3);
  step(t,140*DAY);
  assert.throws(()=>consumeFood(t,'small',140*DAY),/hỏng/);
  assert.ok(gardenView(t).food.canBuy);
  applyGardenAction(t,'buyFood','large',140*DAY);
  assert.equal(gardenView(t).food.openedAt,null);
  assert.equal(gardenView(t).food.remaining,FOOD_JARS.large.units);
  assert.ok(FOOD_JARS.large.price/FOOD_JARS.large.units<FOOD_JARS.small.price/FOOD_JARS.small.units);
});

test('offline garden advances match segmented advances and reach a bounded long-term state',()=>{
  const a=room(['rotala','java_moss','anubias']);
  a.environment.husbandry.leftovers=77;
  a.garden.snails=3;
  const b=structuredClone(a);
  step(a,4000*DAY);
  for(let hour=1;hour<=24*100;hour++)step(b,hour*DAY/24);
  step(b,4000*DAY);
  assert.deepEqual(gardenView(a),gardenView(b));
  assert.ok(a.garden.patches.every(p=>p.growth<=100&&p.lowerLeaves>=16));
});
