import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore} from '../src/game.js';
import {Box3,Vector3} from 'three';
import {roomPlacementIssue,roomSuggestedPoint,roomSuggestedSupport,roomFootprints,ROOM_WIDTH,ROOM_DEPTH} from '../src/studio-room-layout.js';
import {studioStands,standDesigns,standSupportsTank,tankBase} from '../src/stand-specs.js';
import {modelStand} from '../src/stand-models.js';
import {tankFilmBit} from '../src/tank-film.js';

const now=()=>new Date('2026-12-02T04:00:00.000Z');
const key='thuy-canh.habitat.v1';
function store(saved=new Map(),edition='studio'){
  return createGameStore({edition,now,indexedDB:null,locks:null,eventTarget:null,
    storage:{getItem:id=>saved.get(id)??null,setItem:(id,value)=>saved.set(id,value)}});
}
const place=(g,id,point)=>g.placeFromInventory(id,id,point);
const move=(g,id,point)=>g.repositionItem(id,id,point);
const collect=(g,id)=>g.recoverItem(id,id);
const f=(x,z,rotation=0)=>({x,z,rotation});

test('room furnishings are placed once without spending or replacing a stored aquarium',async()=>{
  const memory=new Map(),g=store(memory),balance=g.getState().balance;
  const stand='stand_long',id='tank_long',point=f(.31,.71,.4);
  await assert.rejects(g.furnishRoom('guppy',point),/Chỉ đặt hồ/);
  await assert.rejects(g.furnishRoom(stand,f(0,0)),/chạm tường/);
  assert.deepEqual(g.getState().inventory,{});
  await g.furnishRoom(stand,point,'qa-place-stand');
  await g.furnishRoom(stand,point,'qa-place-stand');
  await assert.rejects(g.furnishRoom(stand,f(.7,.7)));
  await g.furnishRoom(id,{...point,standId:stand});
  await g.setTankFilm(id,'back',true);
  await collect(g,id);
  await g.furnishRoom(id,f(.72,.68));
  const state=store(memory).getState();
  assert.equal(state.balance,balance);
  assert.deepEqual(state.inventory,{});
  assert.equal(state.tanks[id].blackFilm,tankFilmBit('back'));
  assert.equal(state.tanks[id].standId,null);
  assert.deepEqual(state.stands[stand].roomPosition,{x:.31,z:.71});
  const restored=store();await restored.importSave(g.exportSave());
  assert.deepEqual(restored.getState(),state);
});

test('suggested aquarium support prefers the nearest empty stand that fits the tank',()=>{
  const stand=(id,x,z,rotation)=>({id,roomPosition:{x,z},roomRotation:rotation});
  const state={stands:{
    stand_cube:stand('stand_cube',.48,.5,0),stand_alloy124:stand('stand_alloy124',.60,.5,Math.PI/2),
    stand_walnut126:stand('stand_walnut126',.26,.7,.7)
  },tanks:{}};
  assert.deepEqual(roomSuggestedSupport(state,'tank_clear120'),{x:.6,z:.5,rotation:Math.PI/2,standId:'stand_alloy124'});
  state.tanks.tank_long={id:'tank_long',standId:'stand_alloy124'};
  assert.equal(roomSuggestedSupport(state,'tank_clear120').standId,'stand_walnut126');
  state.tanks.tank={id:'tank',standId:'stand_walnut126'};
  assert.equal(roomSuggestedSupport(state,'tank_clear120'),null);
});

