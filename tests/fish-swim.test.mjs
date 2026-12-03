import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {swim} from '../src/fish-swim.js';

const tank={size:new Vector3(.72,.31,.30),centre:new Vector3(0,.155,0),floor:.01,surface:.30};
const bedHeight=()=>tank.floor;

function specimen(id,slot){
  return {item:{id},base:{size:new Vector3(1,.28,.16)},model:new Group(),group:new Group(),
    clock:{value:0},shoalSlot:slot,socialStrength:.93,schoolPhase:2};
}

function frame(fish,index,time,lightOn){
  swim(fish,index,tank,time,Infinity,null,{husbandry:{lightOn}},null,bedHeight);
}

test('switching the lamp keeps every swimming fish at its current pose',()=>{
  const school=Array.from({length:7},(_,index)=>specimen('neon',index));
  school.push(specimen('swordtail',-1));
  for(const [i,fish] of school.entries()){
    frame(fish,i,0,false);
    frame(fish,i,1/60,false);
    const before=fish.group.position.clone(),orientation=fish.group.quaternion.clone(),clock=fish.clock.value;
    for(const light of [true,false,true]){
      frame(fish,i,1/60,light);
      assert.deepEqual(fish.group.position,before);
      assert.ok(fish.group.quaternion.equals(orientation));
      assert.equal(fish.clock.value,clock);
    }
    frame(fish,i,2/60,true);
    const distance=fish.group.position.distanceTo(before);
    assert.ok(distance>0&&distance<.002,'the next frame advances by a normal swimming step');
  }
});

test('daytime fish slow gradually after dark while a kuhli loach keeps its swimming rhythm',()=>{
  for(const id of ['neon','kuhli']){
    const lit=specimen(id,-1),night=specimen(id,-1);
    frame(lit,0,0,true);frame(night,0,0,true);
    for(let n=1;n<=360;n++){
      frame(lit,0,n/60,true);frame(night,0,n/60,false);
      if(n===1)assert.ok(Math.abs(lit.clock.value-night.clock.value)<.0002);
    }
    if(id==='neon')assert.ok(night.clock.value<lit.clock.value*.75);
    else{
      assert.equal(night.clock.value,lit.clock.value);
      assert.deepEqual(night.group.position,lit.group.position);
    }
  }
});
