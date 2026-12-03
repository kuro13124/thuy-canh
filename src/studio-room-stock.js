import './studio-room-stock.css';
import {icon} from './icons.js';
import {installedItems,itemType} from './studio-setup.js';
import {studioItem} from './studio-inventory.js';
import {isRoomFurniture,roomRecoveryIssue} from './studio-room-layout.js';

const fmt=new Intl.NumberFormat('vi-VN');
const categories={all:'Tất cả',furniture:'Kệ & hồ',decor:'Cây & nền',gear:'Thiết bị',fish:'Cá',food:'Thức ăn'};

function category(item){
  if(isRoomFurniture(item.id))return 'furniture';
  if(['plant','rock','substrate'].includes(item.kind))return 'decor';
  if(item.kind==='fish')return 'fish';
  if(item.action==='buyFood')return 'food';
  return 'gear';
}
function thumbnail(item,img){
  if(item.kind==='supply'&&(item.action!=='buyFood'||item.diet))return '<span class="room-stock-glyph">'+icon(item.icon,24)+'</span>';
  return '<img src="'+img(item.id)+'" alt="" decoding="async">';
}
function heldRow({item,quantity},img,state){
  return '<button type="button" class="room-stock-row held" data-act="studio-setup" data-id="'+item.id+'">'+
    '<i class="setup-thumb">'+thumbnail(item,img)+'</i><span class="stock-item-text"><b>'+item.name+'</b><small>'+itemType(item,state)+'</small></span><span class="stock-quantity" aria-label="Số lượng '+quantity+'">×'+fmt.format(quantity)+'</span>'+icon('ChevronRight',15)+'</button>';
}
function placedRow(row,state,img){
  const {item,move,recover,info,key}=row;
  const attrs=' data-id="'+item.id+'" data-key="'+key+'"';
  const issue=recover&&isRoomFurniture(item.id)?roomRecoveryIssue(state,item.id):'';
  const details='<i class="setup-thumb">'+thumbnail(item,img)+'</i><span class="stock-item-text"><b>'+item.name+'</b><small>'+info+'</small></span>';
  const first=move?'<button type="button" data-act="studio-move"'+attrs+' class="room-stock-move" aria-label="Dời '+item.name+'">'+details+'<span class="replace-caption">Dời</span></button>':
    '<div class="room-stock-static">'+details+'</div>';
  return '<article class="room-stock-row placed">'+first+
    (recover?'<button type="button" class="stock-recover" data-act="studio-recover"'+attrs+' aria-label="Thu '+item.name+' về kho" title="'+(issue||'Thu về kho')+'" '+(issue?'disabled':'')+'>'+icon('ShoppingBag',17)+'</button>':'')+'</article>';
}

export function roomStockSheet(state,img,{section='stored',filter='all'}={}){
  const held=section!=='placed',room=state.tanks[state.activeTankId],heldRows=[];
  for(const [id,quantity] of Object.entries(state.inventory||{})){
    const item=studioItem(id);if(quantity>0&&item)heldRows.push({item,quantity});
  }
  const rows=held?heldRows:installedItems(state,room);
  const present=new Set(rows.map(row=>category(row.item)));
  const selected=present.has(filter)?filter:'all';
  // Small inventories fit in a few taps. Show categories when a list needs narrowing.
  const filterBar=rows.length>6&&present.size>1;
  const shown=filterBar&&selected!=='all'?rows.filter(row=>category(row.item)===selected):rows;
  const filters=filterBar?'<div class="room-stock-filters" aria-label="Nhóm vật phẩm">'+
    Object.entries(categories).filter(([k])=>k==='all'||present.has(k)).map(([k,label])=>'<button type="button" data-act="studio-room-stock-filter" data-id="'+k+'" aria-pressed="'+(k===selected)+'">'+label+'</button>').join('')+'</div>':'';
  const tabs=[['stored','Trong kho'],['placed','Đã đặt']].map(([key,label])=>'<button type="button" data-act="studio-room-stock-tab" data-id="'+key+'" aria-pressed="'+(held===(key==='stored'))+'">'+label+'</button>').join('');
  const targets=Object.keys(state.tanks);
  const roomChoice=targets.length>1?'<label class="room-stock-target">Hồ đang chọn <select id="room-stock-target">'+targets.map(id=>'<option value="'+id+'" '+(id===state.activeTankId?'selected':'')+'>'+studioItem(id).name+'</option>').join('')+'</select></label>':'';
  const list=shown.length?'<div class="room-stock-items" aria-label="'+(held?'Vật phẩm trong kho':'Vật phẩm đã đặt')+'">'+shown.map(row=>held?heldRow(row,img,state):placedRow(row,state,img)).join('')+'</div>':
    '<p class="room-stock-empty">'+(held?'Kho đang trống. Mua một chiếc kệ hoặc hồ để bắt đầu.':'Chưa có vật phẩm nào được đặt.')+'</p>';
  return '<section class="room-stock-content"><header class="room-stock-head"><h2 id="dialog-title">Kho vật phẩm</h2><button type="button" class="room-stock-shop" data-act="studio-room-shop" aria-label="Cửa hàng" title="Cửa hàng">'+icon('ShoppingBag',17)+'<span>Cửa hàng</span></button></header>'+
    '<div class="room-stock-tabs" aria-label="Vị trí vật phẩm">'+tabs+'</div>'+roomChoice+filters+list+'</section>';
}