test('black film belongs to each installed tank, with independent faces and backup persistence',async()=>{
  const memory=new Map(),g=store(memory);
  for(const [id,point] of [['tank',f(.3,.45)],['tank_bow',f(.69,.5)]]){
    await g.buy(id);await place(g,id,point);
  }
  await g.setTankFilm('tank_bow','front',true);
  await g.setTankFilm('tank_bow','back',true);
  await g.setTankFilm('tank_bow','front',false);
  await assert.rejects(g.setTankFilm('tank','left',true),/chọn lại hồ/);
  await assert.rejects(g.setTankFilm('tank_bow','top',true),/Mặt kính/);
  await assert.rejects(g.setTankFilm('tank_bow','back','true'),/trạng thái/);
  await g.selectTank('tank');
  await g.setTankFilm('tank','left',true);
  await g.setTankFilm('tank','bottom',true);
  await collect(g,'tank');
  await place(g,'tank',f(.33,.65,Math.PI/2));
  const restored=store(memory).getState(),backup=store();
  assert.equal(restored.tanks.tank.blackFilm,tankFilmBit('left')|tankFilmBit('bottom'));
  assert.equal(restored.tanks.tank_bow.blackFilm,tankFilmBit('back'));
  await backup.importSave(g.exportSave());
  assert.deepEqual(backup.getState().tanks,restored.tanks);
  const forged=JSON.parse(g.exportSave());
  forged.events.find(event=>event.type==='studioTankFilm').face='__proto__';
  await assert.rejects(backup.importSave(JSON.stringify(forged)));
});

test('independent furniture purchases, floor placement, rotated support, detach and return to stock',async()=>{
  const cache=new Map(),g=store(cache);
  await g.buy('tank_long');assert.deepEqual(g.getState().inventory,{tank_long:1});
  await g.buy('stand_long');await assert.rejects(g.buy('stand_long'));await assert.rejects(g.buyStock('stand_cube',2));
  await place(g,'stand_long',f(.29,.31,Math.PI/2));
  assert.equal(g.getState().hasTank,false);assert.equal(g.getState().inventory.tank_long,1);
  const id='tank_long',standId='stand_long';
  await place(g,id,f(.72,.70));assert.equal(g.getState().tanks[id].standId,null);
  await g.buy('guppy');await g.placeFromInventory('guppy',id,null,{inBag:false});
  await assert.rejects(move(g,id,f(.29,.31)),/chỗ|đang có/i);
  await move(g,id,{...f(.1,.9),standId});
  let s=g.getState();assert.deepEqual(s.tanks[id].roomPosition,s.stands[standId].roomPosition);
  assert.equal(s.tanks[id].roomRotation,Math.PI/2);assert.deepEqual(s.tanks[id].fish,['guppy']);
  await assert.rejects(move(g,standId,f(.1,.1)),/Dời hồ/);
  await assert.rejects(collect(g,standId),/Dời hồ/);await assert.rejects(collect(g,id),/Chuyển cá/);
  await g.buy('stand_bow');await place(g,'stand_bow',f(.75,.40));
  await move(g,id,{...f(.75,.4),standId:'stand_bow'});
  assert.equal(g.getState().tanks[id].standId,'stand_bow');
  await assert.rejects(move(g,id,{...f(.75,.4),standId:'stand_cube'}),/không vừa/);
  await move(g,id,{...f(.70,.75,.2),standId:null});await collect(g,standId);
  s=store(cache).getState();assert.equal(s.inventory[standId],1);assert.equal(s.tanks[id].standId,null);
  assert.deepEqual(s.tanks[id].fish,['guppy']);assert.equal(s.stands[standId],undefined);
  const backup=g.exportSave(),copy=store();await copy.importSave(backup);assert.deepEqual(copy.getState(),s);
  const bad=JSON.parse(backup);bad.events.find(e=>e.position?.standId===standId).position.standId='stand_cube';
  await assert.rejects(g.importSave(JSON.stringify(bad)));assert.equal(g.exportSave(),backup);
  await assert.rejects(store(new Map(),'savings').importSave(backup));
});

test('cross-model support follows the actual deck and is exclusive even for two compatible sizes',async()=>{
  const compatible={stand_cube:['tank'],stand_long:['tank_long'],stand_bow:['tank','tank_long','tank_bow']};
  for(const [stand,ids] of Object.entries(compatible))
    for(const id of ['tank','tank_long','tank_bow'])assert.equal(standSupportsTank(stand,id),ids.includes(id));
  const g=store();for(const id of ['stand_bow','tank','tank_long'])await g.buy(id);
  await place(g,'stand_bow',f(.4,.5,-.8));
  await place(g,'tank',{...f(.4,.5),standId:'stand_bow'});
  assert.equal(g.getState().tanks.tank.roomRotation,-.8);
  await assert.rejects(place(g,'tank_long',{...f(.4,.5),standId:'stand_bow'}),/đang có hồ/);
  assert.equal(g.getState().inventory.tank_long,1);
  await move(g,'tank',f(.72,.25));
  await place(g,'tank_long',{...f(.4,.5),standId:'stand_bow'});
  assert.equal(g.getState().tanks.tank_long.standId,'stand_bow');
});

