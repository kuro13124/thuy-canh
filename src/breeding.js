import {tankCapacity} from './tanks.js';

const DAY = 86_400_000;
const livebearers = new Set(['guppy', 'platy', 'molly', 'swordtail']);
const densePlants = new Set(['java_moss', 'rotala', 'vallisneria', 'ludwigia']);
const fryHunters = new Set(['datnoid', 'snakehead', 'oscar']);
const bottomForagers = new Set(['bristlenose', 'cory_panda']);

// One managed litter represents four visible young. The growth and exposure
// milestones are game parameters. Only an explicit pairing starts a litter.
const GESTATION = 28 * DAY;
const GROW_OUT = 84 * DAY;
const LITTER_SIZE = 4;
const exposureChecks = [
  {age: DAY, losses: 2},
  {age: 7 * DAY, losses: 1},
  {age: 28 * DAY, losses: 1},
];

export const isLivebearer = id => livebearers.has(id);

function sexFor(speciesId, sex) {
  if (!isLivebearer(speciesId)) {
    if (sex != null) throw new Error('Loài này chưa có lựa chọn giới tính.');
    return null;
  }
  if (sex == null) return 'male';
  if (sex !== 'male' && sex !== 'female') throw new Error('Giới tính của cá không hợp lệ.');
  return sex;
}

export function startBreeding(tank, sexes) {
  if (tank.breeding) return;
  if (sexes && sexes.length !== tank.fish.length) throw new Error('Danh sách giới tính không khớp với đàn cá.');
  tank.breeding = {
    sexes: tank.fish.map((id, i) => sexFor(id, sexes?.[i])),
    net: false, brood: null, lastEvent: null,
  };
}

export function appendAdultSex(tank, speciesId, sex) {
  if (tank.breeding) tank.breeding.sexes.push(sexFor(speciesId, sex));
}

function logEvent(tank, kind, brood, at, count = brood.count) {
  tank.breeding.lastEvent = {kind, speciesId: brood.speciesId, count, born: brood.born, losses: brood.losses, at};
}

// Called before removal from tank.fish. Individual males can leave after
// mating. The gestating female carries the pregnancy and is tracked by index.
export function removeAdultSex(tank, index) {
  const family = tank.breeding;
  if (!family) return null;
  const brood = family.brood;
  if (brood?.stage === 'pregnant') {
    if (brood.mother === index) {
      logEvent(tank, 'mother-lost', brood, tank.environment.cursor, 0);
      family.brood = null;
    } else if (brood.mother > index) brood.mother--;
  }
  return family.sexes.splice(index, 1)[0];
}

export function moveBreedingIssue(source, target, index) {
  const brood = source.breeding?.brood;
  return target.breeding?.brood && brood?.stage === 'pregnant' && brood.mother === index
    ? 'Cá mái đang mang con. Hãy chọn một hồ chưa theo dõi lứa khác.' : '';
}

export function moveBreedingAdult(source, target, index) {
  if (!source.breeding && !target.breeding) return;
  if (!source.breeding || !target.breeding || index < 0 || index >= source.fish.length || source === target)
    throw new Error('Hãy chọn lại cá và hồ cần chuyển.');
  const issue = moveBreedingIssue(source, target, index);
  if (issue) throw new Error(issue);
  const brood = source.breeding.brood;
  if (brood?.stage === 'pregnant' && brood.mother === index) {
    source.breeding.brood = null;
    brood.mother = target.fish.length;
    target.breeding.brood = brood;
    logEvent(source, 'moved', brood, source.environment.cursor, 1);
  }
  target.breeding.sexes.push(removeAdultSex(source, index));
}

function adultGroups(tank) {
  const groups = new Map();
  for (const [i, id] of tank.fish.entries()) {
    if (!isLivebearer(id)) continue;
    if (!groups.has(id)) groups.set(id, {speciesId: id, male: 0, female: 0});
    groups.get(id)[tank.breeding.sexes[i]]++;
  }
  return [...groups.values()];
}

function availableParent(tank,index,time) {
  const f=tank.fishLife?.fish[index];
  return !f||f.bagUntil==null||time>=f.bagUntil;
}

function pairWaterWarning(tank) {
  const water = tank.environment?.water;
  if (!water) return '';
  if (Math.round(water.oxygen) < 40)
    return 'Hồ đang thiếu oxy. Hãy kiểm tra dòng trả nước rồi mới ghép đôi.';
  if (Math.round(water.ammonia) >= 40 || Math.round(water.nitrite) >= 40)
    return 'Amoniac hoặc nitrit đang cao. Hãy kiểm tra lọc và thay một phần nước trước khi ghép đôi.';
  return '';
}

export function pairLivebearers(tank, speciesId, now) {
  if (!tank.breeding) throw new Error('Hồ chưa bắt đầu theo dõi sinh sản.');
  advanceBreeding(tank, now);
  if (tank.breeding.brood) throw new Error('Hồ đang theo dõi một lứa cá.');
  const sexes = tank.breeding.sexes;
  const female = tank.fish.findIndex((id, i) => id === speciesId && sexes[i] === 'female' && availableParent(tank,i,now));
  const male = tank.fish.some((id, i) => id === speciesId && sexes[i] === 'male' && availableParent(tank,i,now));
  if (!isLivebearer(speciesId) || female < 0 || !male) throw new Error('Cần một cá trống và một cá mái trưởng thành cùng loài đã ra khỏi túi trong hồ.');
  const warning = pairWaterWarning(tank);
  if (warning) throw new Error(warning);
  const dueAt = now + GESTATION;
  const brood = {speciesId, mother: female, stage: 'pregnant', dueAt, bornAt: null, readyAt: dueAt + GROW_OUT,
    born: 0, count: 0, losses: 0, released: 0, check: 0, riskMillis: 0, riskRemainder: 0, cursor: now};
  tank.breeding.brood = brood;
  logEvent(tank, 'paired', brood, now, 1);
}

