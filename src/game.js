import {equipLamp,setLampPower,setLampLevel,setLampMode} from './lighting.js';
import {catalog,itemsById} from './catalog.js';
import {tankCapacity,purchaseIssue,filterIssue,moveIssue,addPurchase,migrateTankEvents} from './tanks.js';
import {startTankEcology,advanceTankEcology,armTankHunt,cleanTankEcology,ecologyView,stockingPreview} from './ecology.js';
import {startTankWater,setTankPump,rinseTankFilter,changeTankWater,primeTankCycle} from './water.js';
import {startHusbandry,setLightHours,skimLeftovers,serveSpoons} from './husbandry.js';
import {startBreeding,pairLivebearers,setNursery,isLivebearer,appendAdultSex,moveBreedingAdult,moveBreedingIssue,fryCount} from './breeding.js';
import {addLifeFish,moveLifeFish} from './fish-life.js';
import {releaseQuarantineTo} from './fish-welfare.js';
import {plantArrived,consumeFoodSpoons} from './garden-life.js';
import {startAdvancedCare,startFullHabitat,isNewHabitatAction,applyAdvancedCare,carePrice,equipmentNames,feedTankPortion,recruitLivebearers} from './advanced-care.js';
import {studioItem,stockOrder,stockIssue,placementIssue,repositionIssue,setItemPosition,recoverFromTank} from './studio-inventory.js';
import {installHardscape,adjustSandPortions,sandBagCapacity} from './studio-hardscape.js';
import {isRoomFurniture,positionFurniture,separateOldSets} from './studio-room-layout.js';
import {supplyForCare,installStudioSupply,siphonItem} from './studio-supplies.js';
import {applyFilterChambers} from './studio-filter.js';
import {siphonTank} from './water-upkeep.js';
import {workshops} from './aquarium-workshop.js';
import {weatherLifetime} from './room-climate.js';
import {tankFilmBit} from './tank-film.js';
export {catalog};

const STORAGE_KEY = 'aqua-savings.game.v2';
const LEGACY_KEY = 'aqua-savings.game.v1';
export const studioBalance = 999_999_999_999;
const HOUR = 3_600_000;
const DAY = HOUR * 24;
const TANK_PRICE = itemsById.tank.price;
const ADJUSTMENT_LABEL = 'Điều chỉnh sau khi kiểm quỹ';

export const limits = Object.freeze({
  dailyDeposit: 20_000_000, reviewDailyDeposit: 2_000_000, legacyDailyDeposit: 50_000,
  maxAmount: 999_999_999_999, feedIntervalMs: 4 * HOUR, noteLength: 100, goalNameLength: 60,
});

const moneyFormat = new Intl.NumberFormat('vi-VN');
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: '2-digit', day: '2-digit',
});

function vietnamDay(date) {
  const fields = Object.fromEntries(dayFormat.formatToParts(date).map(part => [part.type, part.value]));
  return [fields.year, fields.month, fields.day].join('-');
}

function streakFor(totals, today) {
  let cursor = Date.parse(today + 'T00:00:00Z');
  if (!totals.has(today)) cursor -= DAY;
  let streak = 0;
  while (totals.has(new Date(cursor).toISOString().slice(0, 10))) { streak++; cursor -= DAY; }
  return streak;
}

function validText(value, limit) {
  return typeof value === 'string' && value.length > 0 && value.length <= limit && value === value.trim();
}

function textField(value, limit, name) {
  if (typeof value !== 'string' || value.trim().length > limit) throw new Error(name + ' được dài tối đa ' + limit + ' ký tự.');
  return value.trim();
}

function wholeAmount(value) {
  return Number.isSafeInteger(value) && value >= 1 && value <= limits.maxAmount;
}

function checkStockingRisks(tank,id,expected,entrant=null) {
  if (expected!==undefined && expected!==JSON.stringify(stockingPreview(tank,id,tank.environment?.cursor,entrant))) {
    throw new Error('Đàn cá vừa thay đổi. Hãy kiểm tra lại nguy cơ săn mồi.');
  }
}

const waterActions=new Set(['setPump','rinseFilter','changeWater','primeCycle']);
const careActions=new Set(['setLight','removeLeftovers','startBreeding','setNursery','releaseFry']);

function applyCareAction(state,event,time) {
  const tank=state.tanks[event.tankId];
  if(event.tankId!==state.activeTankId || !tank?.environment?.husbandry)throw new Error('Hãy chọn lại hồ cần chăm sóc.');
  switch(event.type){
    case 'setLight': return setLightHours(tank,event.hours);
    case 'removeLeftovers': return skimLeftovers(tank);
    case 'startBreeding': return pairLivebearers(tank,event.speciesId,time);
    case 'setNursery': return setNursery(tank,event.on,time);
    case 'releaseFry':
      recruitLivebearers(tank,time);
      armTankHunt(tank,time);
      return;
  }
}

function checkSex(tank,speciesId,sex) {
  if(sex!==undefined && (!tank?.breeding || !isLivebearer(speciesId) || !['male','female'].includes(sex)))
    throw new Error('Giới tính không hợp lệ cho cá đã chọn.');
}

function movingFish(state,fishId,to,from,sex) {
  const source=state.tanks[from], target=state.tanks[to];
  const issue=moveIssue(state,fishId,to,from,!!target?.environment?.water);
  if(issue)return {issue};
  checkSex(source,fishId,sex);
  const index=source.fish.findIndex((id,i)=>id===fishId && (sex===undefined || source.breeding.sexes[i]===sex));
  if(index<0)return {issue:'Giới tính cá trong hồ đã thay đổi. Hãy chọn lại con cần chuyển.'};
  return {index,issue:source.breeding?moveBreedingIssue(source,target,index):''};
}

function applyWaterAction(state,event,time) {
  const tank=state.tanks[event.tankId];
  if(!tank?.environment?.water || event.tankId!==state.activeTankId)throw new Error('Hãy chọn lại hồ cần chăm sóc.');
  if(event.type==='setPump'||event.type==='rinseFilter'){
    if(!tank.filterId||event.filterId!==tank.filterId)throw new Error('Bộ lọc vừa thay đổi. Hãy kiểm tra lại thiết bị.');
    if(event.type==='setPump')setTankPump(tank,event.on);
    else rinseTankFilter(tank);
  }else if(event.type==='changeWater'){
    if(event.percent!==25)throw new Error('Lần thay nước cần đúng 25%.');
    changeTankWater(tank,time);
  }else primeTankCycle(tank);
}

function newState() {
  return {
    saved: 0, balance: 0, spent: 0, adjusted: 0, activeTankId: null, tanks: {}, 
    goal: { name: 'Hồ cá đầu tiên', amount: TANK_PRICE }, transactions: [], feedCount: 0, lastFedAt: null,
  };
}

function depositIssue(amount, already, behind, countedToday) {
  if (!wholeAmount(amount)) return 'Số tiền tiết kiệm phải là số nguyên dương bằng đồng.';
  if (behind) return 'Ngày trên thiết bị sớm hơn ngày đã ghi trong nhật ký. Hãy kiểm tra lại đồng hồ.';
  const total = already + amount;
  if (total > limits.dailyDeposit) {
    return 'Quỹ trong game nhận tối đa ' + moneyFormat.format(limits.dailyDeposit) + ' ₫ mỗi ngày. Hôm nay còn có thể ghi ' + moneyFormat.format(limits.dailyDeposit - already) + ' ₫.';
  }
  if ((total > limits.reviewDailyDeposit || countedToday !== undefined) && countedToday !== total)
    return 'Hãy đếm lại và nhập tổng tiền đã để dành trong hôm nay, gồm cả khoản đang ghi.';
  return '';
}

