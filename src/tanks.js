import {buyLamp} from './lighting.js';
import {itemsById} from './catalog.js';
import {territoryIssue} from './fish-care.js';
import {quarantinePurchaseIssue} from './fish-welfare.js';
import {addMatrixToChambers,gearSettings} from './aquarium-workshop.js';

const format = new Intl.NumberFormat('vi-VN');
const itemFor = id => Object.hasOwn(itemsById,id) ? itemsById[id] : null;

export function tankCapacity(tank, filterId=tank?.filterId) {
  if (!tank) return 0;
  const filter = itemFor(filterId);
  return itemsById[tank.id].capacity + (filter?.capacityBonus || 0) + (tank.filters[filterId] || 0);
}

export function filterIssue(tank,id) {
  if (!tank || !Object.hasOwn(tank.filters,id)) return 'Hồ này chưa sở hữu bộ lọc đó.';
  return tank.fish.length > tankCapacity(tank,id) ? 'Bộ lọc này có sức chứa thấp hơn số cá trong hồ.' : '';
}

export function stockingIssue(tank,item,modern) {
  if(modern){
    const issue=territoryIssue(tank.fish,item.id);
    if(issue)return issue;
  }
  if (itemsById[tank.id].tier < item.minTier) return item.minTier===3
    ? 'Loài này cần hồ cấp 3 trong game.'
    : 'Loài này cần hồ suối dài hoặc hồ kính cong trong game.';
  if (tank.fish.length >= tankCapacity(tank)) return 'Hồ đã đầy. Lắp lọc hoặc thêm Matrix để tăng sức chứa.';
  return '';
}

export function moveIssue(state,fishId,toTankId,fromTankId=state.activeTankId,modern=true) {
  if (fromTankId !== state.activeTankId || !Object.hasOwn(state.tanks,fromTankId)) return 'Hãy chọn lại hồ có cá cần chuyển.';
  if (fromTankId === toTankId || !Object.hasOwn(state.tanks,toTankId)) return 'Bạn cần chọn một hồ khác đã sở hữu.';
  if (!state.tanks[fromTankId].fish.includes(fishId)) return 'Con cá này không còn trong hồ đang chọn.';
  return stockingIssue(state.tanks[toTankId],itemsById[fishId],modern);
}

export function purchaseIssue(state,id,target=state.activeTankId,modern=true,quarantine=false) {
  const item = itemFor(id);
  if (!item) return 'Vật phẩm này không có trong cửa hàng.';
  if(item.kind==='fish'&&item.studioOnly&&!state.inventory)return 'Loài cá này dành cho Thủy Cảnh.';
  const tank = state.tanks[target];
  if (item.kind === 'tank') {
    if(item.studioOnly&&!state.inventory)return 'Mẫu hồ này dành cho Thủy Cảnh.';
    if (Object.hasOwn(state.tanks,id)) return 'Bạn đã sở hữu hồ này.';
  } else {
    if (!tank || target !== state.activeTankId) return 'Hãy mua hồ hoặc chọn đúng hồ trước.';
    if (quarantine) {
      if(item.kind!=='fish')return 'Chỉ đưa cá mới vào bể cách ly.';
      const issue=quarantinePurchaseIssue(tank);
      if(issue)return issue;
    } else if (item.kind === 'fish') {
      const issue=stockingIssue(tank,item,modern);
      if (issue) return issue;
    }
    if (item.kind === 'plant' && tank.plants.includes(id)) return 'Hồ này đã có cụm cây này.';
    if (item.kind === 'filter' && Object.hasOwn(tank.filters,id)) return 'Hồ này đã sở hữu bộ lọc đó.';
    if (item.kind === 'lamp') {
      if (!tank.environment?.husbandry) return 'Hãy cập nhật hồ trước khi lắp đèn.';
      if (Object.hasOwn(tank.lighting?.owned||{},id)) return 'Hồ này đã sở hữu mẫu đèn đó.';
    }
    if (item.kind === 'media') {
      if (!tank.filterId) return 'Hãy mua và lắp một bộ lọc cho hồ trước.';
      if (tank.filters[tank.filterId]+(gearSettings(tank)?.media.length||0) >= itemsById[tank.filterId].mediaSlots) return 'Khoang vật liệu của bộ lọc đang lắp đã đầy.';
    }
  }
  return state.balance < item.price ? 'Cần thêm '+format.format(item.price-state.balance)+' ₫ để mua.' : '';
}

export function addPurchase(state,item) {
  if (item.kind === 'tank') {
    state.activeTankId = item.id;
    state.tanks[item.id] = {id:item.id,fish:[],plants:[],filters:{},filterId:null,lastFedAt:null,feedCount:0};
    return;
  }
  const tank = state.tanks[state.activeTankId];
  if (item.kind === 'fish') tank.fish.push(item.id);
  if (item.kind === 'plant') tank.plants.push(item.id);
  if (item.kind === 'filter') {
    tank.filters[item.id] = 0;
    if (!filterIssue(tank,item.id)) tank.filterId = item.id;
  }
  if (item.kind === 'lamp') buyLamp(tank,item.id);
  if (item.kind === 'media'){tank.filters[tank.filterId]++;addMatrixToChambers(tank);}
}

// Keep the original prices and labels in the ledger. Old purchases map
// one-to-one to freshwater inventory of the same purchase value.
export function migrateTankEvents(events) {
  const legacy = {tank:['tank','tank'], clownfish:['fish','swordtail'],tang:['fish','pearl_gourami'],
    butterfly:['fish','goldfish'],coral:['decor','anubias'],cave:['decor','java_fern'],kelp:['decor','vallisneria']};
  const oldFilters = ['internal','hangon','canister'];
  let nextFilter=0;
  return events.map(event=>{
    if (event.type==='feed') return {...event,tankId:'tank'};
    if (event.type!=='purchase') {
      if (!['goal','deposit','adjustment'].includes(event.type)) throw new Error('Loại giao dịch cũ không hợp lệ.');
      return event;
    }
    let id;
    if (event.itemId==='filter' && event.kind==='filter') id=oldFilters[nextFilter++];
    else if (Object.hasOwn(legacy,event.itemId) && legacy[event.itemId][0]===event.kind) id=legacy[event.itemId][1];
    if (!id || !itemFor(id)) throw new Error('Giao dịch cũ không hợp lệ.');
    return {...event,itemId:id,kind:itemsById[id].kind,tankId:'tank'};
  });
}
