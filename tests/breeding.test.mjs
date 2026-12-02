import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceBreeding, appendAdultSex, breedingView, fryCount, moveBreedingAdult,
  nextBreedingEvent, pairLivebearers, releaseYoung, removeAdultSex, setNursery, startBreeding} from '../src/breeding.js';

const DAY = 86_400_000;
const stamp = day => Date.UTC(2026, 0, 1) + day * DAY;

function room(fish = ['guppy', 'guppy'], sexes = ['male', 'female'], plants = []) {
  const tank = {id: 'tank', fish, plants, filters: {}, filterId: null, environment: {cursor: stamp(0)}};
  startBreeding(tank, sexes);
  return tank;
}

function advance(tank, day) {
  advanceBreeding(tank, stamp(day));
  tank.environment.cursor = stamp(day);
}

function move(source, target, index) {
  moveBreedingAdult(source, target, index);
  target.fish.push(source.fish.splice(index, 1)[0]);
}

test('pairing requires a mature male and female of the same livebearing species', () => {
  const tank = room(['guppy','molly','neon'], ['male','female',null]);
  assert.deepEqual(breedingView(tank).eligible, []);
  for (const id of ['guppy','molly','neon','betta']) assert.throws(() => pairLivebearers(tank, id, stamp(0)));
  for (const id of ['guppy','platy','molly','swordtail']) {
    const pair = room([id,id], ['female','male']);
    assert.deepEqual(breedingView(pair).eligible, [id]);
    pairLivebearers(pair, id, stamp(0));
    assert.equal(nextBreedingEvent(pair), stamp(28));
    assert.equal(breedingView(pair).motherIndex, 0);
    assert.throws(() => pairLivebearers(pair, id, stamp(1)));
  }
  const oldTank = {fish:['swordtail','guppy','betta']};
  startBreeding(oldTank);
  assert.deepEqual(breedingView(oldTank).sexes, ['male','male',null]);
  assert.throws(() => appendAdultSex(oldTank, 'guppy', 'x'));
  assert.throws(() => appendAdultSex(oldTank, 'neon', 'male'));
});

test('one managed litter, gradual exposure and adult release replay identically during a long absence', () => {
  const direct = room(), visited = room();
  for (const tank of [direct, visited]) {
    pairLivebearers(tank,'guppy',stamp(0));
    setNursery(tank,true,stamp(27));
    advance(tank,28);
    assert.equal(breedingView(tank).lastEvent.kind, 'birth');
    assert.equal(breedingView(tank).growth,0);
    assert.equal(fryCount(tank),4);
    assert.throws(() => releaseYoung(tank,stamp(29)));
  }
  for (let day = 29.25; day < 112; day += .25) {
    advance(visited,day);
    if (day===70) assert.equal(breedingView(visited).growth,.5);
  }
  for (const tank of [direct, visited]) advance(tank,3650);
  assert.deepEqual(breedingView(direct),breedingView(visited));
  assert.equal(direct.fish.length,2);
  assert.equal(breedingView(direct).growth,1);
  assert.equal(nextBreedingEvent(direct),null);
  assert.equal(releaseYoung(direct,stamp(3650)),4);
  assert.deepEqual(breedingView(direct).adults,[{speciesId:'guppy',male:3,female:3}]);
  advance(direct,36500);
  assert.equal(breedingView(direct).stage,'idle');
  assert.equal(direct.fish.length,6);
});

test('poor water pauses new pairings until the player corrects it, keeping eligible species visible', () => {
  const tank = room();
  for (const [label, value] of [['oxygen',39],['ammonia',40],['nitrite',40]]) {
    tank.environment.water = {oxygen:93, ammonia:0, nitrite:0, [label]:value};
    const view = breedingView(tank);
    assert.deepEqual(view.eligible,['guppy']);
    assert.ok(view.pairWaterWarning);
    assert.throws(() => pairLivebearers(tank,'guppy',stamp(0)), {message:view.pairWaterWarning});
    assert.equal(breedingView(tank).stage,'idle');
  }
  tank.environment.water = {oxygen:75,ammonia:0,nitrite:0};
  assert.equal(breedingView(tank).pairWaterWarning,'');
  pairLivebearers(tank,'guppy',stamp(0));
  assert.equal(breedingView(tank).stage,'pregnant');
});