function recordTime(event) {
  if (!event || !validText(event.id, 160) || typeof event.at !== 'string') throw new Error('Giao dịch không hợp lệ.');
  const time = Date.parse(event.at);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== event.at) throw new Error('Thời điểm giao dịch không hợp lệ.');
  return time;
}

function putInTank(state,item,event,tankTime) {
  addPurchase(state,item);
  if (event.ecologyVersion!==undefined) {
    if (![1,2,3,4,5].includes(event.ecologyVersion)||item.kind!=='tank') throw new Error('Phiên bản hồ không hợp lệ.');
    startTankEcology(state.tanks[item.id],tankTime,event.ecologyVersion>=2,event.ecologyVersion);
  }
  const room=state.tanks[event.tankId];
  if(item.kind==='plant'&&room.garden)plantArrived(room,item.id,tankTime);
  if(event.inBag!==undefined && (item.kind!=='fish'||!room.fishLife||typeof event.inBag!=='boolean'))throw new Error('Cách thả cá không hợp lệ.');
  if (item.kind==='fish'){
    const tank=state.tanks[event.tankId];
    if(tank.breeding)appendAdultSex(tank,item.id,event.sex);
    if(tank.fishLife)addLifeFish(tank,item.id,tankTime,event.inBag!==false);
    if(event.quarantine)applyAdvancedCare(tank,'isolateBag',tank.fish.length-1,tankTime);
    armTankHunt(tank,tankTime);
  }
}

function emptyHistory(studio) {
  const state=newState();
  if(studio)Object.assign(state,{balance:studioBalance,inventory:{},sandRemainders:{},stands:{},storedTanks:{}});
  return {state,totals:new Map(),seen:new Set(),separateFurniture:false,latestDay:'',ecologyClock:null};
}