test('every tank has multiple stands and new mesh bounds agree with the placement footprints',()=>{
  for(const id of Object.keys(roomFootprints).filter(id=>tankBase(id)))
    assert.ok(studioStands.filter(s=>standSupportsTank(s.id,id)).length>=2,id);
  assert.equal(standSupportsTank('stand_nano_post','tank'),false);
  assert.equal(standSupportsTank('stand_matte94','tank_bow'),false);
  assert.equal(standSupportsTank('stand_bow_walnut','tank_bow'),true);
  assert.equal(standSupportsTank('stand_matte94','tank_clear120'),false);
  assert.equal(standSupportsTank('stand_alloy124','tank_clear120'),true);
  for(const [id,design] of Object.entries(standDesigns)){
    const model=modelStand(design),shape=roomFootprints[id];
    const box=new Box3().setFromObject(model,true);
    const size=box.getSize(new Vector3()),centre=box.getCenter(new Vector3());
    const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${id}: ${a} does not match ${b}`);
    close(box.min.y,0);close(size.x,shape.width);close(size.y,shape.height);
    close(size.z,shape.depth);close(centre.z,shape.offsetZ);
    close(model.getObjectByName('TankSeat').position.y,box.max.y);
    close(model.getObjectByName('ServiceShelf').position.y,design.shelfHeight/100);
    assert.ok(model.children.filter(o=>o.isMesh).length<=6,id);
  }
});

test('a full-size tank can switch between new supports and restores the matching stand from backup',async()=>{
  const g=store(),id='tank_clear120',metal='stand_alloy124',wood='stand_walnut126';
  for(const item of [metal,wood,'stand_slat96',id])await g.buy(item);
  await place(g,metal,f(.26,.34,Math.PI/2));
  await place(g,wood,f(.73,.40,-.4));
  await place(g,'stand_slat96',f(.5,.79));
  await assert.rejects(place(g,id,{...f(.5,.79),standId:'stand_slat96'}),/không vừa/);
  await place(g,id,{...f(.26,.34),standId:metal});
  await move(g,id,{...f(.73,.40),standId:wood});
  const restored=store();await restored.importSave(g.exportSave());
  assert.equal(restored.getState().tanks[id].standId,wood);
  assert.equal(restored.getState().tanks[id].roomRotation,-.4);
});

test('tank storage retains open food, aquascape and equipment and selects the next displayed tank',async()=>{
  const g=store();for(const id of ['tank','tank_bow','anubias','rock_slate','supply_food_small','internal'])await g.buy(id);
  await place(g,'tank_bow',f(.25,.35));await place(g,'tank',f(.65,.62));
  await g.placeFromInventory('anubias','tank',{x:.31,z:.32});
  await g.placeFromInventory('rock_slate','tank',{x:.13,z:.74});
  await g.placeFromInventory('supply_food_small','tank');
  await g.placeFromInventory('internal','tank',{x:.5,z:0});
  await collect(g,'tank');assert.equal(g.getState().activeTankId,'tank_bow');
  const copy=store();await copy.importSave(g.exportSave());
  await place(copy,'tank',f(.56,.72));
  const restored=copy.getState().tanks.tank;
  assert.equal(restored.garden.food.remaining,12);assert.equal(restored.filterId,'internal');
  assert.equal(restored.rocks.length,1);assert.deepEqual(restored.plants,['anubias']);
  assert.deepEqual(restored.positions.anubias,{x:.31,z:.32});
});

test('wall and furniture clearance use oriented footprints rather than centre distance',async()=>{
  const g=store();await g.buy('stand_long');await place(g,'stand_long',f(.5,.5));
  await g.buy('tank_long');
  const x=.5+.63/ROOM_WIDTH;
  assert.ok(roomPlacementIssue(g.getState(),'tank_long',f(x,.5,0)));
  assert.equal(roomPlacementIssue(g.getState(),'tank_long',f(x,.5,Math.PI/2)),'');
  assert.ok(roomPlacementIssue(g.getState(),'tank_long',f(.01,.5,0)));
  for(const p of [{x:.3,z:.3,rotation:NaN},{x:3,z:.5},{x:.5,z:.5,y:14}]){
    assert.ok(g.placementIssue('tank_long','tank_long',{},p));await assert.rejects(place(g,'tank_long',p));
  }
  const proposed=roomSuggestedPoint(g.getState(),'tank_long',f(.5,.5));
  assert.ok(proposed);assert.equal(roomPlacementIssue(g.getState(),'tank_long',proposed),'');
  await place(g,'tank_long',proposed);
});

test('suggested floor spot checks stationary footprints once and still picks the nearest legal grid point',()=>{
  let reads=0;
  const fixture=(id,x,z,rotation)=>({id,roomRotation:rotation,get roomPosition(){reads++;return {x,z};}});
  const state={stands:{stand_long:fixture('stand_long',.5,.5,.42),stand_bow:fixture('stand_bow',.5,.24,-.81)},
    tanks:{tank_long:fixture('tank_long',.52,.64,1.1),tank:fixture('tank',.38,.33,-.2)}};
  const preferred={x:.5,z:.5,rotation:.64};
  const point=roomSuggestedPoint(state,'tank_bow',preferred);
  assert.ok(reads<=8);
  let nearest=null,distance=Infinity;
  for(let row=1;row<36;row++)for(let col=1;col<44;col++){
    const p={x:col/44,z:row/36,rotation:preferred.rotation};
    const d=((p.x-preferred.x)*ROOM_WIDTH)**2+((p.z-preferred.z)*ROOM_DEPTH)**2;
    if(d<distance&&!roomPlacementIssue(state,'tank_bow',p)){distance=d;nearest=p;}
  }
  assert.deepEqual(point,nearest);
});

test('v1.0 bundled sets split once, overlapping homes find space and unplaced set retains both stock items',async()=>{
  const make=(type,id,details)=>({type,id,at:now().toISOString(),day:'2026-12-02',...details});
  const entries=[make('studioOpening','studio-opening',{})];
  for(const [i,[id,amount]] of [['tank',200000],['tank_long',360000],['tank_bow',520000]].entries()){
    entries.push(make('stockPurchase','buy'+i,{itemId:id,amount,kind:'tank'}));
    if(i<2)entries.push(make('placeInventory','set'+i,{itemId:id,tankId:id,position:{x:.5,z:.5}}));
  }
  entries.push(make('stockPurchase','animal',{itemId:'swordtail',kind:'fish',amount:15000}),
    make('placeInventory','introduce',{itemId:'swordtail',tankId:'tank_long',options:{inBag:false,sex:'female'}}));
  const legacy={version:9,events:entries};
  const cache=new Map([[key,JSON.stringify(legacy)]]),g=store(cache);
  const before=g.getState();assert.deepEqual(before.inventory,{tank_bow:1,stand_bow:1});
  assert.equal(before.tanks.tank.standId,'stand_cube');assert.equal(before.tanks.tank_long.standId,'stand_long');
  assert.notDeepEqual(before.stands.stand_cube.roomPosition,before.stands.stand_long.roomPosition);
  for(const tank of Object.values(before.tanks))assert.deepEqual(tank.roomPosition,before.stands[tank.standId].roomPosition);
  assert.equal(before.spent,200000+360000+520000+15000);assert.deepEqual(before.tanks.tank_long.fish,['swordtail']);
  await g.startEcology();await g.startEcology();const raw=JSON.parse(cache.get(key));
  assert.equal(raw.version,10);assert.equal(raw.events.filter(e=>e.type==='separateFurniture').length,1);
  const copy=store();await copy.importSave(JSON.stringify({...legacy,format:'thuy-canh'}));assert.deepEqual(copy.getState(),before);
  await place(copy,'stand_bow',f(.65,.83));await place(copy,'tank_bow',{...f(.65,.83),standId:'stand_bow'});
  assert.equal(copy.getState().tanks.tank_bow.standId,'stand_bow');assert.deepEqual(copy.getState().inventory,{});
  const duplicate=JSON.parse(copy.exportSave());duplicate.events.push(make('separateFurniture','again',{}));
  await assert.rejects(copy.importSave(JSON.stringify(duplicate)));
});