// Accumulate time in the open between changes of shelter, adult stock and
// net placement. Integer milliseconds keep replay independent of visit rate.
function exposurePercent(tank) {
  if (tank.breeding.net || !tank.fish.length) return 0;
  const free=tank.fish.filter((id,i)=>availableParent(tank,i,tank.breeding.brood.cursor));
  if(!free.length)return 0;
  const cover = tank.plants.reduce((points, id) => points + (densePlants.has(id) ? 24 : 10), 0);
  let hunting = 100;
  if (free.some(id => fryHunters.has(id))) hunting = 145;
  else if (free.every(id => bottomForagers.has(id))) hunting = 25;
  return Math.round(hunting * (100 - Math.min(78, cover)) / 100);
}

export function fryCount(tank) {
  const eggBrood=tank?.fishLife?.brood;
  return (tank?.breeding?.brood?.count??0)+(eggBrood&&eggBrood.stage!=='eggs'?eggBrood.count:0);
}

export function nextBreedingEvent(tank) {
  const brood = tank?.breeding?.brood;
  if (!brood || brood.stage === 'ready') return null;
  if (brood.stage === 'pregnant') return brood.dueAt;
  const next = exposureChecks[brood.check];
  return next ? brood.bornAt + next.age : brood.readyAt;
}

export function advanceBreeding(tank, now) {
  const brood = tank?.breeding?.brood;
  if (!brood || brood.stage === 'ready' || now <= brood.cursor) return;
  if (brood.stage === 'pregnant') {
    brood.cursor = Math.min(now, brood.dueAt);
    if (now < brood.dueAt) return;
    brood.stage = 'fry';
    brood.bornAt = brood.dueAt;
    brood.born = brood.count = LITTER_SIZE;
    brood.mother = null;
    logEvent(tank, 'birth', brood, brood.bornAt);
  }
  const exposure = exposurePercent(tank);
  while (brood.check < exposureChecks.length) {
    const {age, losses} = exposureChecks[brood.check];
    const end = brood.bornAt + age;
    const until = Math.min(end, now);
    brood.riskMillis += (until - brood.cursor) * exposure;
    brood.cursor = until;
    if (now < end) return;
    const interval = age - (exposureChecks[brood.check - 1]?.age ?? 0);
    const risk = brood.riskRemainder + Math.round(losses * brood.riskMillis / interval);
    const lost = Math.min(brood.count, Math.floor(risk / 100));
    brood.riskRemainder = risk % 100;
    brood.riskMillis = 0;
    brood.check++;
    if (lost) {
      brood.count -= lost;
      brood.losses += lost;
      logEvent(tank, 'loss', brood, end, lost);
      if (!brood.count) {
        tank.breeding.brood = null;
        return;
      }
    }
  }
  brood.cursor = Math.min(now, brood.readyAt);
  if (now >= brood.readyAt) {
    brood.stage = 'ready';
    logEvent(tank, 'ready', brood, brood.readyAt);
  }
}

export function setNursery(tank, on, now) {
  if (!tank.breeding || typeof on !== 'boolean') throw new Error('Thao tác với lồng ương không hợp lệ.');
  advanceBreeding(tank, now);
  tank.breeding.net = on;
}

export function releaseYoung(tank, now) {
  advanceBreeding(tank, now);
  const brood = tank.breeding?.brood;
  if (brood?.stage !== 'ready') throw new Error('Cá con chưa đủ lớn để nhập đàn.');
  const available = tankCapacity(tank) - tank.fish.length;
  if (available <= 0) throw new Error('Hồ đã đầy. Hãy chuyển bớt cá để dành chỗ cho cá con.');
  const count = Math.min(brood.count, available);
  for (let i = 0; i < count; i++) {
    tank.fish.push(brood.speciesId);
    appendAdultSex(tank, brood.speciesId, brood.released++ % 2 ? 'male' : 'female');
  }
  brood.count -= count;
  logEvent(tank, 'release', brood, now, count);
  if (!brood.count) tank.breeding.brood = null;
  return count;
}

export function breedingView(tank,time=tank?.environment?.cursor) {
  const family = tank?.breeding;
  if (!family) return null;
  const adults = adultGroups(tank), brood = family.brood;
  const stage = brood?.stage ?? 'idle';
  const growth = brood?.bornAt != null ? Math.round(100 * (brood.cursor - brood.bornAt) / GROW_OUT) / 100 : 0;
  const pairs=adults.filter(g=>g.male&&g.female);
  const eligible=brood?[]:pairs.filter(g=>['male','female'].every(sex=>
    tank.fish.some((id,i)=>id===g.speciesId&&family.sexes[i]===sex&&availableParent(tank,i,time)))).map(g=>g.speciesId);
  return {
    sexes: [...family.sexes], adults, eligible,waitingInBag:!brood&&pairs.length>eligible.length,
    pairWaterWarning: pairWaterWarning(tank),
    net: family.net, stage, speciesId: brood?.speciesId ?? null, motherIndex: brood?.mother ?? null,
    count: brood?.count ?? 0, born: brood?.born ?? 0, losses: brood?.losses ?? 0, growth,
    dueAt: brood?.dueAt ?? null, bornAt: brood?.bornAt ?? null, readyAt: brood?.readyAt ?? null,
    canRelease: stage === 'ready' && tank.fish.length < tankCapacity(tank), lastEvent: family.lastEvent && {...family.lastEvent},
  };
}