// The historical state ends at the last recorded event. Advancing a tank to the
// current time is a separate operation because offline care can change fish and water.
function applyHistory(history,events,now,rejectFuture,studio) {
  const {state,totals,seen}=history;
  let {separateFurniture,latestDay,ecologyClock}=history;
  for (const event of events) {
    const time = recordTime(event);
    if (seen.has(event.id) || event.day !== vietnamDay(time) || rejectFuture && time > +now) throw new Error('Ngày hoặc mã giao dịch không hợp lệ.');
    seen.add(event.id);
    if (ecologyClock!==null) ecologyClock=Math.max(ecologyClock,time);
    const tankTime=ecologyClock??time;
    if (event.tankId) advanceTankEcology(state.tanks[event.tankId],tankTime);
    const row = { type: event.type, id: event.id, at: event.at, day: event.day };
    if(studio&&['deposit','adjustment','goal','purchase'].includes(event.type))throw new Error('Thủy Cảnh chỉ lưu hoạt động nuôi cá.');
    if(event.type==='studioOpening'){
      if(!studio||seen.size!==1||event.id!=='studio-opening')throw new Error('Hồ khởi đầu không hợp lệ.');
      if(event.roomVersion!==undefined&&event.roomVersion!==2)throw new Error('Phiên bản phòng không hợp lệ.');
      separateFurniture=event.roomVersion===2;
      ecologyClock=tankTime;
    }else if(studio&&seen.size===1)throw new Error('Thiếu hồ khởi đầu.');
    else if(event.type==='studioWeather'){
      if(!studio||!(event.ambient===null||Number.isFinite(event.ambient)&&event.ambient>=12&&event.ambient<=35))
        throw new Error('Nhiệt độ phòng không hợp lệ.');
      const {until,humidity}=event;
      if(until!==undefined&&(!Number.isSafeInteger(until)||until<=time||until>time+weatherLifetime))
        throw new Error('Thời hạn bản tin không hợp lệ.');
      if(humidity!==undefined&&(!Number.isInteger(humidity)||humidity<32||humidity>77))
        throw new Error('Độ ẩm phòng không hợp lệ.');
      const next=event.ambient===null?null:{target:event.ambient,until:until??tankTime+weatherLifetime,at:tankTime,
        ...(humidity===undefined?{}:{humidity})};
      for(const room of [...Object.values(state.tanks),...Object.values(state.storedTanks)]){
        advanceTankEcology(room,tankTime);
        room.roomWeather=next;
      }
      state.roomWeather=next;
    }
    else if(event.type==='separateFurniture'){
      if(!studio||separateFurniture)throw new Error('Không thể tách lại kệ đã chuyển đổi.');
      separateOldSets(state);
      separateFurniture=true;
    }else if(event.type==='stockPurchase'){
      if(!studio)throw new Error('Kho đồ chỉ dùng trong Thủy Cảnh.');
      const order=stockOrder(state,event.itemId,event.quantity,{historical:true});
      const item=studioItem(event.itemId);
      if(!separateFurniture&&item.kind==='stand')throw new Error('Phiên bản phòng cũ chưa bán kệ riêng.');
      if(event.amount!==order.amount||event.kind!==item.kind||event.tankId!==undefined)throw new Error('Đơn mua vào kho không hợp lệ.');
      state.inventory[item.id]=(state.inventory[item.id]||0)+(event.quantity??1);
      state.spent+=order.amount;state.transactions.push({...row,type:'purchase',itemId:item.id,kind:item.kind,amount:order.amount,label:item.name,...(order.quantity?{quantity:order.quantity}:{})});
    }else if(event.type==='placeInventory'||event.type==='furnishRoom'){
      if(!studio)throw new Error('Kho đồ chỉ dùng trong Thủy Cảnh.');
      const id=event.itemId,opts=event.options??{};
      if(event.type==='furnishRoom'){
        if(!separateFurniture||!isRoomFurniture(id))throw new Error('Chỉ thêm hồ hoặc kệ từ danh sách mẫu phòng.');
        if(!state.inventory[id])state.inventory[id]=1;
      }
      const issue=placementIssue(state,id,event.tankId,opts,event.position,false,!separateFurniture);if(issue)throw new Error(issue);
      const item=studioItem(id);
      const hardscape=item.kind==='rock'||item.kind==='substrate';
      const quantity=opts.quantity??1;
      if(item.kind==='fish'){
        const room=state.tanks[event.tankId];
        if(!opts.quarantine)checkStockingRisks(room,id,opts.expectedRisks);
        for(let i=0;i<quantity;i++){
          const issue=purchaseIssue(state,id,event.tankId,true,opts.quarantine===true);if(issue)throw new Error(issue);
          putInTank(state,item,{...opts,tankId:event.tankId},tankTime);
        }
      }
      else if(item.kind==='supply')installStudioSupply(state.tanks[event.tankId],item,opts,tankTime);
      else if(hardscape)installHardscape(state.tanks[event.tankId],item,event.position,opts);
      else if(item.kind==='tank'){
        if(Object.hasOwn(state.storedTanks,id)){
          state.tanks[id]=state.storedTanks[id];delete state.storedTanks[id];state.activeTankId=id;
          advanceTankEcology(state.tanks[id],tankTime);
        }else{
          putInTank(state,item,{tankId:id,ecologyVersion:5},tankTime);
          const tank=state.tanks[id];
          Object.assign(tank,{positions:{},substrate:null,sandPatches:[],rocks:[],layoutSerial:0,
            lighting:{active:null,owned:{},gardenDose:0,builtIn:false}});
          tank.garden.food.remaining=0;
          tank.roomWeather=state.roomWeather??null;
        }
      }else if(item.kind!=='stand')putInTank(state,item,{...opts,tankId:event.tankId},tankTime);
      if(isRoomFurniture(id)&&separateFurniture)positionFurniture(state,id,event.position);
      else if(!hardscape)setItemPosition(state.tanks[event.tankId],id,event.position??(item.kind==='plant'?{x:.5,z:.5}:null));
      if(opts.coverage==='pour')adjustSandPortions(state,id,-opts.points.length);
      else{
        state.inventory[id]-=quantity;
        if(state.inventory[id]===0)delete state.inventory[id];
      }
    }else if(event.type==='repositionItem'){
      if(!studio)throw new Error('Chỉ bố trí vật phẩm trong Thủy Cảnh.');
      const issue=repositionIssue(state,event.itemId,event.tankId,event.position,!separateFurniture);if(issue)throw new Error(issue);
      if(isRoomFurniture(event.itemId)&&separateFurniture)positionFurniture(state,event.itemId,event.position);
      else setItemPosition(state.tanks[event.tankId],event.itemId,event.position);
    }else if(event.type==='recoverItem'){
      if(!studio)throw new Error('Chỉ thu về kho trong Thủy Cảnh.');
      if(!separateFurniture&&isRoomFurniture(event.itemId))throw new Error('Phòng cũ chưa hỗ trợ thu hồ hoặc kệ.');
      recoverFromTank(state,event.itemId,event.tankId);
    }else if (event.type === 'deposit') {
      const already = totals.get(event.day) ?? 0;
      const issue = depositIssue(event.amount, already, event.day < latestDay, event.countedToday);
      if (issue) throw new Error(issue);
      if (!validText(event.label, limits.noteLength) || !Number.isSafeInteger(state.saved + event.amount)) throw new Error('Khoản tiết kiệm không hợp lệ.');
      totals.set(event.day, already + event.amount);
      state.saved += event.amount;
      state.balance += event.amount;
      state.transactions.push({ ...row, amount: event.amount, label: event.label });
    } else if (event.type === 'purchase') {
      const item=Object.hasOwn(itemsById,event.itemId)?itemsById[event.itemId]:null;
      if(!item || event.kind!==item.kind || event.amount!==item.price || !validText(event.label,limits.noteLength)) throw new Error('Giao dịch mua không hợp lệ.');
      if(event.tankId!==(item.kind==='tank'?item.id:state.activeTankId)) throw new Error('Sai hồ nhận vật phẩm.');
      checkSex(state.tanks[event.tankId],item.id,event.sex);
      if(event.quarantine!==undefined && (event.quarantine!==true || item.kind!=='fish' || event.inBag===false))throw new Error('Cách nhận cá cách ly không hợp lệ.');
      const issue=purchaseIssue(state,item.id,state.activeTankId,!!state.tanks[state.activeTankId]?.environment?.water,event.quarantine===true);
      if(issue)throw new Error(issue);
      if(item.kind==='media' && event.filterId!==state.tanks[state.activeTankId].filterId)throw new Error('Sai bộ lọc nhận Matrix.');
      state.balance-=item.price;
      state.spent+=item.price;
      putInTank(state,item,event,tankTime);
      if(event.ecologyVersion!==undefined)ecologyClock=tankTime;
      state.transactions.push({...row,itemId:item.id,tankId:event.tankId,kind:item.kind,amount:item.price,label:event.label});
    } else if (event.type==='startEcology') {
      const version=event.ecologyVersion??1;
      if(event.ecologyVersion!==undefined && ![2,3,4,5].includes(event.ecologyVersion))throw new Error('Phiên bản hồ không hợp lệ.');
      const dormant=Object.values(state.tanks).filter(tank=>version===5?!tank.waterSamples:version===4?!tank.fishLife:version===3?!tank.environment?.husbandry:version===2?!tank.environment?.water:!tank.environment);
      if (!dormant.length) throw new Error('Hồ đã bắt đầu mô phỏng.');
      ecologyClock=tankTime;
      for (const tank of dormant){
        if(!tank.environment){startTankEcology(tank,tankTime,version>=2,version);continue;}
        advanceTankEcology(tank,tankTime);
        if(version>=2)startTankWater(tank);
        if(version>=3){startHusbandry(tank);startBreeding(tank);}
        if(version>=4)startAdvancedCare(tank,tankTime);
        if(version>=5)startFullHabitat(tank,tankTime);
      }
    } else if(event.type==='habitat'){
      if(!studio&&(workshops.has(event.action)||event.action==='addWaterLitres'))throw new Error('Thiết lập này chỉ có trong Thủy Cảnh.');
      const tank=state.tanks[event.tankId];
      if(!tank?.fishLife || state.activeTankId!==event.tankId)throw new Error('Hãy chọn lại hồ cần chăm.');
      const cost=carePrice(event.action,event.value);
      if(studio&&cost)throw new Error('Hãy lấy thiết bị hoặc vật tư đã mua từ kho.');
      if(cost!==event.amount || cost>state.balance)throw new Error('Giá hoặc số dư quỹ không phù hợp.');
      if(['releaseBag','isolateBag'].includes(event.action) && tank.fishLife.fish[event.value]?.bagStart!==event.bagStart)throw new Error('Túi cá đã thay đổi.');
      if(event.action==='releaseQuarantineTo'){
        const targetId=event.value?.to;
        if(typeof targetId!=='string'||targetId===tank.id||!Object.hasOwn(state.tanks,targetId))throw new Error('Hãy chọn hồ nhận cá cách ly.');
        const target=state.tanks[targetId];advanceTankEcology(target,tankTime);
        releaseQuarantineTo(tank,target,event.value.token,tankTime);armTankHunt(target,tankTime);
      }else{
        applyAdvancedCare(tank,event.action,event.value,tankTime);
        if(['isolateBag','releaseQuarantine'].includes(event.action))armTankHunt(tank,tankTime);
      }
      if(cost){
        state.spent+=cost;
        state.balance-=cost;
        state.transactions.push({...row,type:'purchase',tankId:tank.id,kind:'supply',amount:cost,label:equipmentNames[event.action==='buyFood'?event.value:event.action]});
      }
    } else if(waterActions.has(event.type)){
      applyWaterAction(state,event,tankTime);
    } else if(careActions.has(event.type)){
      applyCareAction(state,event,tankTime);
    } else if (event.type==='cleanTank') {
      if (event.tankId!==state.activeTankId) throw new Error('Sai hồ cần vệ sinh.');
      cleanTankEcology(state.tanks[event.tankId],event.kind);
    }else if(event.type==='studioSiphon'){
      if(!studio||event.tankId!==state.activeTankId||!state.tanks[event.tankId]||!state.inventory[siphonItem.id])
        throw new Error('Chọn hồ và mua bộ hút cặn trước.');
      siphonTank(state.tanks[event.tankId],event.percent);
    }else if(event.type==='studioFilterChambers'){
      if(!studio)throw new Error('Chỉ chỉnh ngăn lọc ở Thủy Cảnh.');
      applyFilterChambers(state,state.tanks[event.tankId],event.filterId,event.slots,event.expected,tankTime);
    } else if (event.type==='moveFish') {
      const source=state.tanks[event.tankId], target=state.tanks[event.toTankId];
      advanceTankEcology(target,tankTime);
      const {issue,index}=movingFish(state,event.fishId,event.toTankId,event.tankId,event.sex);
      if (issue) throw new Error(issue);
      if (!source.environment || !target.environment) throw new Error('Hồ chưa bắt đầu mô phỏng.');
      if(event.inBag!==undefined && (!source.fishLife||!target.fishLife||typeof event.inBag!=='boolean'))throw new Error('Cách chuyển cá không hợp lệ.');
      if(source.fishLife)moveLifeFish(source,target,index,tankTime,event.inBag!==false);
      if(source.breeding)moveBreedingAdult(source,target,index);
      source.fish.splice(index,1);
      target.fish.push(event.fishId);
      armTankHunt(source,tankTime);
      armTankHunt(target,tankTime);
    } else if (event.type==='selectTank') {
      if (!Object.hasOwn(state.tanks,event.tankId))throw new Error('Bạn chưa sở hữu hồ này.');
      state.activeTankId=event.tankId;
    } else if(event.type==='studioTankFilm'){
      const tank=state.tanks[event.tankId],bit=tankFilmBit(event.face);
      if(!studio||!tank||event.tankId!==state.activeTankId)throw new Error('Hãy chọn lại hồ cần dán đề-can.');
      if(!bit||typeof event.covered!=='boolean')throw new Error('Mặt kính hoặc trạng thái đề-can không hợp lệ.');
      const mask=tank.blackFilm??0;
      tank.blackFilm=event.covered?mask|bit:mask&~bit;
    } else if(event.type==='changeLamp'){
      const tank=state.tanks[event.tankId];
      if(!tank?.lighting || event.tankId!==state.activeTankId)throw new Error('Hãy chọn lại hồ có đèn.');
      if(event.from!==tank.lighting.active)throw new Error('Đèn đang lắp đã thay đổi. Hãy chọn lại.');
      if(event.setting==='equip')equipLamp(tank,event.value);
      else if(event.setting==='power')setLampPower(tank,event.value);
      else if(event.setting==='mode')setLampMode(tank,event.value);
      else if(event.setting==='level')setLampLevel(tank,event.value);
      else throw new Error('Thao tác chỉnh đèn không hợp lệ.');
    } else if (event.type==='installFilter') {
      const tank=state.tanks[state.activeTankId];
      if(event.tankId!==state.activeTankId || !tank)throw new Error('Sai hồ lắp bộ lọc.');
      const issue=filterIssue(tank,event.filterId);
      if(issue)throw new Error(issue);
      tank.filterId=event.filterId;
    } else if (event.type === 'adjustment') {
      if (!Number.isSafeInteger(event.amount) || event.amount < 1 || event.amount > state.balance || event.label !== ADJUSTMENT_LABEL) throw new Error('Khoản điều chỉnh không hợp lệ.');
      state.balance -= event.amount;
      state.adjusted += event.amount;
      state.transactions.push({ ...row, amount: event.amount, label: ADJUSTMENT_LABEL });
    } else if (event.type==='studioFeed'){
      if(!studio||event.tankId!==state.activeTankId||!Object.hasOwn(state.tanks,event.tankId))
        throw new Error('Hãy chọn hồ cần rải thức ăn.');
      const tank=state.tanks[event.tankId];
      const nutrition=consumeFoodSpoons(tank,event.spoons,tankTime);
      serveSpoons(tank,event.spoons,tankTime,nutrition);
      tank.lastFedAt=event.at;tank.feedCount++;armTankHunt(tank,tankTime);
    } else if (event.type === 'feed') {
      const tank=state.tanks[state.activeTankId];
      if (!tank || !(tank.fish.length || tank.breeding&&fryCount(tank)) || event.tankId!==tank.id || tank.lastFedAt && time < Date.parse(tank.lastFedAt) + limits.feedIntervalMs) throw new Error('Lượt cho cá ăn không hợp lệ.');
      if(tank.environment?.husbandry)feedTankPortion(tank,event.portion===undefined?'normal':event.portion,tankTime);
      else if(event.portion!==undefined)throw new Error('Khẩu phần không thuộc phiên bản hồ này.');
      tank.lastFedAt=event.at;
      tank.feedCount++;
      armTankHunt(tank,tankTime);
    } else if (event.type === 'goal') {
      if (!wholeAmount(event.amount) || !validText(event.name, limits.goalNameLength)) throw new Error('Mục tiêu không hợp lệ.');
      state.goal = { name: event.name, amount: event.amount };
    } else throw new Error('Loại giao dịch không hợp lệ.');
    if(studio)state.balance=studioBalance;
    if (event.day > latestDay) latestDay = event.day;
  }
  if(studio&&seen.size&&!separateFurniture)throw new Error('Bản lưu cũ chưa được chuyển sang phòng 3D.');
  Object.assign(history,{separateFurniture,latestDay,ecologyClock});
}

