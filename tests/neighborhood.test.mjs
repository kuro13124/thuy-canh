import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/catalog.js';
import {studioStands} from '../src/stand-specs.js';
import {studioSupplies} from '../src/studio-supplies.js';
import {hardscapeItems} from '../src/studio-hardscape.js';
import {shopLayout,townWalkable,townStart,townZone,shopFront} from '../src/neighborhood-layout.js';
const stock=[...catalog,...studioStands,...studioSupplies,...hardscapeItems],layout=shopLayout(stock);
test('each purchasable item has exactly one reachable physical display',()=>{
  assert.deepEqual(layout.bays.flatMap(b=>b.items.map(i=>i.id)).sort(),stock.map(i=>i.id).sort());
  for(const b of layout.bays){
    assert.ok(b.items.length>0&&b.items.length<=6);
    assert.ok(townWalkable(b.side*1.8,b.z,layout.back));
  }
});
test('walk home to the shop through both doorways and the garden gate',()=>{
  for(let z=0;z<layout.back-1.3;z+=.03)assert.ok(townWalkable(townStart.x,z,layout.back),String(z));
  assert.equal(townWalkable(-1,1.75,layout.back),false);
  assert.equal(townWalkable(-1,5.8,layout.back),false);
  assert.equal(townWalkable(1.7,shopFront,layout.back),false);
  assert.equal(townWalkable(0,layout.back,layout.back),false);
  assert.deepEqual([0,3,8,15].map(z=>townZone(0,z)),['home','yard','street','shop']);
});
