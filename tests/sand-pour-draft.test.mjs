import assert from 'node:assert/strict';
import test from 'node:test';
import {sandPourDraft} from '../src/sand-pour-draft.js';

test('a stationary pour builds a heap while a dragged pour leaves spaced grains',()=>{
  const bag=sandPourDraft(()=>48);
  const start={x:.1,z:.3};
  bag.begin(start);bag.tick();bag.tick();
  assert.deepEqual(bag.points,[start,start,start]);
  bag.move({x:.5,z:.3});bag.end();
  assert.equal(bag.points.length,9);
  assert.ok(bag.points.at(-1).x>.48);
  assert.equal(bag.flowing,false);
  bag.tick();assert.equal(bag.points.length,9);
});

test('the stream stops outside the glass, across separate strokes and at an empty bag',()=>{
  const bag=sandPourDraft(()=>5);
  bag.begin({x:.1,z:.1});
  bag.move(null);bag.tick();
  assert.equal(bag.flowing,false);
  bag.move({x:.9,z:.9});bag.end();
  assert.equal(bag.points.length,2);
  bag.begin({x:.1,z:.9});
  for(let i=0;i<8;i++)bag.tick();
  assert.equal(bag.points.length,5);
  assert.equal(bag.flowing,false);
  bag.end();bag.undo();
  assert.deepEqual(bag.points,[{x:.1,z:.1},{x:.9,z:.9}]);
});

test('a second finger or interrupted touch rolls back only the current stroke',()=>{
  const bag=sandPourDraft(()=>48);
  bag.begin({x:.2,z:.8});bag.end();
  bag.begin({x:.8,z:.2});bag.tick();bag.end(true);
  assert.deepEqual(bag.points,[{x:.2,z:.8}]);
  bag.begin(null);bag.end();bag.undo();
  assert.deepEqual(bag.points,[]);
  assert.equal(bag.canUndo,false);
});
