import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/catalog.js';
import {studioStands} from '../src/stand-specs.js';
import {studioSupplies} from '../src/studio-supplies.js';
import {hardscapeItems} from '../src/studio-hardscape.js';
import {studioSells} from '../src/studio-inventory.js';
import {nachatSourceIds} from '../src/nachat-stock.js';
import {scenarioTank,studioHabitatDemos} from '../src/habitat-demo.js';
import {bayPoint,counter,shopLayout,townWalkable,townStart,townZone,shopFront,shelfSlot,shelfStep,shelfCell,fishTankDisplay} from '../src/neighborhood-layout.js';
const stock=[...catalog,...studioStands,...studioSupplies,...hardscapeItems].filter(studioSells),layout=shopLayout(stock);
test('all stock is on a shelf or in the owner catalog, and the three fish displays face open aisles',()=>{
  assert.deepEqual([...layout.bays.flatMap(b=>b.items),...layout.furniture].map(i=>i.id).sort(),stock.map(i=>i.id).sort());
  assert.deepEqual(stock.filter(({kind})=>kind==='fish').map(({id})=>id).sort(),Object.keys(nachatSourceIds).sort());
  assert.equal(new Set(layout.bays.filter(b=>b.section==='fish').map(b=>b.x)).size,3);
  assert.ok(layout.furniture.every(item=>['tank','stand'].includes(item.kind)));
  for(const bay of layout.bays){
    assert.ok(bay.items.length>0&&bay.items.length<=bay.columns*bay.rows);
    const aisle=bayPoint(bay,0,1.05);
    assert.ok(townWalkable(aisle.x,aisle.z,layout),bay.name);
    assert.equal(townWalkable(bay.x,bay.z,layout),false);
  }
});
test('shop aquariums have clearance around every occupied slot',()=>{
  const {gap,base,height,back,depth}=fishTankDisplay;
  for(const bay of layout.bays.filter(b=>b.section==='fish')){
    const tankWidth=shelfCell(bay)-gap;
    assert.ok(tankWidth>0&&base+height<shelfStep(bay)&&back+depth<.40);
    const slots=bay.items.map((_,i)=>shelfSlot(bay,i));
    for(const [i,slot] of slots.entries()){
      const next=slots[i+1];
      if(next?.row===slot.row)assert.ok(next.x-slot.x-tankWidth>=.10);
      assert.ok(Math.abs(slot.x)+tankWidth/2<bay.width/2);
    }
  }
});
test('studio care scenarios show only fish from the Nachat catalog',()=>{
  const now=Date.parse('2026-12-04T04:00:00Z');
  for(const scenario of Object.keys(studioHabitatDemos).filter(key=>key!=='original')){
    const tank=scenarioTank('tank_long',scenario,now,true);
    assert.ok(tank.fish.every(id=>Object.hasOwn(nachatSourceIds,id)),scenario);
  }
});
test('walk home to the shop through both doorways and the garden gate',()=>{
  for(let z=0;z<layout.back-1.6;z+=.03)assert.ok(townWalkable(townStart.x,z,layout),String(z));
  assert.equal(townWalkable(-1,1.75,layout),false);
  assert.equal(townWalkable(-1,5.8,layout),false);
  assert.equal(townWalkable(1.7,shopFront,layout),false);
  assert.equal(townWalkable(0,layout.back,layout),false);
  assert.ok(townWalkable(counter.x,layout.counterZ-1,layout));
  assert.equal(townWalkable(counter.x,layout.counterZ,layout),false);
  assert.deepEqual([0,3,8,15].map(z=>townZone(0,z)),['home','yard','street','shop']);
});
