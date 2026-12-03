import test from 'node:test';
import assert from 'node:assert/strict';
import {startTankEcology,advanceTankEcology} from '../src/ecology.js';
import {buyLamp,equipLamp,setLampLevel,setLampPower,setLampMode,lightingView} from '../src/lighting.js';
import {husbandryView,setLightHours} from '../src/husbandry.js';
import {gardenView} from '../src/garden-life.js';
import {addLifeFish} from '../src/fish-life.js';
import {setTankPump} from '../src/water.js';

const H=3600000;
const start=Date.parse('2026-12-02T08:00:00+07:00');
function tank(id='tank_long',version=4){
  const t={id,fish:['swordtail','neon','neon','neon','neon'],plants:['anubias','java_fern','rotala','ludwigia'],filters:{hangon:2},filterId:'hangon',lastFedAt:null};
  startTankEcology(t,start,true,version);
  return t;
}
const close=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
const age=(t,hours)=>advanceTankEcology(t,start+hours*H);

test('manual light crosses midnight and feeds the same overnight plant, algae and gas simulation as daytime light',()=>{
  const lit=tank('tank_long',5),dark=tank('tank_long',5);
  for(const t of [lit,dark]){
    buyLamp(t,'lamp_planted');
    setTankPump(t,false);
    age(t,13); // 21:00 in the tank's timer.
    assert.equal(lightingView(t).lit,false);
  }
  setLampMode(lit,'on');
  assert.equal(lightingView(lit).mode,'on');
  assert.equal(lightingView(lit).scheduledOn,false);
  assert.equal(husbandryView(lit).lightOn,true);
  setLightHours(lit,10);
  const stepped=structuredClone(lit);
  for(let n=13.25;n<=20;n+=.25)age(stepped,n);
  for(const t of [lit,dark])age(t,20); // 04:00 the following morning.
  assert.equal(lightingView(lit).lit,true);
  assert.equal(lightingView(dark).lit,false);
  assert.ok(lit.lighting.gardenDose>dark.lighting.gardenDose);
  assert.ok(lit.environment.algae>dark.environment.algae);
  assert.ok(lit.environment.water.oxygen>dark.environment.water.oxygen);
  assert.ok(lit.minerals.co2<dark.minerals.co2);
  close(lit.lighting.gardenDose,stepped.lighting.gardenDose);
  close(lit.environment.water.oxygen,stepped.environment.water.oxygen);
  close(lit.minerals.co2,stepped.minerals.co2);
  close(lit.environment.algae,stepped.environment.algae);
  setLampMode(lit,'timer');assert.equal(lightingView(lit).lit,false);
  age(lit,25);assert.equal(lightingView(lit).lit,true);
  setLampMode(lit,'off');assert.equal(husbandryView(lit).lightOn,false);
});

test('lamps belong to their tank, remember switches and levels, and run on the local timer',()=>{
  const a=tank(),b=tank('tank');
  assert.equal(lightingView(a),null);
  assert.throws(()=>buyLamp(a,'__proto__'));
  buyLamp(a,'lamp_clip');
  assert.equal(lightingView(a).lit,true);
  assert.throws(()=>buyLamp(a,'lamp_clip'));
  assert.throws(()=>equipLamp(a,'lamp_planted'));
  assert.throws(()=>setLampLevel(a,25));
  buyLamp(b,'lamp_clip');
  assert.ok(lightingView(b).output>lightingView(a).output);
  buyLamp(a,'lamp_bar');setLampLevel(a,50);setLampPower(a,false);
  assert.equal(husbandryView(a,start).lightOn,false);
  addLifeFish(a,'neon',start,false,22);
  assert.equal(a.fishLife.fish.at(-1).stressUntil,start+H/2);
  buyLamp(a,'lamp_planted');setLampLevel(a,25);
  assert.equal(lightingView(a,start+8*H).lit,false);
  setLightHours(a,10);
  assert.equal(lightingView(a,start+8*H).lit,true);
  const day=lightingView(a,start);
  a.upkeep.dimUntil=start+H;a.upkeep.coverScale=70;
  const dim=lightingView(a,start);
  assert.ok(dim.effectivePercent>0 && dim.effectivePercent<day.effectivePercent*.35);
  equipLamp(a,'lamp_bar');
  assert.equal(lightingView(a).on,false);
  assert.equal(lightingView(a).level,50);
  equipLamp(a,null);
  assert.equal(lightingView(a).active,null);
  assert.equal(lightingView(a).lit,true);
  assert.equal(lightingView(a).owned.length,3);
  assert.throws(()=>setLampPower(a,true));assert.equal(lightingView(b).owned.length,1);
});

