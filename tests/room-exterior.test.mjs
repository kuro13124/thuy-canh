import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3} from 'three';
import {exteriorNames,mountExterior} from '../src/room-exterior.js';

test('every window environment has batched 3D scenery and switching disposes the old landscape',()=>{
  const exterior=mountExterior();
  let previous=[];
  for(const [id,label] of Object.entries(exteriorNames)){
    let disposed=0;
    for(const mesh of previous)mesh.geometry.addEventListener('dispose',()=>disposed++);
    exterior.setEnvironment(id);
    assert.equal(disposed,previous.length);
    const scenery=exterior.group.getObjectByName(label);
    assert.ok(scenery);
    const bounds=new Box3().setFromObject(scenery);
    assert.ok(bounds.max.y-bounds.min.y>2);
    assert.ok(bounds.min.z<-20);
    assert.ok(bounds.max.z<=.01);
    assert.ok(scenery.children.length<=4);
    const vertices=scenery.children.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0);
    assert.ok(vertices<150_000,label+' · '+vertices+' vertices');
    previous=[...scenery.children];
    exterior.setEnvironment(id);
    assert.deepEqual(scenery.children,previous);
  }
});
