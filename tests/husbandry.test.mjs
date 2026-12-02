import test from 'node:test';
import assert from 'node:assert/strict';
import {startHusbandry,setLightHours,servePortion,skimLeftovers,husbandryView} from '../src/husbandry.js';
import {startTankWater,ageTankWater} from '../src/water.js';

const hour=3_600_000;
const morning=Date.parse('2026-05-11T08:00:00+07:00');
function tank(time=morning) {
  const t={id:'tank',fish:['guppy','guppy'],filterId:null,filters:{},plants:[],lastFedAt:null,
    environment:{cursor:time,waste:0,algae:0}};
  startTankWater(t);startHusbandry(t);
  return t;
}
const advance=(t,time)=>ageTankWater(t,time,1.2,false);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('lamp uses Vietnam local time and longer hours grow more algae across day and night boundaries',()=>{
  const t=tank(),extended=tank();
  assert.equal(husbandryView(t,morning-1).lightOn,false);
  assert.equal(husbandryView(t,morning).lightOn,true);
  assert.equal(husbandryView(t,morning+8*hour).lightOn,false);
  assert.throws(()=>setLightHours(t,24),/lịch đèn/);
  setLightHours(extended,14);
  advance(t,morning+8*hour);const film=t.environment.algae;
  advance(t,morning+24*hour);near(t.environment.algae,film);
  advance(extended,morning+24*hour);
  assert.ok(extended.environment.algae>film*1.5);
});

test('an oversized or closely spaced meal leaves food; removal before decay spares water and substrate',()=>{
  const normal=tank(),large=tank();
  servePortion(normal,'normal',morning);servePortion(large,'large',morning);
  assert.equal(husbandryView(normal).canSkim,false);
  assert.ok(husbandryView(large).leftovers>0);
  assert.throws(()=>servePortion(large,'unlimited',morning),/Khẩu phần/);
  const clean=structuredClone(large);skimLeftovers(clean);
  const instant=morning+4*hour;
  advance(clean,instant);advance(large,instant);
  assert.ok(large.environment.water.ammonia>clean.environment.water.ammonia);
  assert.ok(large.environment.waste>clean.environment.waste);
  assert.ok(husbandryView(large).leftovers>0);
  servePortion(normal,'normal',instant);
  assert.ok(husbandryView(normal,instant).canSkim);
  const stocked=tank();stocked.fish=[];
  assert.throws(()=>servePortion(stocked,'small',morning),/đang trống/);
  stocked.breeding={brood:{count:2}};
  assert.doesNotThrow(()=>servePortion(stocked,'small',morning));
});

test('changing the timer halfway through a day affects only future exposure and integrals are cadence-independent',()=>{
  const chunky=tank(),small=tank();
  for(const t of [chunky,small]){servePortion(t,'large',morning);setLightHours(t,10);}
  const breakAt=morning+6.3*hour, end=morning+51.3*hour;
  for(const t of [chunky,small]){advance(t,breakAt);setLightHours(t,14);}
  for(let n=1;breakAt+n*.297*hour<end;n++)advance(small,breakAt+n*.297*hour);
  advance(small,end);advance(chunky,end);
  near(chunky.environment.algae,small.environment.algae);
  near(chunky.environment.waste,small.environment.waste);
  near(chunky.environment.water.ammonia,small.environment.water.ammonia);
  assert.equal(husbandryView(chunky).leftovers,0);
  advance(chunky,morning+24*hour*3650);
  assert.equal(chunky.environment.algae,100);
});
