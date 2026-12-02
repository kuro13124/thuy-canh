import {itemsById} from './catalog.js';
import {studioStandsById} from './stand-specs.js';
import {icon} from './icons.js';

export const studioRoutes={'ho-ca':['Phòng nuôi','Waves'],'bo-tri':['Bố trí','Layers'],'cham-soc':['Chăm sóc','HeartPulse'],'cua-hang':['Cửa hàng','ShoppingBag']};

export function studioFrame(route) {
  const nav=Object.entries(studioRoutes).map(([id,[label,symbol]])=>`<a class="nav-link ${route===id?'selected':''}" href="#${id}" ${route===id?'aria-current="page"':''}>${icon(symbol,20)}<span>${label}</span></a>`).join('');
  return `<header class="studio-head"><a class="studio-wordmark" href="#ho-ca"><span class="studio-mark">${icon('Waves',23)}</span>Thủy Cảnh</a>
    <div class="studio-actions"><button class="studio-funds" data-act="studio-funds" aria-label="Ví luôn ở mức tối đa">${icon('Wallet',16)} Ví MAX</button><button class="studio-round" data-act="studio-menu" aria-label="Tùy chọn ứng dụng">${icon('SlidersHorizontal',18)}</button></div></header>
    <input type="file" id="backup-input" accept="application/json,.json" hidden><main id="main"></main><nav class="studio-dock" aria-label="Điều hướng chính">${nav}</nav>`;
}

function furnitureInStock(state){
  return Object.keys(state.inventory||{}).filter(id=>state.inventory[id]>0&&(itemsById[id]?.kind==='tank'||studioStandsById[id]));
}
export function roomStatus(state){
  const stands=Object.keys(state.stands||{}).length,tanks=Object.keys(state.tanks).length;
  return tanks?`${tanks} hồ <span>·</span> ${stands} kệ <span>·</span> ${state.fish.length} cá trong hồ đang chọn`:
    stands?`${stands} kệ trong phòng`:'Phòng đang trống';
}
export function roomAction(state,feedButton){
  if(state.hasTank)return feedButton;
  return furnitureInStock(state).length?'<a href="#bo-tri" class="feed">Đặt đồ từ kho</a>':'<button data-act="studio-furniture-shop" class="feed">Chọn kệ và hồ</button>';
}
export function studioScene(state,picker,feedButton) {
  const tab=(action,symbol,label)=>`<button class="studio-round" data-act="${action}" title="${label}" aria-label="${label}">${icon(symbol,17)}</button>`;
  return `<div class="studio-title"><div><h1>Phòng nuôi cá</h1><p id="room-status">${roomStatus(state)}</p></div><div id="room-picker-slot">${picker}</div></div>
    <section class="studio-display" id="tank-frame" aria-label="Phòng nuôi cá ba chiều">
      <div class="studio-stage world-stage" id="tank-stage"><div id="aquarium" class="aquarium-mount"></div>
        <div class="studio-view-actions">${tab('reset','RotateCcw','Trở về cửa phòng')}<button class="studio-round enter-room-control" data-act="expand" aria-label="Vào phòng 3D">${icon('Maximize',17)}<span>Vào phòng 3D</span></button></div>
        <div class="room-visit-bar"><button class="room-leave" data-act="studio-room-exit">${icon('ArrowLeft',18)} Ra khỏi phòng</button><span id="visit-tank"></span></div>
        <div class="room-visit-tools"><button class="room-recenter" data-act="reset" aria-label="Trở về cửa phòng" title="Trở về cửa phòng">${icon('RotateCcw',18)}</button><button class="visit-inventory" data-act="studio-room-stock">${icon('PackageOpen',21)} Kho đồ</button></div>
        <button class="room-build" data-act="studio-room-stock" aria-label="Mở kho để bố trí đồ">${icon('Layers',16)} Bố trí</button></div>
      <div class="studio-scene-foot"><span>${icon('Hand',17)} <span class="room-gestures">Chạm sàn để đi · Vuốt để nhìn<small>Trong phòng 3D, dùng cần trái để di chuyển trên màn hình cảm ứng.</small></span></span><div id="tank-feed">${roomAction(state,feedButton)}</div></div></section>
    <div id="studio-below"></div>`;
}

export function studioOverview(state,img){
  if(!state.hasTank){
    const ids=furnitureInStock(state);
    return ids.length?`<section class="studio-stock"><div class="studio-section-head"><h2>Trong kho</h2><a class="studio-link" href="#bo-tri">Mở kho ${icon('ChevronRight',16)}</a></div><div class="studio-stock-list">${ids.map(id=>`<button class="studio-species" data-act="studio-setup" data-id="${id}"><img src="${img(id)}" alt=""><span><b>${(itemsById[id]||studioStandsById[id]).name}</b><small>Đặt vào phòng</small></span>${icon('ChevronRight',16)}</button>`).join('')}</div></section>`:
    `<section class="studio-stock"><div class="studio-section-head"><h2>Kệ và hồ</h2><button class="studio-link" data-act="studio-furniture-shop">Cửa hàng ${icon('ChevronRight',16)}</button></div>
    <div class="studio-furniture-picks"><button data-act="studio-stand-shop"><img src="${img('stand_cube')}" alt=""><b>Chọn kệ</b>${icon('ChevronRight',16)}</button><button data-act="studio-tank-shop"><img src="${img('tank')}" alt=""><b>Chọn hồ</b>${icon('ChevronRight',16)}</button></div></section>`;
  }
  const e=state.ecology,w=e.water,u=e.upkeep;
  const entries=[['Nhiệt độ',u.temperature+' °C','water','Droplet'],['Ánh sáng',e.husbandry.lightOn?'Đang sáng':'Đang tắt','light','Sun'],['Dòng lọc',w.flowPercent+'%','water','Waves']];
  const counts=new Map();
  for(const id of state.fish)counts.set(id,(counts.get(id)||0)+1);
  return `<section class="studio-readings" aria-label="Thông số hồ">${entries.map(([name,value,to,symbol])=>`<button data-act="studio-jump" data-value="${to}"><span>${icon(symbol,16)} ${name}</span><strong>${value}</strong></button>`).join('')}</section>
    <section class="studio-stock"><div class="studio-section-head"><h2>Đàn cá</h2><button class="studio-link" data-act="studio-fish-shop">Thêm cá ${icon('Plus',15)}</button></div>
    <div class="studio-stock-list">${counts.size?[...counts].map(([id,total])=>`<button class="studio-species" data-id="${id}" data-act="inspect"><img src="${img(id)}" alt=""><span><b>${itemsById[id].name}</b><small>${total} cá thể</small></span>${icon('ChevronRight',16)}</button>`).join(''):'<p>Hồ đang chờ đàn cá đầu tiên.</p>'}</div></section>`;
}

export const careGroups={daily:['Hằng ngày','Utensils'],water:['Nước & lọc','Droplet'],advanced:['Chuyên sâu','Sprout']};
export function studioCareShell(picker,group,content){
  return `<div class="studio-title"><h1>Chăm sóc</h1>${picker}</div>
    <div class="studio-segments" role="group" aria-label="Nhóm chăm sóc">${Object.entries(careGroups).map(([id,[name,symbol]])=>`<button data-act="studio-group" data-id="${id}" aria-pressed="${id===group}">${icon(symbol,16)} ${name}</button>`).join('')}</div>
    <section id="ecology-panel" class="studio-care-body ${group==='advanced'?'studio-deep':''}">${content}</section>`;
}