test('free-swimming fry face adult predation; time in a net and dense plants protect them', () => {
  const bare = room(), planted = room(undefined, undefined, ['java_moss','rotala','vallisneria']);
  for (const tank of [bare,planted]) pairLivebearers(tank,'guppy',stamp(0));
  advance(bare,29);
  assert.equal(fryCount(bare),2);
  advance(bare,112);
  assert.equal(breedingView(bare).lastEvent.losses,4);
  assert.equal(breedingView(bare).stage,'idle');
  advance(planted,112);
  assert.ok(fryCount(planted)>0 && fryCount(planted)<4);
  const fast = room(), slow = room();
  for(const tank of [fast, slow]) pairLivebearers(tank,'guppy',stamp(0));
  for(let hour = 0; hour <= 12; hour++) advance(slow,28+hour/24);
  for(const tank of [fast, slow]) setNursery(tank,true,stamp(28.5));
  for(const tank of [fast, slow]) advance(tank,112);
  assert.deepEqual(breedingView(fast),breedingView(slow));
  assert.equal(fryCount(fast),3);
  const bottom = room(['guppy','guppy','bristlenose'],['male','female',null]);
  pairLivebearers(bottom,'guppy',stamp(0));
  advance(bottom,28);
  const other = room([],[]);
  move(bottom,other,1);
  move(bottom,other,0);
  advance(bottom,112);
  assert.equal(fryCount(bottom),3);
});

test('mothers carry pregnancies to another tank and other adults can move or disappear independently', () => {
  const source = room(['neon','guppy','guppy'],[null,'female','male']), target = room([],[]);
  pairLivebearers(source,'guppy',stamp(0));
  removeAdultSex(source,0); source.fish.splice(0,1);
  assert.equal(breedingView(source).motherIndex,0);
  move(source,target,0);
  assert.equal(breedingView(source).lastEvent.kind,'moved');
  assert.equal(breedingView(target).motherIndex,0);
  advance(target,28);
  assert.equal(fryCount(target),4);
  assert.deepEqual(breedingView(target).sexes,['female']);
  const lost = room();
  pairLivebearers(lost,'guppy',stamp(0));
  removeAdultSex(lost,1); lost.fish.splice(1,1);
  advance(lost,90);
  assert.equal(fryCount(lost),0);
  assert.equal(breedingView(lost).lastEvent.kind,'mother-lost');
  const first = room(), busy = room();
  for (const tank of [first,busy]) pairLivebearers(tank,'guppy',stamp(0));
  const before = structuredClone([first,busy]);
  assert.throws(() => moveBreedingAdult(first,busy,1), /lứa khác/);
  assert.deepEqual([first,busy],before);
});

test('partial release respects adult capacity, tracks successive offspring sexes and retains the remainder', () => {
  const tank = room(['guppy','guppy','neon','neon','neon'],['male','female',null,null,null]);
  setNursery(tank,true,stamp(0));
  pairLivebearers(tank,'guppy',stamp(0));
  advance(tank,112);
  assert.equal(releaseYoung(tank,stamp(112)),1);
  assert.equal(tank.fish.length,6);
  assert.equal(fryCount(tank),3);
  assert.equal(breedingView(tank).canRelease,false);
  assert.throws(() => releaseYoung(tank,stamp(113)),/đầy/);
  const target = room([],[]);
  move(tank,target,2);
  assert.equal(releaseYoung(tank,stamp(113)),1);
  assert.deepEqual(breedingView(tank).sexes.slice(-2),['female','male']);
  assert.equal(fryCount(tank),2);
});
