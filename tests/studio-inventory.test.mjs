import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameStore,studioBalance,catalog} from '../src/game.js';
import {studioSupplies,supplyForCare} from '../src/studio-supplies.js';
import {hardscapeItems} from '../src/studio-hardscape.js';
import {studioSells} from '../src/studio-inventory.js';

function setup(edition='studio',storage=new Map(),now=()=>new Date('2026-12-02T04:00:00Z')){
  const game=createGameStore({edition,now,indexedDB:null,locks:null,eventTarget:null,
    storage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
  return game;
}
const drop=(game,id,tank='tank',point,options)=>game.placeFromInventory(id,tank,point,options);

async function restoreRetiredFish(game,itemId,quantity){
  const save=JSON.parse(game.exportSave());
  const {at,day}=save.events.at(-1),item=catalog.find(({id})=>id===itemId);
  save.events.push({type:'stockPurchase',id:`old-${itemId}`,at,day,itemId,kind:'fish',amount:item.price*quantity,quantity});
  await game.importSave(JSON.stringify(save));
}

test('the register commits the complete cart once and leaves stock intact if any line fails',async()=>{
  const game=setup();
  await game.buyStock('tank',1);
  const plants={id:'anubias',quantity:2},sand={id:'sand_pale_5kg',quantity:3};
  await assert.rejects(game.buyStockCart([plants,{id:'tank',quantity:1}]));
  assert.deepEqual(game.getState().inventory,{tank:1});
  await game.buyStockCart([plants,sand],'receipt');
  await game.buyStockCart([plants,sand],'receipt');
  const reopened=setup();
  await reopened.importSave(game.exportSave());
  assert.deepEqual(reopened.getState().inventory,{tank:1,anubias:2,sand_pale_5kg:3});
});

test('empty studio keeps every shop purchase in inventory until placed, even without a tank',async()=>{
  const storage=new Map(),g=setup('studio',storage);
  await g.startEcology();assert.deepEqual(g.getState().inventory,{});assert.equal(g.getState().activeTankId,null);
  const store=[...catalog,...studioSupplies,...hardscapeItems].filter(studioSells);
  for(const item of store){assert.equal(g.purchaseIssue(item.id),'');await g.buy(item.id);}
  await g.buy('anubias');await g.buy('matrix');await g.buy('guppy','fish-order');await g.buy('guppy','fish-order');
  const loaded=setup('studio',storage).getState();
  assert.equal(loaded.balance,studioBalance);assert.equal(loaded.hasTank,false);assert.deepEqual(loaded.tanks,{});
  assert.equal(Object.keys(loaded.inventory).length,store.length);
  assert.equal(loaded.inventory.guppy,2);assert.equal(loaded.inventory.anubias,2);assert.equal(loaded.inventory.matrix,2);
  await assert.rejects(g.buy('tank'));await assert.rejects(drop(g,'neon'));assert.equal(g.getState().inventory.neon,1);
  assert.equal(setup('savings',storage).getState().balance,0);
  await assert.rejects(setup('savings',storage).importSave(g.exportSave()));
});

test('retired fish stay in old saves and can be placed but cannot be bought again',async()=>{
  const g=setup();
  await g.buy('tank');await drop(g,'tank');
  await restoreRetiredFish(g,'betta',2);
  await drop(g,'betta');
  const saved=g.exportSave();
  const reopened=setup();await reopened.importSave(saved);
  assert.deepEqual(reopened.getState().fish,['betta']);
  assert.equal(reopened.getState().inventory.betta,1);
  assert.match(reopened.purchaseIssue('betta'),/ngừng bán/);
  await assert.rejects(reopened.buy('betta'),/ngừng bán/);
  await assert.rejects(reopened.buyStock('betta',2),/ngừng bán/);
  await assert.rejects(reopened.buyStockCart([{id:'oranda',quantity:1},{id:'betta',quantity:1}]),/ngừng bán/);
  assert.equal(reopened.exportSave(),saved);
});

test('placing stock creates separate physical rooms, mounted equipment, plants at chosen spots and swimming fish',async()=>{
  const g=setup();
  for(const id of ['tank','tank_long','rotala','rotala','internal','internal','hangon','matrix','lamp_bar','guppy','guppy'])await g.buy(id);
  await drop(g,'tank','tank',{x:.14,z:.78});
  let t=g.getState().tanks.tank;
  assert.deepEqual([t.roomPosition,t.plants,t.fish,t.filterId,t.ecology.lighting.lit],[{x:.14,z:.78},[],[],null,false]);
  await g.buy('sand_pale');await drop(g,'sand_pale','tank',null,{coverage:'full'});
  await assert.rejects(drop(g,'matrix'));
  await assert.rejects(drop(g,'rotala','tank',{x:1.1,z:.4}));
  assert.equal(g.getState().inventory.rotala,2);
  await drop(g,'rotala','tank',{x:.31,z:.81});
  await assert.rejects(drop(g,'rotala'));
  await g.repositionItem('rotala','tank',{x:.87,z:.12},'move-leaves');
  await g.repositionItem('tank','tank',{x:.4,z:.32});
  await drop(g,'internal','tank',{x:.2,z:.9});
  await g.placeFromInventory('matrix','tank',null,{filterId:'internal'},'media');
  await g.placeFromInventory('matrix','tank',null,{filterId:'internal'},'media');
  await drop(g,'lamp_bar','tank',{x:.5,z:.27});
  await drop(g,'guppy','tank',null,{sex:'female',inBag:true});
  await assert.rejects(drop(g,'guppy','tank',null,{sex:'male',quarantine:true}));
  await g.buy('supply_quarantine');await g.habitat('fitQuarantine',undefined,'tank');
  await drop(g,'guppy','tank',null,{sex:'male',quarantine:true});
  t=g.getState().tanks.tank;
  assert.deepEqual(t.fish,['guppy']);assert.equal(t.ecology.welfare.quarantine.id,'guppy');assert.equal(t.filters.internal,1);
  assert.deepEqual(t.ecology.layout,{roomPosition:{x:.4,z:.32},positions:{rotala:{x:.87,z:.12},internal:{x:.2,z:.9},lamp_bar:{x:.5,z:.27}},rocks:[],substrate:'sand_pale',sandPatches:[]});
  await drop(g,'hangon');await assert.rejects(g.repositionItem('internal','tank',{x:.2,z:.5}));
  await drop(g,'tank_long','tank_long',{x:.83,z:.1});
  await g.buy('sand_pale');await drop(g,'sand_pale','tank_long',null,{coverage:'full'});
  await assert.rejects(drop(g,'internal','tank'));
  await drop(g,'internal','tank_long',{x:.52,z:.27});await drop(g,'rotala','tank_long',{x:.2,z:.81});
  assert.deepEqual(g.getState().inventory,{});
  const copy=setup();await copy.importSave(g.exportSave());assert.deepEqual(copy.getState(),g.getState());
});

test('bare studio glass has ambient room light only until a purchased lamp is mounted',async()=>{
  let time=Date.parse('2026-12-02T01:00:00Z');
  const g=setup('studio',new Map(),()=>new Date(time));await g.buy('tank');await drop(g,'tank');
  const light=()=>g.getState().ecology.lighting;
  assert.equal(light().builtIn,false);assert.equal(light().scheduledOn,true);assert.equal(light().effectivePercent,0);
  assert.equal(g.getState().ecology.husbandry.lightOn,false);
  await g.buy('lamp_clip');time+=3*3_600_000;
  assert.equal(g.getState().tanks.tank.lighting.gardenDose,0);assert.equal(light().lit,false);
  await drop(g,'lamp_clip','tank',{x:.1,z:0});assert.equal(light().lit,true);assert.ok(light().effectivePercent>0);
  time+=3_600_000;assert.ok(g.getState().tanks.tank.lighting.gardenDose>0);
  await g.recoverItem('lamp_clip','tank');assert.equal(light().lit,false);assert.equal(light().effectivePercent,0);
});

test('an installed lamp can be switched at night, restored from backup and returned to its old timer',async()=>{
  const clock=()=>new Date('2026-12-02T23:10:00+07:00');
  const g=setup('studio',new Map(),clock);
  await g.buy('tank');await drop(g,'tank');await g.buy('lamp_clip');await drop(g,'lamp_clip');
  const change=(mode,token)=>g.changeLamp('mode',mode,'tank','lamp_clip',token);
  await g.changeLamp('power',true,'tank','lamp_clip'); // Replayed by older v10 saves.
  const old=g.exportSave();
  const light=()=>g.getState().ecology.lighting;
  assert.equal(light().mode,'timer');assert.equal(light().lit,false);
  await change('on','night-switch');await change('on','night-switch');
  const saved=g.exportSave();
  assert.equal(JSON.parse(saved).events.filter(e=>e.id==='night-switch').length,1);
  assert.equal(light().lit,true);assert.ok(light().effectivePercent>0);
  const copy=setup('studio',new Map(),clock);await copy.importSave(saved);
  assert.deepEqual(copy.getState().ecology.lighting,light());
  await assert.rejects(change('brightness'));
  await assert.rejects(g.changeLamp('mode','off','tank','lamp_bar'));
  assert.equal(g.exportSave(),saved);
  await change('timer');assert.equal(light().lit,false);
  await copy.importSave(old);assert.deepEqual(copy.getState().ecology.lighting,light());
  await g.recoverItem('lamp_clip','tank');await assert.rejects(change('on'));
});

test('studio accessories, food and root tabs stay in inventory until installed on a usable target',async()=>{
  const g=setup();
  for(const supply of studioSupplies){
    assert.equal(supplyForCare(supply.action,supply.value),supply);
    await g.buy(supply.id);assert.equal(g.priceFor(supply.id),supply.price);
  }
  await g.buy('tank');await drop(g,'tank');let eco=g.getState().ecology;
  assert.equal(eco.garden.food.remaining,0);assert.equal(eco.upkeep.hasHeater,false);
  assert.equal(eco.upkeep.hasAirPump,false);assert.equal(eco.welfare.hasQuarantine,false);
  await assert.rejects(drop(g,'supply_stone'));
  await drop(g,'supply_airpump');await drop(g,'supply_skimmer');
  await drop(g,'supply_heater');await drop(g,'supply_cave');await drop(g,'supply_quarantine');
  await assert.rejects(g.habitat('fitHeater',undefined,'tank'));await assert.rejects(drop(g,'supply_stone'));
  await g.habitat('buyFood','small','tank','open-small');await g.habitat('buyFood','small','tank','open-small');
  await drop(g,'supply_food_large');assert.equal(g.getState().inventory.supply_food_large,undefined);
  await assert.rejects(drop(g,'supply_root_tab','tank',null,{patchKey:'rotala'}));
  await g.buy('sand_pale');await drop(g,'sand_pale','tank',null,{coverage:'full'});
  await g.buy('amazon_sword');await drop(g,'amazon_sword','tank',{x:.4,z:.6});
  await drop(g,'supply_root_tab','tank',null,{patchKey:'amazon_sword'});
  eco=g.getState().ecology;assert.equal(eco.plantHabitat.patches[0].rootTabDays,30);assert.equal(eco.garden.food.remaining,48);
  assert.equal(eco.upkeep.hasHeater,true);assert.equal(eco.upkeep.hasAirPump,true);assert.equal(eco.upkeep.hasSkimmer,true);
  assert.equal(eco.upkeep.cave,true);assert.equal(eco.welfare.hasQuarantine,true);
  const forged=JSON.parse(g.exportSave()),row=forged.events.find(e=>e.type==='placeInventory'&&e.itemId==='supply_heater');
  Object.assign(row,{type:'habitat',action:'fitHeater',amount:60000});
  await assert.rejects(g.importSave(JSON.stringify(forged)));
});

test('rocks and sand patches each move and return to stock independently, keeping planted roots supported',async()=>{
  const cache=new Map(),g=setup('studio',cache);
  await g.buy('tank');await drop(g,'tank','tank',{x:.25,z:.6});
  const layout=()=>g.getState().ecology.layout;
  assert.equal(layout().substrate,null);assert.deepEqual(layout().rocks,[]);assert.deepEqual(layout().sandPatches,[]);
  await g.buyStock('rock_slate',2);await g.buyStock('sand_pale',2);await g.buy('sand_dark');
  await g.buy('anubias');await g.buy('amazon_sword');await drop(g,'anubias','tank',{x:.8,z:.9});
  await assert.rejects(drop(g,'amazon_sword','tank',{x:.1,z:.2}),/cát/);
  for(const id of ['rock_slate','sand_pale']){
    assert.equal(g.placementIssue(id,'tank'),'');await assert.rejects(drop(g,id));assert.equal(g.getState().inventory[id],2);
  }
  await drop(g,'rock_slate','tank',{x:.1,z:.1});await drop(g,'rock_slate','tank',{x:.9,z:.9});
  const [rockA,rockB]=layout().rocks;
  assert.notEqual(rockA.key,rockB.key);assert.equal(rockA.id,rockB.id);
  await g.repositionItem(rockA.key,'tank',{x:.6,z:.5});await g.recoverItem(rockB.key,'tank','collect-rock');
  await g.recoverItem(rockB.key,'tank','collect-rock');await assert.rejects(g.recoverItem(rockB.key,'tank'));
  assert.equal(g.getState().inventory.rock_slate,1);assert.deepEqual(layout().rocks,[{...rockA,x:.6,z:.5}]);
  await drop(g,'rock_slate','tank',{x:.72,z:.3});assert.notEqual(layout().rocks[1].key,rockB.key);
  await drop(g,'sand_pale','tank',{x:.1,z:.1});await drop(g,'sand_pale','tank',{x:.85,z:.85});
  const [sandA,sandB]=layout().sandPatches;
  await assert.rejects(drop(g,'amazon_sword','tank',{x:.7,z:.12}),/cát/);
  await drop(g,'amazon_sword','tank',{x:.18,z:.23});
  await assert.rejects(g.recoverItem(sandA.key,'tank'),/rễ/);
  await assert.rejects(g.repositionItem(sandA.key,'tank',{x:.88,z:.88}),/rễ/);
  await g.repositionItem('amazon_sword','tank',{x:.81,z:.84});await g.recoverItem(sandA.key,'tank');
  await drop(g,'sand_dark','tank',null,{coverage:'full'});await g.recoverItem(sandB.key,'tank');
  await assert.rejects(g.recoverItem('sand_dark','tank'),/cát/);
  assert.equal(layout().substrate,'sand_dark');assert.deepEqual(layout().sandPatches,[]);
  assert.deepEqual(setup('studio',cache).getState().ecology.layout,layout());
  const good=g.exportSave(),tampered=JSON.parse(good);tampered.events.at(-1).itemId=rockB.key;
  await assert.rejects(g.importSave(JSON.stringify(tampered)));assert.equal(g.exportSave(),good);
});

test('buying and introducing a school is atomic, with real fish records and no partially added group',async()=>{
  const g=setup(),empty=setup();await empty.importSave(g.exportSave());assert.equal(empty.getState().hasTank,false);
  await g.buyStock('neon',6,'six-neons');await g.buyStock('neon',6,'six-neons');
  for(const n of [0,-1,1.5,Number.MAX_SAFE_INTEGER])await assert.rejects(g.buyStock('neon',n));
  await assert.rejects(g.buyStock('tank',2));await g.buy('tank');await drop(g,'tank');
  const introduce=(id,n,key)=>g.placeFromInventory(id,'tank',null,{quantity:n,inBag:false},key);
  const max=g.getState().capacity,school=Math.min(6,max);
  for(const n of [0,1.5,7])await assert.rejects(introduce('neon',n));
  await restoreRetiredFish(g,'betta',2);await assert.rejects(introduce('betta',2),/betta/);
  await g.buy('supply_quarantine');await drop(g,'supply_quarantine');
  await assert.rejects(drop(g,'neon','tank',null,{quantity:2,quarantine:true}),/từng con/);
  await g.buyStock('neon',25);await assert.rejects(introduce('neon',31));await assert.rejects(introduce('neon',max+1),/đầy/);
  assert.equal(g.getState().fish.length,0);assert.equal(g.getState().inventory.neon,31);
  await introduce('neon',school,'first-school');await introduce('neon',school,'first-school');
  const s=g.getState();assert.equal(s.inventory.neon,31-school);assert.equal(s.fish.length,school);
  assert.equal(s.tanks.tank.fishLife.fish.length,school);assert.equal(s.tanks.tank.breeding.sexes.length,school);
  const restored=setup();await restored.importSave(g.exportSave());assert.deepEqual(restored.getState(),s);
});

test('food can be stocked and poured in large player-chosen quantities without erasing usable food',async()=>{
  const g=setup();await g.buyStock('supply_food_large',1000);
  await g.buy('tank');await drop(g,'tank');await g.buy('supply_food_small');await drop(g,'supply_food_small');
  await assert.rejects(drop(g,'supply_food_large','tank',null,{quantity:1001}));
  assert.equal(g.getState().ecology.garden.food.remaining,12);
  await g.placeFromInventory('supply_food_large','tank',null,{quantity:800},'pour');
  await g.placeFromInventory('supply_food_large','tank',null,{quantity:800},'pour');
  assert.equal(g.getState().inventory.supply_food_large,200);assert.equal(g.getState().ecology.garden.food.remaining,28812);
  const tampered=JSON.parse(g.exportSave());tampered.events.at(-1).options.quantity=1001;
  await assert.rejects(g.importSave(JSON.stringify(tampered)));
});

test('studio feeding uses chosen spoons exactly, including immediate second meals, empty tanks and unclaimed scraps',async()=>{
  let time=Date.parse('2026-12-02T04:00:00Z');
  const g=setup('studio',new Map(),()=>new Date(time)),state=()=>g.getState();
  await assert.rejects(g.feedSpoons(1,'tank'));await g.buy('tank');await drop(g,'tank');
  await g.buyStock('supply_food_small',5);await assert.rejects(g.feedSpoons(1,'tank'));
  await drop(g,'supply_food_small','tank',null,{quantity:5});assert.equal(state().canFeed,true);
  await g.feedSpoons(3,'tank','empty-tank');await g.feedSpoons(3,'tank','empty-tank');
  assert.equal(state().ecology.garden.food.remaining,57);assert.equal(state().ecology.husbandry.uneatenSpoons,3);
  assert.equal(state().ecology.husbandry.eatenSpoons,0);assert.equal(state().feedCount,1);
  await g.buyStock('neon',6);await drop(g,'neon','tank',null,{quantity:6,inBag:false});
  const reserve=()=>state().ecology.garden.food.remaining;
  for(const bad of [0,-1,1.5,58,NaN,'2'])await assert.rejects(g.feedSpoons(bad,'tank'));
  await assert.rejects(g.feedSpoons(2,'tank_bow'));assert.equal(reserve(),57);
  await g.feedSpoons(7,'tank');let m=state().ecology.husbandry;
  assert.ok(m.eatenSpoons>0&&m.eatenSpoons<=7);assert.equal(m.uneatenSpoons,7-m.eatenSpoons);
  await g.feed('old-shortcut','tank','large');assert.equal(reserve(),47);assert.equal(state().ecology.husbandry.lastSpoons,3);
  await g.feedSpoons(47,'tank');m=state().ecology.husbandry;
  assert.equal(m.lastSpoons,47);assert.ok(m.satiety<=100&&m.satiety>=95);
  assert.ok(m.uneatenSpoons>40);assert.equal(reserve(),0);assert.equal(state().canFeed,false);
  const heavy=m.leftovers;assert.ok(heavy>100);await assert.rejects(g.feedSpoons(1,'tank'));
  time+=2*3_600_000;
  assert.ok(state().ecology.husbandry.leftovers<heavy);assert.ok(state().tanks.tank.garden.decomposedFood>0);
  assert.ok(state().tanks.tank.environment.water.ammonia>0);
  const heavyWater=state().tanks.tank.environment.water;
  const light=JSON.parse(g.exportSave());light.events=light.events.filter(e=>!(e.type==='studioFeed'&&e.spoons===47));
  const clean=setup('studio',new Map(),()=>new Date(time));await clean.importSave(JSON.stringify(light));
  const mildWater=clean.getState().tanks.tank.environment.water;
  assert.ok(heavyWater.oxygen<mildWater.oxygen);assert.ok(heavyWater.ammonia>mildWater.ammonia);
  await g.habitat('takeWaterSample',undefined,'tank');await g.removeLeftovers('tank');
  assert.equal(state().ecology.husbandry.leftovers,0);assert.equal(reserve(),0);
  const tampered=JSON.parse(g.exportSave());tampered.events.find(e=>e.type==='studioFeed').spoons=1000;
  await assert.rejects(g.importSave(JSON.stringify(tampered)));
});

test('invalid studio placements and purchases do not change inventory, including on backup replay',async()=>{
  const g=setup();
  await g.buy('tank','first-before-start');await drop(g,'tank');
  await restoreRetiredFish(g,'betta',2);await drop(g,'betta');
  await assert.rejects(drop(g,'betta'));assert.equal(g.getState().inventory.betta,1);
  await g.buy('sand_dark');await drop(g,'sand_dark','tank',null,{coverage:'full'});
  await g.buy('rotala');await drop(g,'rotala','tank',{x:.2,z:.66});
  const before=g.exportSave();
  for(const mutate of [
    rows=>{rows.at(-1).position.x=2;},
    rows=>{rows.at(-1).tankId='tank_bow';},
    rows=>{rows.at(-1).itemId='anubias';},
    rows=>{rows.find(row=>row.type==='stockPurchase').amount=1;},
    rows=>{rows.at(-1).options={quarantine:true};}
  ]){
    const save=JSON.parse(before);mutate(save.events);await assert.rejects(g.importSave(JSON.stringify(save)));
    assert.equal(g.exportSave(),before);
  }
  const savings=setup('savings');
  await savings.deposit(200000);await savings.buy('tank');
  assert.deepEqual(savings.getState().plants,[]);assert.equal(savings.getState().balance,0);
  await assert.rejects(savings.placeFromInventory('tank','tank'));
});
