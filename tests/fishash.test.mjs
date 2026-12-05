
import assert from 'node:assert/strict';
import test from 'node:test';
import {origin,placementIssue,point,purchase,restore,startCredit,stock} from '../src/fishash/state.js';

test('buying creates an unplaced instance and spends only the game balance',()=>{
  const state=restore(null);
  const cube=purchase(state,'cube');
  const second=purchase(state,'cube');
  assert.deepEqual(cube,{id:1,kind:'cube',location:null});
  assert.equal(second.id,2);
  assert.equal(state.credit,startCredit-2*stock.cube.price);
  assert.equal(purchase(state,'__proto__'),null);
  state.credit=0;
  assert.equal(purchase(state,'shallow'),null);
  assert.equal(state.tanks.length,2);
});

test('W separates colocated aquariums and Y separates aquariums in one W slice',()=>{
  const state=restore(null);
  const first=purchase(state,'stream'),second=purchase(state,'cube');
  first.location={x:14,y:-3,z:784,w:12.125};
  assert.match(placementIssue(state,second,first.location),/chồng/);
  assert.equal(placementIssue(state,second,{...first.location,y:-2}), '');
  assert.equal(placementIssue(state,second,{...first.location,w:12.126}), '');
  assert.equal(placementIssue(state,first,first.location), '');
});

test('large and fractional coordinates survive reload, while invalid coordinates are rejected',()=>{
  const location=point({x:2300000.1326,y:-900.11,z:423,w:-14.625});
  assert.deepEqual(location,{x:2300000.133,y:-900.11,z:423,w:-14.625});
  assert.equal(point({...origin,w:Infinity}),null);
  assert.equal(point({...origin,y:'6'}),null);
  const state=restore(null),tank=purchase(state,'curve');
  tank.location=location;
  state.focus=location;
  assert.deepEqual(restore(JSON.stringify(state)),state);
});