test('stronger fixtures increase algae and daytime oxygen; low-light foliage saturates sooner than stems',()=>{
  const tanks=['lamp_clip','lamp_bar','lamp_planted'].map(id=>{
    const t=tank();setTankPump(t,false);buyLamp(t,id);age(t,4);return t;
  });
  const o2=tanks.map(t=>t.environment.water.oxygen);
  assert.ok(o2[0]<o2[1] && o2[1]<o2[2]);
  for(const t of tanks)age(t,24);
  const algae=tanks.map(t=>t.environment.algae);
  assert.ok(algae[0]<algae[1] && algae[1]<algae[2]);
  const heights=tanks.map(t=>Object.fromEntries(t.garden.patches.map(p=>[p.id,p.growth])));
  assert.equal(heights[1].anubias,heights[2].anubias);
  assert.ok(heights[0].rotala<heights[1].rotala && heights[1].rotala<heights[2].rotala);
  const off=tank();buyLamp(off,'lamp_planted');setLampPower(off,false);age(off,72);
  assert.equal(off.environment.algae,0);assert.equal(off.garden.patches[0].growth,38);
});

test('a partial-day switch counts the actual lit interval and cannot undo the previous hours of growth',()=>{
  const a=tank(),b=tank(),c=tank();
  for(const t of [a,b,c])buyLamp(t,'lamp_planted');
  setLampPower(a,false);
  age(b,4);setLampPower(b,false);
  age(c,8);setLampPower(c,false);
  for(const t of [a,b,c])age(t,24);
  const g=t=>t.garden.patches.find(p=>p.id==='rotala').growth;
  assert.ok(g(a)<g(b) && g(b)<g(c));
  const early=tank(),late=tank();
  age(late,4);buyLamp(late,'lamp_clip');buyLamp(early,'lamp_clip');
  age(late,24);age(early,24);
  assert.ok(g(late)>g(early));
});

test('plants resume growing at dawn after a long blackout ends at night',()=>{
  const t=tank();buyLamp(t,'lamp_bar');setLampPower(t,false);
  const evening=200*24+13;
  age(t,evening);setLampPower(t,true);
  const daily=structuredClone(t);
  age(t,evening+24*10);
  for(let i=1;i<=10;i++)age(daily,evening+24*i);
  assert.ok(t.garden.patches[0].growth>38);
  assert.deepEqual(gardenView(t),gardenView(daily));
});

test('long and irregular advances agree across dim expiry, glass wear, switches, and schedule changes',()=>{
  const a=tank(),b=tank();
  for(const t of [a,b]){buyLamp(t,'lamp_planted');t.upkeep.dimUntil=start+H*3.7;}
  let clock=0;
  for(const [end,action] of [[9.42,t=>setLampLevel(t,75)],[82.3,t=>setLampPower(t,false)],
                            [109.81,t=>{setLampPower(t,true);setLightHours(t,14);}],
                            [24*60,t=>equipLamp(t,null)],[24*4000,()=>{}]]){
    age(a,end);
    while(clock<end){clock=Math.min(end,clock+(end>2500?823.41:4.053));age(b,clock);}
    close(a.environment.water.oxygen,b.environment.water.oxygen);
    close(a.environment.algae,b.environment.algae);
    close(a.lighting.gardenDose,b.lighting.gardenDose);
    assert.deepEqual(gardenView(a,start+end*H),gardenView(b,start+end*H));
    action(a);action(b);
  }
});
