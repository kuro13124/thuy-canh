import test from 'node:test';
import assert from 'node:assert/strict';
import {roomZoomPreference,roomZoomToFov} from '../src/room-zoom.js';

test('locked zoom survives relaunch and unlocking allows a new personal default',()=>{
  let saved=null;
  const store=()=>({getItem:()=>saved,setItem:(_,v)=>{saved=v;},removeItem:()=>{saved=null;}});
  const first=roomZoomPreference(store);
  first.set(1.84);
  assert.equal(roomZoomPreference(store).value,1);
  first.toggleLock();first.set(.85);
  const next=roomZoomPreference(store);
  assert.ok(next.locked);assert.equal(next.value,1.84);
  next.toggleLock();next.set(3);next.toggleLock();
  assert.equal(roomZoomPreference(store).value,3);
  saved='Infinity';assert.equal(roomZoomPreference(store).locked,false);
  saved='-4';assert.equal(roomZoomPreference(store).value,1);
});

test('1× is the eye-level camera’s 60° field of view; zoom scales the projected image',()=>{
  assert.ok(Math.abs(roomZoomToFov(1)-60)<1e-8);
  for(const ratio of [.75,1,1.84,3]){
    const projectedScale=Math.tan(Math.PI/6)/Math.tan(roomZoomToFov(ratio)*Math.PI/360);
    assert.ok(Math.abs(projectedScale-ratio)<1e-8);
  }
  assert.equal(roomZoomToFov(30),roomZoomToFov(3));
});
