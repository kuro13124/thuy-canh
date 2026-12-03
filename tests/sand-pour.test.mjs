import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
import {availableSandPortions,sandBagCapacity,sandPortionsPerKg,sandAt,sandWeightLabel} from '../src/studio-hardscape.js';

const pale='sand_pale',dark='sand_dark';
const point=(x,z)=>({x,z});
function studio(memory=new Map()){
  return createGameStore({edition:'studio',now:()=>new Date('2026-12-04T10:00:00Z'),eventTarget:null,indexedDB:null,locks:null,
    storage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)}});
}
async function tank(game){
  await game.buy('tank');await game.placeFromInventory('tank','tank',point(.5,.5));
}
const pour=(game,id,points,requestId)=>game.placeFromInventory(id,'tank',null,{coverage:'pour',points},requestId);
const remaining=(game,id=pale)=>availableSandPortions(game.getState(),id);

test('confirming a hand pour debits only its grains and restores the open bag and separate strokes on cold reload and import',async()=>{
  const memory=new Map(),game=studio(memory);await tank(game);await game.buy(pale);
  const points=[point(.16,.2),point(.16,.2),point(.87,.81)];
  // The active tool can preview or walk away without drawing from inventory.
  assert.equal(game.placementIssue(pale,'tank',{coverage:'pour',points},null),'');
  assert.equal(remaining(game),sandPortionsPerKg);
  assert.equal(game.getState().tanks.tank.sandPatches.length,0);
  const expected=structuredClone(points);
  const placed=pour(game,pale,points,'first-stroke');
  points[0].z=.6;points.length=1;
  await placed;
  await pour(game,pale,expected,'first-stroke');
  const loaded=studio(memory),state=loaded.getState(),room=state.tanks.tank;
  assert.equal(sandWeightLabel(sandPortionsPerKg),'1 kg');
  assert.equal(sandWeightLabel(remaining(loaded)),'938 g');
  assert.equal(state.inventory[pale],1);assert.equal(remaining(loaded),sandPortionsPerKg-3);
  assert.equal(room.sandPatches.length,1);assert.deepEqual(room.sandPatches[0].points,expected);
  assert.ok(sandAt(room,expected[0]));assert.ok(sandAt(room,expected[2]));assert.ok(!sandAt(room,point(.49,.5)));
  const imported=studio();await imported.importSave(loaded.exportSave());assert.deepEqual(imported.getState(),state);
  await assert.rejects(pour(loaded,pale,Array(sandPortionsPerKg).fill(point(.2,.3))),/đủ cát/);
  await pour(loaded,pale,Array(sandPortionsPerKg-3).fill(point(.3,.4)));
  assert.equal(remaining(loaded),0);assert.equal(loaded.getState().inventory[pale],undefined);
  const [first,second]=loaded.getState().tanks.tank.sandPatches;
  await loaded.recoverItem(first.key,'tank');
  assert.equal(remaining(loaded),3);
  await loaded.recoverItem(second.key,'tank');
  assert.equal(remaining(loaded),sandPortionsPerKg);assert.equal(loaded.getState().inventory[pale],1);
});

test('loose sand recombines without duplicating full bags and both legacy placement choices can use sealed bags',async()=>{
  const game=studio();await tank(game);await game.buyStock(pale,3);await game.buy(dark);
  await pour(game,pale,Array(11).fill(point(.34,.35)));
  assert.equal(remaining(game),sandPortionsPerKg-11);assert.equal(remaining(game,dark),sandPortionsPerKg);
  await game.placeFromInventory(pale,'tank',point(.2,.2),{coverage:'patch'});
  await game.placeFromInventory(pale,'tank',null,{coverage:'full'});
  assert.equal(game.getState().inventory[pale],1);assert.equal(remaining(game),sandPortionsPerKg-11);
  await assert.rejects(game.placeFromInventory(pale,'tank',point(.4,.4)),/Bịch đã mở/);
  await game.recoverItem('sand-2','tank');
  assert.equal(game.getState().inventory[pale],2);
  await pour(game,pale,Array(sandPortionsPerKg-11).fill(point(.45,.37)));
  assert.equal(game.getState().inventory[pale],1);assert.equal(remaining(game),sandPortionsPerKg);
  await game.recoverItem('sand-1','tank');
  assert.equal(game.getState().inventory[pale],2);assert.equal(remaining(game),11);
});

