import assert from 'node:assert/strict';
import test from 'node:test';
import {coordinatesForForecast,daylightFromClock,indoorTarget,roomSeason} from '../src/room-climate.js';
import {createGameStore} from '../src/game.js';

const hour=3_600_000,start=Date.UTC(2026,6,15,6);
test('window follows twilight and season takes the forecast location into account',()=>{
  const snapshot={sunrise:start,sunset:start+12*hour};
  assert.equal(daylightFromClock(start-hour,snapshot),0);
  assert.equal(daylightFromClock(start,snapshot),.5);
  assert.equal(daylightFromClock(start+hour,snapshot),1);
  assert.equal(daylightFromClock(start+13*hour,snapshot),0);
  assert.equal(daylightFromClock(Date.UTC(2026,6,15,4),null,'Asia/Ho_Chi_Minh'),1);
  assert.equal(daylightFromClock(Date.UTC(2026,6,15,4),null,'America/Los_Angeles'),0);
  assert.equal(roomSeason(7,10.8,106.7),'wet');
  assert.equal(roomSeason(2,10.8,106.7),'dry');
  assert.equal(roomSeason(1,21,105.8),'winter');
  assert.equal(roomSeason(1,-33.9,151.2),'summer');
  assert.deepEqual(coordinatesForForecast(10.834321,106.639982),{latitude:10.8,longitude:106.6});
  assert.ok(indoorTarget(35,'summer')<35);
});

test('weather updates all tanks gradually, expires offline, and replays without location data',async()=>{
  let now=start;
  const memory=new Map();
  const open=()=>createGameStore({edition:'studio',now:()=>now,eventTarget:null,indexedDB:null,locks:null,
    storage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)}});
  const game=open();
  for(const id of ['tank','tank_long']){
    await game.buy(id);
    await game.placeFromInventory(id,id);
  }
  assert.equal(game.getState().ecology.upkeep.temperature,22);
  await game.setRoomWeather(33);
  assert.equal(game.getState().ecology.upkeep.temperature,22);
  await game.buy('tank_bow');await game.placeFromInventory('tank_bow','tank_bow');
  now+=4*hour;
  for(const t of Object.values(game.getState().tanks))assert.equal(t.ecology.upkeep.temperature,23.7);
  const serialized=JSON.parse(game.exportSave());
  const event=serialized.events.find(e=>e.type==='studioWeather');
  assert.equal(event.ambient,33);
  assert.ok(!Object.hasOwn(event,'latitude')&&!Object.hasOwn(event,'longitude'));
  assert.deepEqual(game.getState().tanks,open().getState().tanks);
  now+=6*hour;
  assert.equal(game.getState().ecology.upkeep.temperature,22);
  await game.setRoomWeather(13);
  now+=3*hour;
  const cooled=game.getState().ecology.upkeep.temperature;
  assert.ok(cooled<22);
  await game.setRoomWeather(null);
  now+=3*hour;
  assert.equal(game.getState().ecology.upkeep.temperature,22);
  await assert.rejects(game.setRoomWeather(91));
});
