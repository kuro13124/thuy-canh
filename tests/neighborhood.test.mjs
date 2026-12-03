import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/catalog.js';
import {studioStands} from '../src/stand-specs.js';
import {studioSupplies} from '../src/studio-supplies.js';
import {hardscapeItems} from '../src/studio-hardscape.js';
import {bayPoint,counter,shopLayout,townWalkable,townStart,townZone,shopFront} from '../src/neighborhood-layout.js';
const stock=[...catalog,...studioStands,...studioSupplies,...hardscapeItems],layout=shopLayout(stock);
test('all stock is on a shelf or in the owner catalog, and the three fish displays face open aisles',()=>{
  assert.deepEqual([...layout.bays.flatMap(b=>b.items),...layout.furniture].map(i=>i.id).sort(),stock.map(i=>i.id).sort());
  assert.equal(new Set(layout.bays.filter(b=>b.section==='fish').map(b=>b.x)).size,3);
  assert.ok(layout.furniture.every(item=>['tank','stand'].includes(item.kind)));
  for(const bay of layout.bays){
    assert.ok(bay.items.length>0&&bay.items.length<=bay.columns*bay.rows);
    const aisle=bayPoint(bay,0,1.05);
    assert.ok(townWalkable(aisle.x,aisle.z,layout),bay.name);
    assert.equal(townWalkable(bay.x,bay.z,layout),false);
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