test('larger sand bags preserve their own weight through pouring, reload and recovery',async()=>{
  const memory=new Map(),game=studio(memory),five='sand_pale_5kg',ten='sand_dark_10kg';
  await tank(game);await game.buy(pale);await game.buyStock(five,2);await game.buy(ten);
  assert.equal(sandWeightLabel(remaining(game,five)),'5 kg');
  assert.equal(sandWeightLabel(remaining(game,ten)),'10 kg');
  const concentrated=Array(60).fill(point(.9,.31));
  const overHalfBag=Array(300).fill(point(.1,.65));
  await pour(game,five,concentrated);
  await pour(game,ten,overHalfBag);
  await assert.rejects(pour(game,ten,Array(181).fill(point(.5,.5))),/đủ cát/);
  await assert.rejects(game.placeFromInventory(five,'tank',null,{coverage:'full'}),/rải cát/);
  const loaded=studio(memory),state=loaded.getState(),room=state.tanks.tank;
  assert.equal(state.inventory[five],2);
  assert.equal(sandWeightLabel(remaining(loaded,five)),'3,75 kg');
  assert.equal(sandWeightLabel(remaining(loaded,ten)),'3,75 kg');
  assert.equal(remaining(loaded,pale),sandPortionsPerKg);
  assert.ok(sandAt(room,point(.91,.31))&&sandAt(room,point(.12,.65)));
  assert.ok(!sandAt(room,point(.5,.5)));
  await pour(loaded,ten,Array(180).fill(point(.12,.65)));
  assert.equal(remaining(loaded,ten),0);
  for(const patch of loaded.getState().tanks.tank.sandPatches)await loaded.recoverItem(patch.key,'tank');
  assert.equal(remaining(loaded,five),sandBagCapacity(five));
  assert.equal(loaded.getState().inventory[five],2);
  assert.equal(remaining(loaded,ten),sandBagCapacity(ten));
  assert.equal(loaded.getState().inventory[ten],1);
});

test('moving poured sand translates its complete footprint, preserves gaps and protects only the roots left bare',async()=>{
  const game=studio();await tank(game);await game.buy(pale);await game.buy('rotala');
  await pour(game,pale,[point(.25,.22),point(.75,.22)]);
  const key=game.getState().tanks.tank.sandPatches[0].key;
  await assert.rejects(game.repositionItem(key,'tank',point(.80,.22)),/đáy hồ/);
  await game.repositionItem(key,'tank',point(.5,.62));
  const [p1,p2]=game.getState().tanks.tank.sandPatches[0].points;
  assert.deepEqual([p1.x,p2.x],[.25,.75]);assert.ok(Math.abs(p1.z-.62)<1e-10&&Math.abs(p2.z-.62)<1e-10);
  await assert.rejects(game.placeFromInventory('rotala','tank',point(.5,.62)),/cát/);
  await game.placeFromInventory('rotala','tank',p1);
  await assert.rejects(game.recoverItem(key,'tank'),/rễ/);
  await assert.rejects(game.repositionItem(key,'tank',point(.5,.32)),/rễ/);
  await pour(game,pale,[p1]);await game.recoverItem(key,'tank');
  assert.equal(game.getState().tanks.tank.sandPatches.length,1);
});

test('invalid freehand positions, extra fields, empty or excessive paths fail without changing the save',async()=>{
  const game=studio();await tank(game);await game.buy(pale);await game.buy('rock_river');
  await pour(game,pale,[point(.3,.4)]);
  const before=game.exportSave();
  for(const points of [[],[point(-.01,.5)],[point(.5,Infinity)],[point('0',.5)],[[.1,.2]],[{x:.2,z:.3,n:8}],new Array(2),Array(49).fill(point(.2,.2))]){
    await assert.rejects(pour(game,pale,points));
  }
  await assert.rejects(game.placeFromInventory('rock_river','tank',point(.5,.5),{coverage:'pour',points:[point(.2,.3)]}));
  await assert.rejects(game.placeFromInventory(pale,'tank',point(.5,.5),{coverage:'patch',points:[point(.2,.3)]}));
  const edited=JSON.parse(before);edited.events.at(-1).options.points[0].x=1.01;
  await assert.rejects(game.importSave(JSON.stringify(edited)));
  assert.equal(game.exportSave(),before);
});
