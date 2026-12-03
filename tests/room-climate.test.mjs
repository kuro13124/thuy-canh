import assert from 'node:assert/strict';
import test from 'node:test';
import {coordinatesForForecast,daylightFromClock,indoorTarget,roomSeason,weatherLifetime} from '../src/room-climate.js';
import {createGameStore} from '../src/game.js';
import {createRoomWeather} from '../src/studio-weather.js';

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

test('a fresh report for the device position is required, and revoked permission discards the cached location',async()=>{
  let now=start,online=false,denied=true;
  const storage=new Map([['thuy-canh.local-weather',JSON.stringify({place:{latitude:21,longitude:105.8,city:'hanoi'}})]]);
  const applied=[],queries=[],permission=new EventTarget();
  permission.state='prompt';
  const platform={
    isSecureContext:true,
    localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
    navigator:{permissions:{query:async()=>permission},geolocation:{getCurrentPosition(resolve,reject){
      if(denied)reject({code:1});
      else{permission.state='granted';resolve({coords:{latitude:10.8271,longitude:106.6629}});}
    }}},
    async fetch(url){
      queries.push(new URL(url).searchParams);
      if(!online)throw new Error('Offline');
      return {ok:true,json:async()=>({timezone:'Asia/Ho_Chi_Minh',
        current:{temperature_2m:32,relative_humidity_2m:84,cloud_cover:95,weather_code:63}})};
    }
  };
  const open=()=>createRoomWeather({platform,now:()=>now,apply:async report=>applied.push(report),changed(){}});
  let weather=open();await weather.start();
  assert.equal(weather.view().ready,false);
  assert.equal(queries.length,0);
  await weather.locate();
  assert.equal(queries.length,0);
  assert.match(weather.view().status,/quyền vị trí/);
  denied=false;
  await weather.locate();
  assert.equal(weather.view().ready,false);
  assert.equal(weather.view().canRefresh,true);
  assert.equal(applied.length,0);
  online=true;await weather.refresh(true);
  assert.equal(weather.view().ready,true);
  assert.equal(weather.view().rainy,true);
  assert.equal(applied[0].humidity,70);
  assert.equal(queries[0].get('latitude'),'10.8');
  assert.equal(queries[0].get('longitude'),'106.7');
  assert.ok([...storage.values()].every(value=>!/10\.8271|106\.6629/.test(value)));
  online=false;
  weather=open();await weather.start();
  assert.equal(weather.view().ready,true);
  now+=weatherLifetime;
  assert.equal(weather.view().ready,false);
  await weather.refresh(true);
  assert.equal(weather.view().ready,false);
  permission.state='denied';permission.dispatchEvent(new Event('change'));
  assert.equal(weather.view().canRefresh,false);
  assert.equal(storage.has('thuy-canh.location-weather.v1'),false);
});

test('dry weather increases evaporation and replay respects the original expiry without extending cached data',async()=>{
  let now=start;
  function open(){
    const data=new Map();
    return createGameStore({edition:'studio',now:()=>now,eventTarget:null,indexedDB:null,locks:null,
      storage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}});
  }
  const dry=open(),humid=open();
  const until=now+3*hour;
  for(const [game,humidity] of [[dry,32],[humid,77]]){
    await game.buy('tank');
    await game.placeFromInventory('tank','tank');
    await game.habitat('addWaterLitres',{litres:90,source:'ro'},'tank');
    await game.setRoomWeather(22,undefined,{until,humidity});
  }
  now+=hour;
  assert.equal(dry.getState().ecology.upkeep.temperature,humid.getState().ecology.upkeep.temperature);
  assert.ok(dry.getState().ecology.upkeep.currentLitres<humid.getState().ecology.upkeep.currentLitres);
  const saved=dry.exportSave(),copy=open();await copy.importSave(saved);
  assert.deepEqual(copy.getState().roomWeather,dry.getState().roomWeather);
  assert.equal(copy.getState().roomWeather.until,until);
  await assert.rejects(dry.setRoomWeather(22,undefined,{until:now+weatherLifetime+100,humidity:32}),/hạn bản tin/);
});
