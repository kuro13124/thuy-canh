import {itemsById} from './catalog.js';
import {filterChambers,applyWorkshop,mediaTypes} from './aquarium-workshop.js';

const countMatrix=slots=>slots.filter(id=>id==='matrix').length;
const sameSlots=(previous,slots)=>Array.isArray(slots)&&previous.length===slots.length&&previous.every((id,i)=>id===slots[i]);

export function applyFilterChambers(state,tank,filterId,slots,expected,time){
  const filter=itemsById[filterId];
  if(!tank||tank.id!==state.activeTankId||filterId!==tank.filterId||filter?.kind!=='filter')
    throw new Error('Bộ lọc đang lắp đã thay đổi.');
  const capacity=filter.mediaSlots,previous=filterChambers(tank,filterId,capacity);
  if(!sameSlots(previous,expected))throw new Error('Ngăn lọc đã thay đổi. Hãy mở lại bộ lọc.');
  if(!Array.isArray(slots)||slots.length!==capacity||
    !Array.from(slots).every(id=>id===null||id==='matrix'||typeof id==='string'&&Object.hasOwn(mediaTypes,id)))
    throw new Error('Vật liệu hoặc số ngăn lọc không hợp lệ.');
  if(sameSlots(previous,slots))return;
  const matrix=countMatrix(slots),difference=matrix-countMatrix(previous);
  const stock=(state.inventory.matrix||0)-difference;
  if(stock<0)throw new Error('Kho chưa đủ Matrix.');
  if(!Number.isSafeInteger(stock))throw new Error('Kho Matrix đã đầy.');
  if(tank.fish.length>itemsById[tank.id].capacity+filter.capacityBonus+matrix)
    throw new Error('Hãy chuyển bớt cá trước khi lấy Matrix ra khỏi lọc.');
  const gear=tank.environment.water.gear[filterId],before=gear?.bio;
  tank.filters[filterId]=matrix;
  applyWorkshop(tank,'setMediaPack',slots.filter(id=>id&&id!=='matrix'),time,capacity);
  tank.workshop.filters[filterId].chambers=[...slots];
  if(gear){
    const used=previous.filter(Boolean);
    const count=used.length;
    const retained=slots.filter(id=>{
      const match=id&&used.indexOf(id);
      if(id&&match>=0){used.splice(match,1);return true;}
      return false;
    }).length;
    gear.bio=before*(count?Math.max(.35,retained/count):1);
  }
  if(stock)state.inventory.matrix=stock;
  else delete state.inventory.matrix;
}