function projectTime(state,{totals,latestDay,ecologyClock},now,studio){
  const today=vietnamDay(now);
  state.clockBehind = today < latestDay;
  state.todaySaved = totals.get(today) ?? 0;
  state.remainingToday = state.clockBehind ? 0 : limits.dailyDeposit - state.todaySaved;
  state.streak = streakFor(totals, today);
  state.transactions.reverse();
  for (const room of Object.values(state.tanks)) {
    advanceTankEcology(room,Math.max(+now,ecologyClock??-Infinity));
    room.ecology=ecologyView(room);
    if(studio)room.ecology.layout={positions:room.positions,roomPosition:room.roomPosition,substrate:room.substrate,sandPatches:room.sandPatches,rocks:room.rocks};
  }
  state.needsEcologyStart=Object.values(state.tanks).some(room=>!room.waterSamples);
  const tank=state.tanks[state.activeTankId];
  state.ecology=tank?.ecology??ecologyView(null);
  state.hasTank=Boolean(tank);
  state.fish=tank?.fish ?? [];
  state.plants=tank?.plants ?? [];
  state.filterId=tank?.filterId ?? null;
  state.filters=tank?.filters ?? {};
  state.matrixCount=state.filters[state.filterId] || 0;
  state.capacity=tankCapacity(tank);
  state.lastFedAt=tank?.lastFedAt ?? null;
  state.feedCount=tank?.feedCount ?? 0;
  const lastFeed = state.lastFedAt ? Date.parse(state.lastFedAt) : null;
  state.feedReadyAt = lastFeed === null ? null : new Date(lastFeed + limits.feedIntervalMs).toISOString();
  state.canFeed = !!(state.fish.length || tank?.breeding&&fryCount(tank)) && (lastFeed === null || +now >= lastFeed + limits.feedIntervalMs);
  if(studio){
    const food=state.ecology.garden?.food;
    state.feedReadyAt=null;state.canFeed=!!(food?.remaining>0&&!food.spoiled);
  }
  state.satiety = state.ecology.husbandry?.satiety ?? (state.fish.length === 0 ? 0 : lastFeed === null ? 65 : Math.max(0, Math.min(100, Math.round(100 - (now - lastFeed) / HOUR * 100 / 24))));
  return state;
}

