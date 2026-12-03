import test from 'node:test';
import assert from 'node:assert/strict';
import {bindRoomGestures} from '../src/studio-world-gestures.js';
import {PerspectiveCamera} from 'three';
import {firstPersonCamera} from '../src/studio-world-camera.js';

function gestures(t,grabPlacement=()=>true){
  const host=Object.assign(new EventTarget(),{style:{},setPointerCapture(){},matches:()=>false,querySelector:()=>null});
  const events=[];
  const callbacks=Object.fromEntries(['dragPlacement','endPlacement','cancelPlacement','tap','look','zoomBy']
    .map(name=>[name,(...args)=>events.push([name,...args])]));
  const oldWindow=globalThis.window;
  globalThis.window=new EventTarget();
  const dispose=bindRoomGestures(host,{...callbacks,grabPlacement});
  t.after(()=>{dispose();if(oldWindow)globalThis.window=oldWindow;else delete globalThis.window;});
  function send(type,x,y,id=1){
    host.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{clientX:x,clientY:y,pointerId:id,pointerType:'touch'}));
  }
  return {send,events};
}

test('placement uses the release coordinates even if the browser did not send a final pointermove',t=>{
  const {send,events}=gestures(t);
  send('pointerdown',10,10);send('pointermove',35,20);send('pointerup',52,19);
  send('lostpointercapture',52,19);
  assert.deepEqual(events,[['dragPlacement',35,20],['endPlacement',52,19,true]]);
  events.length=0;
  send('pointerdown',10,10);send('pointerup',32,30);
  send('pointerdown',40,40);send('pointerup',42,41);
  assert.deepEqual(events,[['endPlacement',32,30,true],['tap',42,41,true]]);
});

test('a canceled or intercepted drag restores the preview without producing a drop',t=>{
  const {send,events}=gestures(t);
  send('pointerdown',20,20);send('pointermove',30,20);send('pointercancel',30,20);
  send('pointerdown',20,20);send('pointermove',33,20);send('pointerdown',72,20,2);
  send('pointermove',69,42,2);send('pointerup',33,20);send('pointerup',69,42,2);
  assert.deepEqual(events.map(([name])=>name),['dragPlacement','cancelPlacement','dragPlacement','cancelPlacement']);
});

test('a tap away from the preview targets a location and a swipe there only looks around',t=>{
  const {send,events}=gestures(t,x=>x<30);
  send('pointerdown',70,100);send('pointerup',72,101);
  send('pointerdown',70,100);send('pointermove',95,113);send('pointerup',96,113);
  assert.deepEqual(events,[['tap',72,101,false],['look',25,13]]);
});

test('spreading two fingers changes zoom without moving the placement',t=>{
  const {send,events}=gestures(t,()=>false);
  send('pointerdown',100,100);send('pointerdown',160,100,2);
  send('pointermove',90,100);send('pointermove',170,100,2);
  send('pointermove',80,100);send('pointermove',180,100,2);
  send('pointerup',80,100);send('pointerup',180,100,2);
  assert.ok(events.every(([name])=>name==='zoomBy'));
  const factor=events.reduce((product,[,ratio])=>product*ratio,1);
  assert.ok(Math.abs(factor-100/60)<1e-8);
});

test('a parallel two-finger swipe does not move the room or change zoom',t=>{
  const {send,events}=gestures(t,()=>false);
  send('pointerdown',100,100);send('pointerdown',160,100,2);
  send('pointermove',110,107);send('pointermove',170,107,2);
  send('pointermove',126,117);send('pointermove',186,117,2);
  assert.deepEqual(events,[]);
});

test('analog walking survives a look gesture, respects the stand, and stops on release',t=>{
  const previous=globalThis.window;
  globalThis.window=new EventTarget();
  const camera=firstPersonCamera({camera:new PerspectiveCamera(),canvas:new EventTarget(),invalidate(){}},
    ()=>[{id:'stand_cube',position:{x:.5,z:.5},height:0,rotation:0}]);
  t.after(()=>{camera.dispose();if(previous)globalThis.window=previous;else delete globalThis.window;});
  camera.setPose({x:0,y:1.5,z:1,yaw:0,pitch:0});
  camera.setWalking(0,.5);
  camera.look(0,12);
  camera.step(.1);
  assert.ok(Math.abs(camera.getPose().z-.956)<.00001);
  camera.setWalking(0,1);
  for(let i=0;i<30;i++)camera.step(.1);
  const nearStand=camera.getPose().z;
  assert.ok(nearStand>.28&&nearStand<.34);
  camera.setWalking(0,0);
  camera.step(.1);
  assert.equal(camera.getPose().z,nearStand);
  assert.equal(camera.getPose().x,0);
  camera.setWalking(1,0);camera.step(.1);
  assert.ok(camera.getPose().x>.08);
  globalThis.window.dispatchEvent(new Event('blur'));
  const stopped=camera.getPose();
  camera.step(.1);
  assert.deepEqual(camera.getPose(),stopped);
});
