import {itemsById} from './catalog.js';
import {studioStandsById} from './stand-specs.js';
import {icon} from './icons.js';
import {zoomControl} from './studio-controls.js';
import studioLogo from '../art/thuy-canh/icon.svg';
const logoSrc=studioLogo.replaceAll('&','&amp;').replaceAll('"','&quot;');

export const studioRoutes={'ho-ca':['Phòng nuôi','Waves'],'bo-tri':['Bố trí','Layers'],'cham-soc':['Chăm sóc','HeartPulse'],'cua-hang':['Cửa hàng','ShoppingBag']};

export function studioFrame(route) {
  const nav=Object.entries(studioRoutes).map(([id,[label,symbol]])=>`<a class="nav-link ${route===id?'selected':''}" href="#${id}" ${route===id?'aria-current="page"':''}>${icon(symbol,20)}<span>${label}</span></a>`).join('');
  return `<header class="studio-head"><a class="studio-wordmark" href="#ho-ca"><img class="studio-mark" src="${logoSrc}" alt="">Thủy Cảnh</a>
    <div class="studio-actions"><button class="studio-funds" data-act="studio-funds" aria-label="Ví luôn ở mức tối đa">${icon('Wallet',17)}<span>Ví <b>MAX</b></span></button><button class="studio-round studio-tuning" data-act="studio-menu" aria-label="Tùy chọn ứng dụng" title="Trung tâm điều khiển"><span class="studio-toggle-mark" aria-hidden="true"><i></i><i></i></span></button></div></header>
    <input type="file" id="backup-input" accept="application/json,.json" hidden><main id="main"></main><nav class="studio-dock" aria-label="Điều hướng chính">${nav}</nav>`;
}

function furnitureInStock(state){
  return Object.keys(state.inventory||{}).filter(id=>state.inventory[id]>0&&(itemsById[id]?.kind==='tank'||studioStandsById[id]));
}
export function roomStatus(state){
  const stands=Object.keys(state.stands||{}).length,tanks=Object.keys(state.tanks).length;
  return tanks?`${tanks} hồ <span>·</span> ${stands} kệ <span>·</span> ${state.fish.length} cá${tanks>1?' trong hồ này':''}`:
    stands?`${stands} kệ trong phòng`:'Phòng đang trống';
}
export function roomAction(state,feedButton){
  if(state.hasTank)return feedButton;
  return furnitureInStock(state).length?`<a href="#bo-tri" class="feed">${icon('Layers',16)} Đặt đồ từ kho</a>`:`<button data-act="studio-furniture-shop" class="feed">${icon('ShoppingBag',16)} Chọn kệ và hồ</button>`;
}
export function studioScene(state,picker,feedButton) {
  const tab=(action,symbol,label)=>`<button class="studio-round" data-act="${action}" title="${label}" aria-label="${label}">${icon(symbol,17)}</button>`;
  return `<section class="studio-display" id="tank-frame" aria-labelledby="studio-room-name">
      <div class="studio-stage world-stage" id="tank-stage"><div id="aquarium" class="aquarium-mount"></div>
        <div class="studio-view-actions"><div id="room-picker-slot">${picker}</div><div class="room-view-tools">${zoomControl()}${tab('reset','RotateCcw','Trở về cửa phòng')}</div></div>
        <div class="studio-hero-caption"><div><h1 id="studio-room-name">Phòng nuôi cá</h1><p id="room-status">${roomStatus(state)}</p></div><button class="enter-room-control" data-act="expand" aria-label="Vào phòng 3D">${icon('Maximize',20)}<span>Vào phòng 3D</span></button></div>
        <div class="room-visit-bar"><button class="room-leave" data-act="studio-room-exit">${icon('ArrowLeft',18)} Ra khỏi phòng</button><div class="room-visit-water"><span id="visit-tank"></span><button class="room-lamp" data-act="studio-weather" aria-label="Thời tiết và mùa" title="Thời tiết và mùa">${icon('Clock',19)}</button><button class="room-lamp" data-act="studio-water-add" aria-label="Châm nước" title="Châm nước" ${state.hasTank?'':'hidden'}>${icon('Droplet',19)}</button></div></div>
        <div class="room-picked" role="group" aria-label="Vật đang chọn" hidden><strong></strong><button data-act="studio-move">${icon('MousePointer2',16)} Dời</button><button data-act="inspect" aria-label="Xem vật phẩm" title="Xem vật phẩm">${icon('Search',17)}</button><button data-act="studio-clear-item" aria-label="Bỏ chọn" title="Bỏ chọn">${icon('X',16)}</button></div>
        <div class="room-visit-tools"><button class="room-lamp" data-act="studio-light-now" hidden aria-label="Bật đèn hồ" title="Bật đèn hồ">${icon('Sun',20)}</button><button class="room-lamp room-film" data-act="studio-tank-film" aria-label="Đề-can đen" title="Đề-can đen" ${state.hasTank?'':'hidden'}>${icon('Layers',19)}</button>${zoomControl()}<button class="room-recenter" data-act="reset" aria-label="Trở về cửa phòng" title="Trở về cửa phòng">${icon('RotateCcw',18)}</button><button class="visit-inventory" data-act="studio-room-stock">${icon('PackageOpen',21)} Kho đồ</button></div>
      </div>
      <div class="studio-scene-foot"><button class="room-build" data-act="studio-room-stock" aria-label="Mở kho để bố trí đồ">${icon('PackageOpen',18)} Kho đồ</button><div id="tank-feed">${roomAction(state,feedButton)}</div></div></section>
    <div id="studio-below"></div>`;
}

