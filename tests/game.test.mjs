import assert from 'node:assert/strict';
import test from 'node:test';
import { createGameStore, limits, catalog } from '../src/game.js';

const legacyKey = 'aqua-savings.game.v1';
const currentKey = 'aqua-savings.game.v2';
const day = 86_400_000;
const start = Date.parse('2026-11-20T03:00:00.000Z');

function fixture() {
  let time = start;
  const values = new Map();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const options = { storage, now: () => new Date(time), locks: null, indexedDB: null, eventTarget: null };
  return { game: createGameStore(options), options, storage, at: value => { time = +new Date(value); } };
}

async function saveDays(f, count) {
  for (let i = 0; i < count; i++) {
    f.at(start + i * day);
    await f.game.deposit(50_000);
  }
}

test('an Android clock anchor supplies the saving day across store restarts', async () => {
  const f = fixture();
  let nativeTime = Date.parse('2026-08-10T16:59:00.000Z');
  const previous = globalThis.AquaSaveAndroid;
  globalThis.AquaSaveAndroid = { savingsTimeMillis: () => nativeTime };
  try {
    const options = { ...f.options, now: undefined };
    const game = createGameStore(options);
    await game.deposit(limits.dailyDeposit, '', undefined, limits.dailyDeposit);
    assert.equal(game.getState().transactions[0].day, '2026-08-10');
    await assert.rejects(createGameStore(options).deposit(1));
    nativeTime += 60_000;
    assert.equal(createGameStore(options).getState().remainingToday, limits.dailyDeposit);
  } finally {
    if (previous === undefined) delete globalThis.AquaSaveAndroid;
    else globalThis.AquaSaveAndroid = previous;
  }
});

test('cash count shown before a concurrent deposit cannot overwrite the new balance', async () => {
  const { game } = fixture();
  await game.deposit(10_000);
  const displayed = game.getState().balance;
  await game.deposit(5_000);
  await assert.rejects(game.reconcile(8_000, 'cash-count', displayed), /Số dư vừa thay đổi/);
  assert.equal(game.getState().balance, 15_000);
});