function replay(events,now,rejectFuture=false,studio=false) {
  const history=emptyHistory(studio);
  applyHistory(history,events,now,rejectFuture,studio);
  return projectTime(history.state,history,now,studio);
}

function migrateDeposits(events, now) {
  const seen = new Set(), totals = new Map(), deposits = [];
  for (const event of events) {
    if (event?.type !== 'deposit') continue;
    const time = recordTime(event);
    const oldDay = Date.parse(event.day + 'T00:00:00Z');
    if (seen.has(event.id) || !wholeAmount(event.amount) || !validText(event.label, limits.noteLength) || time > +now
      || !Number.isFinite(oldDay) || new Date(oldDay).toISOString().slice(0, 10) !== event.day
      || time < oldDay - 14 * HOUR || time >= oldDay + 36 * HOUR) throw new Error('Lịch sử tiết kiệm cũ không hợp lệ.');
    seen.add(event.id);
    deposits.push({ type: 'deposit', id: event.id, at: event.at, day: vietnamDay(time), amount: event.amount, label: event.label });
  }
  deposits.sort((a, b) => a.at.localeCompare(b.at));
  return deposits.flatMap(event => {
    const prior = totals.get(event.day) ?? 0;
    const amount = Math.min(event.amount, limits.legacyDailyDeposit - prior);
    totals.set(event.day, prior + amount);
    return amount ? [{ ...event, amount }] : [];
  });
}

function savedEvents(record) {
  if (![2, 3, 4, 5, 6, 7, 8, 9].includes(record.version) || !Array.isArray(record.events)) throw new Error('Phiên bản sổ chưa được hỗ trợ.');
  if(record.version===9)return record.events;
  if(record.events.some(e=>e.ecologyVersion===5||e.quarantine!==undefined||e.type==='habitat'&&isNewHabitatAction(e.action)))throw new Error('Hoạt động chăm hồ chưa có trong phiên bản sổ cũ.');
  if(record.version===8)return record.events;
  if(record.events.some(e=>e.type==='changeLamp'||e.type==='purchase'&&e.kind==='lamp'))throw new Error('Đèn này chưa có trong phiên bản sổ cũ.');
  if(record.version===7)return record.events;
  if(record.events.some(e=>e.type==='habitat'||e.ecologyVersion===4||e.inBag!==undefined))throw new Error('Giao dịch không thuộc phiên bản sổ cũ.');
  if(record.version===6)return record.events;
  if(record.events.some(e=>careActions.has(e.type)||e.ecologyVersion===3||e.portion!==undefined||e.sex!==undefined))
    throw new Error('Giao dịch không thuộc phiên bản sổ cũ.');
  if (record.version===5)return record.events;
  if (record.version===4){
    if(record.events.some(e=>waterActions.has(e.type)||e.ecologyVersion===2))throw new Error('Giao dịch không thuộc phiên bản sổ cũ.');
    return record.events;
  }

  // Historical saves must meet the rules in force when their entries were made.
  const totals = new Map();
  const oldTypes = new Set(['deposit', 'purchase', 'feed', 'adjustment', 'goal', 'selectTank', 'installFilter']);
  for (const event of record.events) {
    if (!oldTypes.has(event.type) || event.ecologyVersion !== undefined || event.countedToday !== undefined)
      throw new Error('Giao dịch không thuộc phiên bản sổ cũ.');
    if (event.type !== 'deposit') continue;
    const total = (totals.get(event.day) ?? 0) + event.amount;
    if (!wholeAmount(event.amount) || total > limits.legacyDailyDeposit) throw new Error('Khoản tiết kiệm cũ vượt hạn mức.');
    totals.set(event.day, total);
  }
  return record.version === 2 ? migrateTankEvents(record.events) : record.events;
}

function savedStudioEvents(record){
  if(!Array.isArray(record.events)||![9,10].includes(record.version))throw new Error('Phiên bản phòng chưa được hỗ trợ.');
  if(record.version===10||!record.events.length)return record.events;
  if(record.events.some(e=>e.type==='separateFurniture'||e.roomVersion!==undefined))throw new Error('Lịch sử chuyển đổi phòng không hợp lệ.');
  const taken=new Set(record.events.map(event=>event.id));
  let id='studio-separate-furniture',i=0;
  while(taken.has(id))id='studio-separate-furniture-'+(++i);
  const {at,day}=record.events.at(-1);
  return [...record.events,{type:'separateFurniture',id,at,day}];
}
function parseBackup(json, now, studio) {
  try {
    if (typeof json !== 'string' || json.length > 20_000_000) throw new Error();
    const record = JSON.parse(json);
    if (record.format !== (studio?'thuy-canh':'aqua-savings') || !Array.isArray(record.events)) throw new Error();
    const events = studio?savedStudioEvents(record):record.version===1?migrateDeposits(record.events,now):savedEvents(record);
    replay(events, now, true,studio);
    return events;
  } catch { throw new Error('Tệp sao lưu không hợp lệ hoặc không tương thích với phiên bản này.'); }
}


function browserStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

function savingsNow() {
  const clock=globalThis.AquaSaveAndroid;
  if(typeof clock?.savingsTimeMillis==='function'){
    const milliseconds=Number(clock.savingsTimeMillis());
    if(Number.isSafeInteger(milliseconds)&&milliseconds>0)return new Date(milliseconds);
  }
  return new Date();
}

// Chromium can serve an older localStorage snapshot to another renderer, even
// inside a Web Lock. Read the ledger being changed inside one IDB transaction.
// localStorage mirrors successful writes for immediate rendering and tab events.
function indexedUpdate(indexedDB, readRaw, writeRaw,lockName) {
  let connection;
  return async work => {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(lockName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('mutex');
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(new Error('Trình duyệt chưa thể mở bộ nhớ của hồ cá.'));
    }).catch(error => { connection = undefined; throw error; });
    const db = await connection;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('mutex', 'readwrite');
      const ledger = transaction.objectStore('mutex');
      const request = ledger.get('ledger');
      let result, failure, previous, mirrored = false;
      request.onsuccess = () => {
        try {
          previous = request.result ?? readRaw();
          result = work(previous);
          if (result.raw === undefined) return;
          const update = ledger.put(result.raw, 'ledger');
          update.onsuccess = () => {
            try { writeRaw(result.raw); mirrored = true; }
            catch (error) { failure = error; transaction.abort(); }
          };
        } catch (error) { failure = error; transaction.abort(); }
      };
      transaction.oncomplete = () => resolve(result.state);
      transaction.onabort = () => {
        try { if (mirrored && readRaw() === result.raw) writeRaw(previous); }
        catch (error) { failure ??= error; }
        reject(failure ?? new Error('Không thể lưu thay đổi vào hồ cá.'));
      };
    });
  };
}

