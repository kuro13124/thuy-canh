import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';

test('room placement checkpoints match cold replay, including offline time, failed writes and conflicting saves',async()=>{
  const key='thuy-canh.habitat.v1',data=new Map();
  let at=Date.parse('2026-12-02T05:00:00Z'),serial=0,fail=false;
  const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(fail)throw Error('full');data.set(k,v);}};
  const make=()=>createGameStore({edition:'studio',now:()=>new Date(at),storage,indexedDB:null,locks:null,eventTarget:null,makeId:()=>'op-'+(++serial)});
  const game=make();
  const sameAsCold=()=>assert.deepEqual(game.getState(),make().getState());
  await game.buy('tank');
  await game.placeFromInventory('tank','tank',{x:.5,z:.5});
  await game.buyStock('neon',3);
  await game.placeFromInventory('neon','tank',null,{quantity:3,inBag:false});
  await game.buy('rock_river');
  await game.placeFromInventory('rock_river','tank',{x:.20,z:.40});
  const rock=game.getState().tanks.tank.rocks[0].key;
  for(let i=0;i<8;i++){
    at+=10123;
    await game.repositionItem(rock,'tank',{x:.1+i*.1,z:.45});
  }
  sameAsCold();
  // A consumer may modify its returned view. Even future simulation ticks
  // must start from recorded events, rather than this speculative view.
  const publicView=game.getState();
  publicView.tanks.tank.fish.pop();publicView.tanks.tank.rocks[0].x=.99;
  at+=27*3600_000;sameAsCold();
  const old=data.get(key);
  fail=true;
  await assert.rejects(game.repositionItem(rock,'tank',{x:.5,z:.8},'retry'));
  fail=false;
  assert.equal(data.get(key),old);sameAsCold();
  await game.repositionItem(rock,'tank',{x:.5,z:.8},'retry');
  const count=JSON.parse(data.get(key)).events.length;
  await game.repositionItem(rock,'tank',{x:.5,z:.8},'retry');
  assert.equal(JSON.parse(data.get(key)).events.length,count);sameAsCold();
  const edited=JSON.parse(data.get(key));edited.events.at(-1).position={x:.9,z:.25};
  data.set(key,JSON.stringify(edited));sameAsCold();
  assert.equal(game.getState().tanks.tank.rocks[0].x,.9);
  edited.events.at(-1).position={x:3,z:.45};data.set(key,JSON.stringify(edited));
  assert.throws(()=>game.getState());data.set(key,old);sameAsCold();
});
