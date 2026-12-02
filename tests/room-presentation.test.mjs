import test from 'node:test';
import assert from 'node:assert/strict';
import {roomPresentation} from '../src/room-presentation.js';

function browser({standalone=false,touch=true,hasTouch}={}){
  const calls=[];
  const doc={fullscreenEnabled:!standalone,fullscreenElement:null,
    documentElement:{async requestFullscreen(){calls.push('fullscreen');doc.fullscreenElement=this;}},
    async exitFullscreen(){calls.push('exit');doc.fullscreenElement=null;}};
  const orientation={async lock(mode){calls.push(mode);},unlock(){calls.push('unlock');}};
  const media=query=>({matches:query.includes('coarse')?touch:standalone});
  return {doc,orientation,calls,room:roomPresentation(doc,{orientation},media,hasTouch)};
}

test('mobile room releases its landscape lock and fullscreen on exit',async()=>{
  const {room,calls}=browser();
  await room.enter();room.exit();
  assert.deepEqual(calls,['fullscreen','landscape','unlock','exit']);
});

test('standalone phone can lock without fullscreen; desktop leaves orientation alone',async()=>{
  const installed=browser({standalone:true});await installed.room.enter();installed.room.exit();
  assert.deepEqual(installed.calls,['landscape','unlock']);
  const desktop=browser({touch:false});await desktop.room.enter();desktop.room.exit();
  assert.deepEqual(desktop.calls,['fullscreen','exit']);
});

test('closing a room before fullscreen resolves cannot leave the phone in game mode',async()=>{
  const {doc,room,calls}=browser();
  let finish;
  doc.documentElement.requestFullscreen=()=>new Promise(resolve=>{finish=()=>{doc.fullscreenElement=doc.documentElement;resolve();};});
  const entering=room.enter();room.exit();finish();await entering;
  assert.equal(doc.fullscreenElement,null);
  assert.deepEqual(calls,['exit']);
});

test('touch hardware on a phone reporting a fine pointer can still enter landscape',async()=>{
  const {room,calls}=browser({touch:false,hasTouch:()=>true});
  await room.enter();room.exit();
  assert.deepEqual(calls,['fullscreen','landscape','unlock','exit']);
});

test('an unsupported rotation lock leaves fullscreen playable and dismissible',async()=>{
  const {room,orientation,calls}=browser();orientation.lock=async()=>{throw new Error('unsupported');};
  await room.enter();room.exit();
  assert.deepEqual(calls,['fullscreen','exit']);
});