test('startup repairs a stale local mirror from the authoritative ledger without changing an existing hunt', async () => {
  const f=fixture(), g=f.game;
  await g.deposit(1_000_000);
  await g.buy('tank_long');
  await g.buy('datnoid');
  await g.buy('neon',undefined,'tank_long',undefined,JSON.stringify(g.stockingRisks('neon')));
  const expected=g.getState(), authoritative=f.storage.getItem(currentKey);
  const stale=fixture();
  await stale.game.deposit(210_000);
  const cached=new Map([['https://aquasave.invalid/ledger/v2',authoritative]]);
  const cache={
    match:async key=>cached.has(key)?new Response(cached.get(key)):undefined,
    put:async(key,value)=>cached.set(key,await value.text()),
  };
  const globals={window:{},localStorage:stale.storage,caches:{open:async()=>cache}};
  const previous=new Map(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  try {
    for (const [key,value] of Object.entries(globals)) Object.defineProperty(globalThis,key,{configurable:true,value});
    const store=createGameStore({...stale.options,locks:{request:(_key,fn)=>fn()}});
    assert.equal(store.getState().balance,210_000);
    assert.ok(expected.ecology.nextHuntAt);
    assert.deepEqual(await store.startEcology(),expected);
    assert.deepEqual(store.getState(),expected);
    assert.deepEqual(await store.startEcology(),expected);
    assert.equal(stale.storage.getItem(currentKey),authoritative);
    assert.equal(cached.get('https://aquasave.invalid/ledger/v2'),authoritative);
  } finally {
    for (const [key,descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  }
});

test('start empty, four savings of 50k still buy the first tank', async () => {
  const f = fixture(), g = f.game;
  const initial = g.getState();
  assert.deepEqual([initial.balance, initial.saved, initial.spent, initial.hasTank, initial.capacity], [0, 0, 0, false, 0]);
  assert.deepEqual([initial.fish, initial.plants, initial.filterId, initial.canFeed], [[], [], null, false]);
  assert.equal(Object.hasOwn(initial, 'credits'), false);
  assert.equal(catalog.find(item => item.id === 'tank').price, 200_000);
  for (const id of ['goldfish', 'java_fern', 'hangon', 'matrix']) await assert.rejects(g.buy(id), /mua hồ/);
  await assert.rejects(g.feed(), /có cá/);
  await assert.rejects(g.deposit(1_000_000_000), /20.000.000/);
  await saveDays(f, 3);
  await assert.rejects(g.buy('tank'), /50.000/);
  f.at(start + day * 3);
  await g.deposit(50_000);
  const tank = await g.buy('tank');
  assert.deepEqual([tank.balance, tank.saved, tank.spent, tank.hasTank, tank.capacity, tank.streak], [0, 200_000, 200_000, true, 6, 4]);
  assert.deepEqual(tank.fish, []);
  assert.equal(tank.canFeed, false);
  await assert.rejects(g.buy('tank'), /đã sở hữu/);
  assert.deepEqual(createGameStore(f.options).getState(), tank);
});

test('ordinary six-figure and million-dong deposits buy a tank on the first day', async () => {
  const g=fixture().game;
  await g.deposit(100_000);
  await g.deposit(500_000);
  await g.deposit(1_000_000);
  const tank=await g.buy('tank');
  assert.deepEqual([tank.saved,tank.balance,tank.hasTank],[1_600_000,1_400_000,true]);
  assert.equal(tank.remainingToday,18_400_000);
});

test('large daily totals need a matching cash recount even when split or adjusted', async () => {
  const f = fixture(), g = f.game, other = createGameStore(f.options);
  await g.deposit(1_800_000);
  await g.deposit(200_000);
  await g.reconcile(1_900_000);
  for (const counted of [undefined, 200_000, 2_100_000, '2200000'])
    await assert.rejects(g.deposit(200_000, '', undefined, counted), /đếm lại/);
  const race = await Promise.allSettled([
    g.deposit(200_000, 'Thưởng', 'bonus', 2_200_000),
    other.deposit(200_000, 'Bỏ ống', 'extra', 2_200_000),
  ]);
  assert.equal(race.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(g.getState().balance,2_100_000);
  const snapshot = JSON.parse(g.exportSave());
  const accepted = snapshot.events.at(-1);
  assert.equal(accepted.countedToday,2_200_000);
  assert.deepEqual(await other.deposit(200_000, accepted.label, accepted.id, 2_200_000),g.getState());
  assert.deepEqual(await fixture().game.importSave(JSON.stringify(snapshot)),g.getState());
  delete accepted.countedToday;
  await assert.rejects(other.importSave(JSON.stringify(snapshot)),/không hợp lệ/);
});

test('split deposits, concurrent attempts and retries never exceed the game guardrail', async () => {
  const f = fixture(), g = f.game, other = createGameStore(f.options);
  await g.deposit(19_970_000, 'Thưởng', 'first', 19_970_000);
  assert.equal((await other.deposit(19_970_000, 'Thưởng', 'first', 19_970_000)).remainingToday, 30_000);
  const race = await Promise.allSettled([g.deposit(30_000, '', 'x',20_000_000), other.deposit(30_000, '', 'y',20_000_000)]);
  assert.equal(race.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(g.getState().balance, 20_000_000);
  assert.equal(g.getState().remainingToday, 0);
  await assert.rejects(g.deposit(1), /20.000.000/);
  f.at(start + 3 * day);
  assert.equal(g.getState().remainingToday, 20_000_000);
  assert.equal(g.getState().streak, 0);
});

test('the Vietnam midnight is fixed across host time zones and rollback blocks extra deposits', async () => {
  const f = fixture(), g = f.game;
  f.at('2026-11-20T16:59:59.999Z');
  await g.deposit(50_000);
  f.at('2026-11-20T17:00:00.000Z');
  await g.deposit(3_000);
  assert.equal(g.getState().todaySaved, 3_000);
  assert.deepEqual(g.getState().transactions.map(t => t.day), ['2026-11-21', '2026-11-20']);
  assert.equal(g.getState().streak, 2);
  f.at('2026-11-22T10:00:00Z');
  await g.setGoal('Đi biển', 500_000);
  f.at('2026-11-20T17:30:00Z');
  assert.equal(g.getState().clockBehind, true);
  assert.equal(g.getState().remainingToday, 0);
  await assert.rejects(g.deposit(1), /đồng hồ/);
});

test('cash reconciliation only reduces live funds and preserves deposits, spending and cap', async () => {
  const f = fixture(), g = f.game;
  await g.deposit(50_000);
  const corrected = await g.reconcile(30_000, 'count1');
  assert.deepEqual([corrected.balance, corrected.saved, corrected.adjusted, corrected.spent, corrected.remainingToday], [30_000, 50_000, 20_000, 0, 19_950_000]);
  assert.deepEqual([corrected.transactions[0].type, corrected.transactions[0].amount, corrected.transactions[0].label], ['adjustment', 20_000, 'Điều chỉnh sau khi kiểm quỹ']);
  assert.deepEqual(await g.reconcile(30_000, 'count1'), corrected);
  for (const n of [30_001, 30_000, -1, 1.5, NaN, Infinity, '20']) await assert.rejects(g.reconcile(n));
  await assert.rejects(g.deposit(20_000_000, '', undefined, 20_000_000));
  assert.equal((await g.reconcile(0)).balance, 0);
});

test('freshwater products have distinct IDs, prices in đồng and the expected selection of fish and equipment', () => {
  assert.equal(new Set(catalog.map(item=>item.id)).size,catalog.length);
  assert.ok(catalog.every(item=>Number.isSafeInteger(item.price)&&item.price>0));
  for(const [kind,count] of Object.entries({tank:8,fish:74,plant:10,filter:5,media:1,lamp:3}))
    assert.equal(catalog.filter(item=>item.kind===kind).length,count);
  assert.equal(catalog.filter(item=>item.kind==='fish'&&!item.studioOnly).length,38);
});

test('purchased fish, filters and their Matrix contents remain in the right tank', async () => {
  const f=fixture(),g=f.game;
  await saveDays(f,40);
  await g.buy('tank');
  await g.buy('anubias');
  await assert.rejects(g.buy('anubias'),/đã có/);
  await assert.rejects(g.buy('datnoid'),/hồ suối/);
  await assert.rejects(g.buy('matrix'),/lọc/);
  await g.buy('internal');
  await g.buy('matrix');
  await assert.rejects(g.buy('matrix'),/đã đầy/);
  await g.buy('hangon');
  assert.equal(g.getState().matrixCount,0);
  await g.buy('matrix');await g.buy('matrix');
  assert.equal(g.getState().capacity,12);
  await g.installFilter('internal','tank');
  assert.deepEqual(g.getState().filters,{internal:1,hangon:2});
  assert.equal(g.getState().matrixCount,1);
  for(let i=0;i<9;i++)await g.buy('swordtail');
  await assert.rejects(g.buy('goldfish'),/đầy/);
  const fed=await g.feed();
  await assert.rejects(g.feed(),/còn no/);
  await g.buy('tank_long');
  assert.equal(g.getState().fish.length,0);
  await g.buy('datnoid');
  await g.feed();
  await assert.rejects(g.buy('matrix',undefined,'tank','internal'));
  await g.selectTank('tank');
  assert.deepEqual(g.getState().fish,Array(9).fill('swordtail'));
  assert.equal(g.getState().lastFedAt,fed.lastFedAt);
  assert.equal(g.getState().matrixCount,1);
  f.at(fed.feedReadyAt);
  assert.equal((await g.feed()).feedCount,2);
});

test('a v2 reef ledger migrates in place without changing any recorded spending',async()=>{
  const f=fixture();
  await saveDays(f,8);
  const record=JSON.parse(f.game.exportSave());
  const {at,day}=record.events.at(-1);
  const old=[['tank','tank',200000],['clownfish','fish',15000],['coral','decor',20000],['filter','filter',25000],['filter','filter',50000]];
  record.version=2;
  record.events.push(...old.map(([itemId,kind,amount],i)=>({id:'old'+i,type:'purchase',itemId,kind,amount,at,day,label:itemId})));
  f.storage.setItem(currentKey,JSON.stringify(record));
  const s=f.game.getState();
  assert.equal(s.balance,90000);assert.equal(s.spent,310000);
  assert.deepEqual(s.fish,['swordtail']);assert.deepEqual(s.plants,['anubias']);assert.equal(s.filterId,'hangon');
  assert.deepEqual(s.filters,{internal:0,hangon:0});
  const imported=fixture();imported.at(at);
  assert.deepEqual(await imported.game.importSave(JSON.stringify(record)),s);
  await f.game.buy('matrix');
  assert.equal(JSON.parse(f.storage.getItem(currentKey)).version,9);
});

test('v3 migration keeps recorded amounts and permits additional same-day savings after upgrade', async () => {
  const f=fixture(), g=f.game;
  await g.deposit(50_000);
  const old=JSON.parse(g.exportSave());old.version=3;
  const previous=await g.importSave(JSON.stringify(old));
  assert.equal(previous.balance,50_000);
  f.storage.setItem(currentKey,JSON.stringify(old));
  assert.equal((await g.deposit(600_000)).saved,650_000);
  assert.equal(JSON.parse(f.storage.getItem(currentKey)).version,9);
  const corrupt=structuredClone(old);
  corrupt.events.push({...old.events[0],id:'extra',amount:1});
  await assert.rejects(g.importSave(JSON.stringify(corrupt)),/không hợp lệ/);
  assert.equal(g.getState().balance,650_000);
});

test('backup replay rejects invalid dates, IDs, purchases, adjustments, overclaims and future entries', async () => {
  const f = fixture(), g = f.game;
  await saveDays(f, 5);
  await g.buy('tank');
  await g.buy('swordtail');
  await g.reconcile(31_000);
  await g.feed();
  const original = JSON.parse(g.exportSave());
  assert.equal(original.version, 9);
  const other = fixture();
  other.at(start + 4 * day);
  const state = await other.game.importSave(JSON.stringify(original));
  assert.deepEqual(state, g.getState());
  assert.deepEqual(JSON.parse(other.game.exportSave()), original);
  const mutations = [
    b => { b.events[0].amount = 1_000_000_000; },
    b => { b.events[1].day = b.events[0].day; },
    b => { b.events[1].amount = 3_000_000; },
    b => { b.events[1].id = b.events[0].id; },
    b => { b.events[0].day = '2026-02-30'; },
    b => { b.events[4].at = new Date(start + 5 * day).toISOString(); b.events[4].day = '2026-11-25'; },
    b => { [b.events[0], b.events[1]] = [b.events[1], b.events[0]]; },
    b => { b.events[5].amount = 1; },
    b => { b.events.splice(5, 1); },
    b => { b.events[7].amount = 36_000; },
    b => { b.events[7].amount = -4_000; },
    b => { b.events[7].label = 'made up'; },
    b => { b.events.push({ ...b.events[8], id: 'early' }); },
  ];
  for (const mutate of mutations) {
    const bad = structuredClone(original);
    mutate(bad);
    await assert.rejects(other.game.importSave(JSON.stringify(bad)), /không hợp lệ/);
    assert.deepEqual(other.game.getState(), state);
  }
  await assert.rejects(other.game.importSave('[]'));
  await other.game.importSave(fixture().game.exportSave());
  assert.equal(other.game.getState().hasTank, false);
});

test('v1 survives an update, explicit import converts only capped original deposits by Vietnam day', async () => {
  const f = fixture(), g = f.game;
  f.at('2026-11-24T01:00:00Z');
  const events = [
    { id: 'a', type: 'deposit', at: '2026-11-20T15:00:00.000Z', day: '2026-11-20', amount: 49_000, label: 'A' },
    { id: 'b', type: 'deposit', at: '2026-11-20T16:00:00.000Z', day: '2026-11-20', amount: 1_000_000_000, label: 'B' },
    { id: 'c', type: 'deposit', at: '2026-11-20T18:00:00.000Z', day: '2026-11-20', amount: 39_000, label: 'C' },
    { id: 'd', type: 'purchase', at: '2026-11-21T01:00:00.000Z', day: '2026-11-21', amount: 20_000, kind: 'decor', itemId: 'coral', label: 'Cụm san hô' },
  ];
  const legacy = JSON.stringify({ version: 1, events });
  f.storage.setItem(legacyKey, legacy);
  assert.equal(g.getState().saved, 0);
  assert.equal(f.storage.getItem(currentKey), null);
  const backup = g.exportLegacySave();
  assert.equal(JSON.parse(backup).format, 'aqua-savings');
  const state = await g.importSave(backup);
  assert.deepEqual([state.saved, state.balance, state.spent, state.hasTank, state.fish, state.plants], [89_000, 89_000, 0, false, [], []]);
  assert.deepEqual(state.transactions.map(t => t.amount), [39_000, 1_000, 49_000]);
  assert.equal(state.transactions[0].day, '2026-11-21');
  assert.equal(f.storage.getItem(legacyKey), legacy);
  assert.deepEqual(await g.importSave(backup), state);
  const invalid = JSON.parse(backup);
  invalid.events.push(events[1]);
  await assert.rejects(g.importSave(JSON.stringify(invalid)));
});

test('malformed inputs, forged stored ledgers and failed writes never add money', async () => {
  const f = fixture(), g = f.game;
  for (const n of [0, -2, NaN, Infinity, 1.5, '5', Number.MAX_SAFE_INTEGER]) await assert.rejects(g.deposit(n));
  await assert.rejects(g.setGoal('  ', 5));
  await assert.rejects(g.setGoal('Hồ', 0));
  await g.deposit(100);
  const state = g.getState();
  const raw = f.storage.getItem(currentKey);
  const corrupt = JSON.parse(raw);
  corrupt.events.push(corrupt.events[0]);
  f.storage.setItem(currentKey, JSON.stringify(corrupt));
  assert.throws(() => g.getState());
  await assert.rejects(g.deposit(1));
  f.storage.setItem(currentKey, raw);
  f.storage.setItem = () => { throw new Error('QuotaExceededError'); };
  await assert.rejects(g.deposit(5), /Chưa lưu/);
  assert.deepEqual(g.getState(), state);
});