export function createGameStore({
  edition = 'savings', storage = browserStorage(), now = savingsNow, locks = globalThis.navigator?.locks,
  indexedDB = globalThis.indexedDB, eventTarget = globalThis.window,
  makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
} = {}) {
  const studio=edition==='studio';
  const storageKey=studio?'thuy-canh.habitat.v1':STORAGE_KEY;
  const lockName=storageKey+'.write';
  const project=(events,date)=>replay(events,date,false,studio);
  const listeners = new Set();
  let clockTimer,checkpoint;

  function readRaw(key = storageKey) {
    if (!storage) return null;
    try { return storage.getItem(key); } catch { throw new Error('Trình duyệt đang chặn quyền đọc dữ liệu của hồ cá.'); }
  }

  function read(raw = readRaw()) {
    if(checkpoint&&raw===checkpoint.raw)return checkpoint.events.slice();
    if (raw === null) return [];
    try {
      const record=JSON.parse(raw);
      return studio?savedStudioEvents(record):savedEvents(record);
    } catch { throw new Error('Không thể đọc bản lưu hiện tại của hồ cá.'); }
  }

  function writeRaw(raw) {
    if (!storage) throw new Error('Hãy bật bộ nhớ trang web để lưu hồ cá trên máy.');
    try {
      if (raw === null) storage.removeItem(storageKey);
      else storage.setItem(storageKey, raw);
    }
    catch { throw new Error('Chưa lưu được thay đổi. Hãy kiểm tra dung lượng và quyền lưu dữ liệu của trình duyệt.'); }
  }

  function localUpdate(work) {
    if (globalThis.window && storage === browserStorage()) {
      if (!locks?.request || !globalThis.caches) throw new Error('Trình duyệt chưa cho phép lưu giao dịch an toàn. Hãy bật bộ nhớ trang web.');
      // A shared CacheStorage record is fresh across renderer processes. Each
      // reader/writer holds the same Web Lock until both copies are committed.
      return locks.request(lockName, async () => {
        const cache = await globalThis.caches.open(lockName);
        const key = studio?'https://thuy-canh.invalid/ledger/v1':'https://aquasave.invalid/ledger/v2';
        const entry = await cache.match(key);
        const prior = entry ? await entry.text() : readRaw();
        const result = work(prior);
        if (result.raw !== undefined) {
          await cache.put(key, new Response(result.raw));
          try { writeRaw(result.raw); }
          catch (error) {
            if (prior === null) await cache.delete(key);
            else await cache.put(key, new Response(prior));
            throw error;
          }
        }
        return result.state;
      });
    }
    const run = () => {
      const result = work(readRaw());
      if (result.raw !== undefined) writeRaw(result.raw);
      return result.state;
    };
    return locks?.request ? locks.request(lockName, run) : run();
  }
  const update = indexedDB ? indexedUpdate(indexedDB, readRaw, writeRaw,lockName) : localUpdate;

  function newRecord(events, date) {
    return { raw: JSON.stringify({ version: studio?10:9, events }), state: project(events, date) };
  }

  function activateOldTanks(events,date,reservedId) {
    const used=new Set(events.map(e=>e.id));
    let n=events.length, id='ecology-start-'+n;
    while (used.has(id)||reservedId===id) id='ecology-start-'+(++n);
    events.push({type:'startEcology',ecologyVersion:5,id,at:date.toISOString(),day:vietnamDay(date)});
  }

  // Checkpoints are process-local and keyed by the exact bytes the transaction
  // read. A rollback, another tab or a restored backup therefore cannot reuse
  // the wrong history, even when two saves have the same number of events.
  function projection(raw,events,date){
    if(!studio||typeof structuredClone!=='function'){
      return {view:()=>project(events,date),record:()=>newRecord(events,date)};
    }
    if(!checkpoint||checkpoint.raw!==raw){
      const history=emptyHistory(true);
      applyHistory(history,events,date,false,true);
      checkpoint={raw,events:events.slice(),history};
    }
    const base=checkpoint;
    let history=base.history,count=base.events.length;
    function view(){
      if(count<events.length){
        if(history===base.history)history=structuredClone(history);
        applyHistory(history,events.slice(count),date,false,true);
        count=events.length;
      }
      return projectTime(structuredClone(history.state),history,date,true);
    }
    function record(){
      const state=view(),raw=JSON.stringify({version:10,events});
      checkpoint={raw,events:events.slice(),history};
      return {raw,state};
    }
    return {view,record};
  }

  function getState() {
    const date=new Date(now()),raw=readRaw();
    return projection(raw,read(raw),date).view();
  }

  function schedule(state) {
    clearTimeout(clockTimer);
    if (!eventTarget || listeners.size === 0) return;
    const date = new Date(now());
    const midnight = Date.parse(vietnamDay(date) + 'T00:00:00+07:00') + DAY;
    const feedDue = state.canFeed || !state.feedReadyAt ? Infinity : Date.parse(state.feedReadyAt);
    const nextHunt = state.ecology.nextHuntAt ? Date.parse(state.ecology.nextHuntAt) : Infinity;
    const waterUpdate = state.hasTank ? +date+60_000 : Infinity;
    clockTimer = setTimeout(() => publish(getState()), Math.max(50, Math.min(+midnight, feedDue,nextHunt,waterUpdate) - date.getTime() + 50));
  }

  function publish(state) {
    schedule(state);
    for (const listener of listeners) {
      try { listener(state); } catch (error) { console.error(error); }
    }
  }

  function onStorage(event) {
    if (event.key === storageKey || event.key === null) publish(getState());
  }

  function subscribe(listener) {
    const first = listeners.size === 0;
    listeners.add(listener);
    if (first) {
      eventTarget?.addEventListener('storage', onStorage);
      schedule(getState());
    }
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        eventTarget?.removeEventListener('storage', onStorage);
        clearTimeout(clockTimer);
      }
    };
  }

  async function change(requestId, build) {
    const id = requestId ?? makeId();
    if (!validText(id, 160)) throw new Error('Mã giao dịch không hợp lệ.');
    const next = await update(raw => {
      const events = read(raw);
      const date = new Date(now());
      const projected=projection(raw,events,date);
      if(studio&&!events.length)events.push({type:'studioOpening',roomVersion:2,id:'studio-opening',at:date.toISOString(),day:vietnamDay(date)});
      let state = projected.view();
      if (events.some(event => event.id === id)) return { state };
      if (state.needsEcologyStart) {
        activateOldTanks(events,date,id);
        state=projected.view();
      }
      const entries=[].concat(build(state));
      entries.forEach((entry,index)=>events.push({ ...entry,id:index===0?id:makeId(),at:date.toISOString(),day:vietnamDay(date) }));
      return projected.record();
    });
    publish(getState());
    return next;
  }

  return {
    getState, subscribe,
    async startEcology() {
      const next=await update(raw=>{
        const date=new Date(now()), events=read(raw), projected=projection(raw,events,date), state=projected.view();
        // The Android WebView can reopen with an older synchronous mirror after
        // an update. Restore the transactional ledger before showing its balance.
        if(studio&&!events.length){
          return newRecord([{type:'studioOpening',roomVersion:2,id:'studio-opening',at:date.toISOString(),day:vietnamDay(date)}],date);
        }
        if(studio&&raw&&JSON.parse(raw).version===9)return projected.record();
        if (!state.needsEcologyStart) return raw===readRaw() ? {state} : {state,raw};
        activateOldTanks(events,date);
        return projected.record();
      });
      publish(getState());
      return next;
    },
    exportSave() {
      const events = read();
      project(events, new Date(now()));
      return JSON.stringify({ format: studio?'thuy-canh':'aqua-savings', version: studio?10:9, events }, null, 2);
    },
    exportLegacySave() {
      if(studio)return null;
      const raw = readRaw(LEGACY_KEY);
      if (raw === null) return null;
      try {
        const record = JSON.parse(raw);
        if (record.version !== 1 || !Array.isArray(record.events)) return null;
        return JSON.stringify({ format: 'aqua-savings', version: 1, events: record.events }, null, 2);
      } catch { return null; }
    },
    async importSave(json) {
      const next = await update(() => {
        const date = new Date(now());
        return newRecord(parseBackup(json, date,studio), date);
      });
      publish(getState());
      return next;
    },
    deposit(amount, note = '', requestId, countedToday) {
      return change(requestId, state => {
        const issue = depositIssue(amount, state.todaySaved, state.clockBehind, countedToday);
        if (issue) throw new Error(issue);
        const label = textField(note, limits.noteLength, 'Ghi chú') || 'Tiết kiệm';
        const entry = { type: 'deposit', amount, label };
        if (state.todaySaved + amount > limits.reviewDailyDeposit) entry.countedToday = countedToday;
        return entry;
      });
    },
    buy(id, requestId, expectedTankId, expectedFilterId, expectedRisks, sex, inBag=true, quarantine=false) {
      return change(requestId, state => {
        if(studio)return stockOrder(state,id);
        if(typeof quarantine!=='boolean'||quarantine&&(inBag!==true||itemsById[id]?.kind!=='fish'))throw new Error('Cách nhận cá mới không hợp lệ.');
        const issue = purchaseIssue(state, id,state.activeTankId,true,quarantine);
        if (issue) throw new Error(issue);
        const item=itemsById[id];
        if(item.kind!=='tank' && expectedTankId!==undefined && state.activeTankId!==expectedTankId)throw new Error('Hồ đang chọn vừa thay đổi. Hãy chọn lại món đồ.');
        if(item.kind==='media' && expectedFilterId!==undefined && state.filterId!==expectedFilterId)throw new Error('Bộ lọc vừa thay đổi. Hãy kiểm tra lại ngăn Matrix.');
        if(item.kind==='fish'&&!quarantine) checkStockingRisks(state.tanks[state.activeTankId],id,expectedRisks);
        const row={type:'purchase',kind:item.kind,itemId:id,tankId:item.kind==='tank'?id:state.activeTankId,label:item.name,amount:item.price};
        if(item.kind==='tank')row.ecologyVersion=5;
        if(quarantine)row.quarantine=true;
        if(item.kind==='fish'&&inBag!==true)row.inBag=inBag;
        if(sex!==undefined)row.sex=sex;
        return item.kind==='media'?{...row,filterId:state.filterId}:row;
      });
    },
    buyStock(id,quantity,requestId){
      return change(requestId,state=>{
        if(!studio)throw new Error('Kho đồ chỉ dùng trong Thủy Cảnh.');
        return stockOrder(state,id,quantity);
      });
    },
    buyStockCart(lines,requestId){
      return change(requestId,state=>{
        if(!studio)throw new Error('Kho đồ chỉ dùng trong Thủy Cảnh.');
        if(!Array.isArray(lines)||!lines.length)throw new Error('Giỏ hàng đang trống.');
        const ids=new Set();
        let spent=state.spent;
        return lines.map(({id,quantity})=>{
          if(ids.has(id)||!Number.isSafeInteger(quantity)||quantity<1)throw new Error('Giỏ hàng không hợp lệ.');
          ids.add(id);
          const order=stockOrder(state,id,quantity);
          spent+=order.amount;
          if(!Number.isSafeInteger(spent))throw new Error('Tổng đơn vượt giới hạn lưu trữ của thiết bị.');
          return order;
        });
      });
    },
    placementIssue(id,tankId,options={},position){
      return studio?placementIssue(getState(),id,tankId,options,position):'Kho đồ chỉ dùng trong Thủy Cảnh.';
    },
    furnishRoom(id,position,requestId){
      const point=position&&{...position};
      return change(requestId,state=>{
        if(!studio||!isRoomFurniture(id))throw new Error('Chỉ đặt hồ hoặc kệ trong phòng.');
        const available=state.inventory[id]?state:{...state,inventory:{...state.inventory,[id]:1}};
        const issue=placementIssue(available,id,id,{},point,false);
        if(issue)throw new Error(issue);
        return {type:'furnishRoom',itemId:id,tankId:id,position:point};
      });
    },
    placeFromInventory(id,tankId,position,options={},requestId){
      // Capture the editor's stroke before the inventory write waits for its lock.
      if(Array.isArray(options?.points)&&options.points.length<=sandBagCapacity(id)){
        options={...options,points:options.points.map(p=>p&&typeof p==='object'&&!Array.isArray(p)?{...p}:p)};
      }
      return change(requestId,state=>{
        if(!studio)throw new Error('Kho đồ chỉ dùng trong Thủy Cảnh.');
        const issue=placementIssue(state,id,tankId,options,position,false);if(issue)throw new Error(issue);
        const checked={...options};
        if(studioItem(id).kind==='media')checked.filterId=state.tanks[tankId].filterId;
        return {type:'placeInventory',itemId:id,tankId,...(position!=null?{position:{...position}}:{}),...(Object.keys(checked).length?{options:checked}:{})};
      });
    },
    repositionItem(id,tankId,position,requestId){
      return change(requestId,state=>{
        if(!studio)throw new Error('Chỉ bố trí vật phẩm trong Thủy Cảnh.');
        const issue=repositionIssue(state,id,tankId,position);if(issue)throw new Error(issue);
        return {type:'repositionItem',itemId:id,tankId,position:{...position}};
      });
    },
    recoverItem(id,tankId,requestId){
      return change(requestId,()=>{
        if(!studio)throw new Error('Chỉ thu về kho trong Thủy Cảnh.');
        return {type:'recoverItem',itemId:id,tankId};
      });
    },
    selectTank(tankId,requestId) {
      return change(requestId,()=>({type:'selectTank',tankId}));
    },
    setTankFilm(tankId,face,covered,requestId){
      return change(requestId,()=>({type:'studioTankFilm',tankId,face,covered}));
    },
    setRoomWeather(ambient,requestId,climate){
      return change(requestId,()=>({type:'studioWeather',ambient,
        ...(climate?{until:climate.until,humidity:climate.humidity}:{})}));
    },
    changeLamp(setting,value,expectedTankId,expectedLampId,requestId) {
      return change(requestId,state=>{
        const tank=state.tanks[expectedTankId];
        if(state.activeTankId!==expectedTankId||!tank?.lighting)throw new Error('Hãy chọn lại hồ có đèn.');
        if(expectedLampId!==tank.lighting.active)throw new Error('Đèn đang lắp đã thay đổi. Hãy chọn lại.');
        return {type:'changeLamp',tankId:tank.id,setting,value,from:expectedLampId};
      });
    },
    installFilter(filterId,expectedTankId,requestId) {
      return change(requestId,state=>{
        if(expectedTankId!==state.activeTankId)throw new Error('Hãy chọn lại hồ cần lắp lọc.');
        return {type:'installFilter',filterId,tankId:state.activeTankId};
      });
    },
    stockingRisks(id,tankId,sourceId,sex) {
      const state=getState(), target=tankId??state.activeTankId;
      if (itemsById[id]?.kind!=='fish'||!Object.hasOwn(state.tanks,target)) return [];
      const room=state.tanks[target];
      const source=state.tanks[sourceId];
      const index=source?.fish.findIndex((fish,i)=>fish===id&&(sex===undefined||source.breeding?.sexes[i]===sex));
      return stockingPreview(room,id,room.environment?.cursor,source?.fishLife?.fish[index]);
    },
    moveIssue(id,toTankId,fromTankId,sex) {
      const state=getState();
      return movingFish(state,id,toTankId,fromTankId??state.activeTankId,sex).issue;
    },
    moveFish(fishId,toTankId,fromTankId,requestId,expectedRisks,sex) {
      return change(requestId,state=>{
        const source=fromTankId??state.activeTankId;
        const {issue,index}=movingFish(state,fishId,toTankId,source,sex);
        if (issue) throw new Error(issue);
        checkStockingRisks(state.tanks[toTankId],fishId,expectedRisks,state.tanks[source].fishLife?.fish[index]);
        return {type:'moveFish',fishId,toTankId,tankId:source,...(sex===undefined?{}:{sex})};
      });
    },
    cleanTank(kind,expectedTankId,requestId) {
      return change(requestId,state=>{
        if(studio&&kind==='waste')throw new Error('Dùng bộ hút cặn từ bảng thao tác của hồ.');
        if (!state.hasTank || expectedTankId!==state.activeTankId) throw new Error('Hãy chọn lại hồ cần vệ sinh.');
        return {type:'cleanTank',kind,tankId:state.activeTankId};
      });
    },
    siphon(tankId,percent,requestId){
      return change(requestId,()=>({type:'studioSiphon',tankId,percent}));
    },
    setFilterChambers(tankId,filterId,slots,expected,requestId){
      return change(requestId,()=>({type:'studioFilterChambers',tankId,filterId,slots,expected}));
    },
    reconcile(countedBalance, requestId, expectedBalance) {
      return change(requestId, state => {
        if (expectedBalance !== undefined && state.balance !== expectedBalance) {
          throw new Error('Số dư vừa thay đổi. Hãy mở lại mục Đếm lại quỹ và kiểm tra số tiền.');
        }
        if (!Number.isSafeInteger(countedBalance) || countedBalance < 0 || countedBalance >= state.balance) {
          throw new Error('Số tiền kiểm đếm phải là số nguyên từ 0 đồng và thấp hơn số dư hiện tại.');
        }
        return { type: 'adjustment', amount: state.balance - countedBalance, label: ADJUSTMENT_LABEL };
      });
    },
    feed(requestId,expectedTankId,portion) {
      return change(requestId, state => {
        if(studio){
          if(expectedTankId!==undefined&&expectedTankId!==state.activeTankId)throw new Error('Hãy chọn lại hồ cần cho ăn.');
          const spoons=({small:1,normal:2,large:3})[portion??'normal'];
          return {type:'studioFeed',tankId:state.activeTankId,spoons};
        }
        if (!state.fish.length && !state.ecology.breeding?.count) throw new Error('Bạn cần có cá trong hồ để cho ăn.');
        if (!state.canFeed) throw new Error('Đàn cá vẫn còn no. Hãy quay lại vào bữa sau.');
        if(expectedTankId!==undefined&&expectedTankId!==state.activeTankId)throw new Error('Hãy chọn lại hồ cần cho ăn.');
        return { type: 'feed',tankId:state.activeTankId,...(portion===undefined?{}:{portion}) };
      });
    },
    feedSpoons(spoons,tankId,requestId){
      return change(requestId,state=>{
        if(!studio||!state.hasTank||state.activeTankId!==tankId)throw new Error('Hãy chọn hồ cần rải thức ăn.');
        return {type:'studioFeed',tankId,spoons};
      });
    },
    habitat(action,value,tankId,requestId,bagStart) {
      return change(requestId,state=>{
        if(!studio&&(workshops.has(action)||action==='addWaterLitres'))throw new Error('Thiết lập này chỉ có trong Thủy Cảnh.');
        if(!state.hasTank||tankId!==state.activeTankId)throw new Error('Hãy chọn lại hồ cần chăm.');
        const amount=carePrice(action,value);
        if(studio&&amount){
          const supply=supplyForCare(action,value);
          if(!supply||!state.inventory[supply.id])throw new Error('Hãy mua vật tư này trong cửa hàng rồi lấy từ kho.');
          const options=action==='insertRootTab'?{patchKey:value}:{};
          return {type:'placeInventory',itemId:supply.id,tankId,options};
        }
        if(amount>state.balance)throw new Error('Quỹ còn thiếu '+moneyFormat.format(amount-state.balance)+' ₫.');
        return {type:'habitat',tankId,action,amount,...(value===undefined?{}:{value}),...(['releaseBag','isolateBag'].includes(action)?{bagStart:bagStart??state.tanks[tankId].fishLife.fish[value]?.bagStart}:{})};
      });
    },
    setGoal(name, amount, requestId) {
      return change(requestId, () => {
        if (!wholeAmount(amount)) throw new Error('Số tiền mục tiêu phải là số nguyên dương hợp lệ.');
        const title = textField(name, limits.goalNameLength, 'Tên mục tiêu');
        if (!title) throw new Error('Hãy đặt tên cho mục tiêu tiết kiệm.');
        return { type: 'goal', name: title, amount };
      });
    },
    setPump(on,expectedTankId,expectedFilterId,requestId) {
      return change(requestId,()=>({type:'setPump',on,tankId:expectedTankId,filterId:expectedFilterId}));
    },
    rinseFilter(expectedTankId,expectedFilterId,requestId) {
      return change(requestId,()=>({type:'rinseFilter',tankId:expectedTankId,filterId:expectedFilterId}));
    },
    changeWater(expectedTankId,requestId) {
      return change(requestId,()=>({type:'changeWater',tankId:expectedTankId,percent:25}));
    },
    primeCycle(expectedTankId,requestId) {
      return change(requestId,()=>({type:'primeCycle',tankId:expectedTankId}));
    },
    setLight(hours,expectedTankId,requestId) {
      return change(requestId,()=>({type:'setLight',hours,tankId:expectedTankId}));
    },
    removeLeftovers(expectedTankId,requestId) {
      return change(requestId,()=>({type:'removeLeftovers',tankId:expectedTankId}));
    },
    startBreeding(speciesId,expectedTankId,requestId) {
      return change(requestId,()=>({type:'startBreeding',speciesId,tankId:expectedTankId}));
    },
    setNursery(on,expectedTankId,requestId) {
      return change(requestId,()=>({type:'setNursery',on,tankId:expectedTankId}));
    },
    releaseFry(expectedTankId,requestId) {
      return change(requestId,()=>({type:'releaseFry',tankId:expectedTankId}));
    },
    priceFor(id) { return studio?studioItem(id)?.price??null:Object.hasOwn(itemsById,id)?itemsById[id].price:null; },
    purchaseIssue(id,quarantine=false) { const state=getState();return studio?stockIssue(state,id):purchaseIssue(state,id,state.activeTankId,true,quarantine); },
  };
}

export const game = createGameStore();