export function studioOverview(state,img){
  if(!state.hasTank){
    const ids=furnitureInStock(state);
    return ids.length?`<section class="studio-stock"><div class="studio-section-head"><h2>Trong kho</h2><a class="studio-link" href="#bo-tri">Mở kho ${icon('ChevronRight',16)}</a></div><div class="studio-stock-list">${ids.map(id=>`<button class="studio-species" data-act="studio-setup" data-id="${id}"><img src="${img(id)}" alt=""><span><b>${(itemsById[id]||studioStandsById[id]).name}</b><small>Đặt vào phòng</small></span>${icon('ChevronRight',16)}</button>`).join('')}</div></section>`:
    `<section class="studio-stock"><div class="studio-section-head"><h2>Kệ và hồ</h2></div>
    <div class="studio-furniture-picks"><button data-act="studio-stand-shop"><img src="${img('stand_cube')}" alt=""><b>Chọn kệ</b>${icon('ChevronRight',16)}</button><button data-act="studio-tank-shop"><img src="${img('tank')}" alt=""><b>Chọn hồ</b>${icon('ChevronRight',16)}</button></div></section>`;
  }
  const e=state.ecology,w=e.water,u=e.upkeep;
  const entries=[['Nhiệt độ',u.temperature+' °C','water','Droplet','temperature'],['Ánh sáng',e.husbandry.lightOn?'Đang sáng':'Đang tắt','light','Sun',e.husbandry.lightOn?'light-on':'light-off'],['Dòng lọc',w.flowPercent+'%','water','Waves','flow']];
  const counts=new Map();
  for(const id of state.fish)counts.set(id,(counts.get(id)||0)+1);
  return `<section class="studio-readings" aria-label="Thông số hồ">${entries.map(([name,value,to,symbol,kind])=>`<button class="reading-${kind}" data-act="studio-jump" data-value="${to}">${icon(symbol,20)}<span>${name}</span><strong>${value}</strong></button>`).join('')}</section>
    <section class="studio-stock"><div class="studio-section-head"><h2>Đàn cá</h2><button class="studio-link" data-act="studio-fish-shop">Thêm cá ${icon('Plus',15)}</button></div>
    <div class="studio-stock-list">${counts.size?[...counts].map(([id,total])=>`<button class="studio-species" data-id="${id}" data-act="inspect"><img src="${img(id)}" alt=""><span><b>${itemsById[id].name}</b><small>${total} cá thể</small></span>${icon('ChevronRight',16)}</button>`).join(''):'<p>Hồ đang chờ đàn cá đầu tiên.</p>'}</div></section>`;
}

export const careGroups={daily:['Hằng ngày','Utensils'],water:['Nước & lọc','Droplet'],advanced:['Chuyên sâu','Sprout'],workshop:['Thiết lập hồ','SlidersHorizontal']};
export function studioCareShell(picker,group,content){
  return `<div class="studio-title"><h1>Chăm sóc</h1>${picker}</div>
    <div class="studio-segments" role="group" aria-label="Nhóm chăm sóc">${Object.entries(careGroups).map(([id,[name,symbol]])=>`<button data-act="studio-group" data-id="${id}" aria-pressed="${id===group}">${icon(symbol,16)} ${name}</button>`).join('')}</div>
    <section id="ecology-panel" class="studio-care-body ${group==='advanced'?'studio-deep':''}">${content}</section>`;
}
