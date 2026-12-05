import {
  Box, Boxes, Check, ChevronLeft, ChevronRight, CircleHelp, Crosshair, Focus, Hand, Layers3,
  Minus, Move, Plus, ShoppingBag, Wallet, X, createIcons
} from 'lucide';
import {asset,spaceScene} from './scene.js';
import {catalog,money,origin,placementIssue,point,purchase,restore,storageKey,stock} from './state.js';
import './style.css';

const $=id=>document.getElementById(id);
const iconSet={Box,Boxes,Check,ChevronLeft,ChevronRight,CircleHelp,Crosshair,Focus,Hand,Layers3,Minus,Move,Plus,ShoppingBag,Wallet,X};
const icons=()=>createIcons({icons:iconSet,nameAttr:'data-icon'});
const icon=name=>'<i data-icon="'+name+'" aria-hidden="true"></i>';
const formatter=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3,useGrouping:false});
const axes=['x','y','z','w'];
const positionLabel=(p,includeW=true)=>axes.slice(0,includeW?4:3)
  .map(axis=>axis.toUpperCase()+' '+formatter.format(p[axis])).join(' · ');
const formPoint=form=>point(Object.fromEntries(axes.map(axis=>[axis,form.elements.namedItem(axis).valueAsNumber])));
const dialog=$('dialog'),placeForm=$('place-form');
let raw=null;
try{raw=localStorage.getItem(storageKey);}catch{}
const state=restore(raw);
let focus={...state.focus},selected=null,draft=null,space=null,toastTimer=0,saveTimer=0;

$('brand-logo').src=asset('logo.jpg');
document.querySelector('link[rel=icon]').href=asset('logo.jpg');
placeForm.querySelector('.axis-fields').append($('fields').content.cloneNode(true));
icons();

function announce(message){
  const toast=$('toast');
  toast.textContent=message;toast.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},2800);
}

function save(){
  clearTimeout(saveTimer);
  state.focus=focus;
  try{localStorage.setItem(storageKey,JSON.stringify(state));return true;}
  catch{announce('Thiết bị chưa cho lưu Fishash. Tiến trình chỉ có trong phiên này.');return false;}
}

function writeFields(form,location){
  for(const axis of axes)form.elements.namedItem(axis).value=location[axis];
}
function currentTank(){return state.tanks.find(tank=>tank.id===selected);}
function redraw(){
  $('layer').textContent=formatter.format(focus.w);
  $('jump').setAttribute('aria-label','Tới tọa độ. W hiện tại '+formatter.format(focus.w));
  $('coords').lastElementChild.textContent=positionLabel(focus,false);
  $('credit').textContent=money(state.credit);
  const available=state.tanks.filter(tank=>!tank.location).length;
  $('count').textContent=available;$('count').hidden=available===0;
  const tank=currentTank();
  const inSlice=state.tanks.some(t=>t.location?.w===focus.w&&Math.hypot(t.location.x-focus.x,t.location.y-focus.y,t.location.z-focus.z)<37);
  $('empty').hidden=Boolean(draft)||inSlice||!space;
  $('empty-shop').lastChild.textContent=state.tanks.length?' Mở cửa hàng':' Mua hồ đầu tiên';
  $('selection').hidden=Boolean(draft)||!tank?.location||tank.location.w!==focus.w;
  if(tank?.location){
    $('selected-name').textContent=stock[tank.kind].name;
    $('selected-coords').textContent=positionLabel(tank.location);
  }
  $('placing').hidden=!draft;
  if(draft){
    $('placing-title').textContent=stock[draft.kind].name;
    $('place-error').textContent=placementIssue(state,draft,draft.location);
  }
  space?.focus(focus);
  space?.refresh(state.tanks,selected,draft);
}

function changeFocus(location){
  focus=location;
  if(currentTank()?.location?.w!==focus.w)selected=null;
  redraw();
  clearTimeout(saveTimer);saveTimer=setTimeout(save,300);
}

function shiftSlice(step){
  const target=point({...focus,w:focus.w+step});
  if(!target)return;
  if(draft){
    draft.location={...draft.location,w:target.w};
    writeFields(placeForm,draft.location);
  }
  changeFocus(target);
}

function closeSheet(){if(dialog.open)dialog.close();}
function sheet(title,subtitle,content,description=''){
  dialog.innerHTML='<div class="panel-head"><div><p>'+subtitle+'</p><h2 id="dialog-title">'+title+'</h2></div>'+
    '<button class="icon" data-close type="button" aria-label="Đóng">'+icon('x')+'</button></div>'+
    (description?'<p class="sheet-copy">'+description+'</p>':'')+content;
  dialog.querySelector('[data-close]').onclick=closeSheet;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  icons();
}
dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const rect=dialog.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeSheet();
});

function shop(){
  const cards=catalog.map(type=>'<article class="card"><div class="picture"><img src="'+asset('fresh/thumbs/'+type.model+'.webp')+
    '" alt=""></div><h3>'+type.name+'</h3><p>'+type.detail+'<br>'+type.width+' × '+type.depth+' × '+type.height+
    ' cm</p><button class="primary" type="button" data-buy="'+type.id+'" aria-label="Mua '+type.name+'"'+
    (state.credit<type.price?' disabled':'')+'>'+icon('shopping-bag')+' '+money(type.price)+'</button></article>').join('');
  sheet('Chọn hồ cá','Cửa hàng','<div class="cards">'+cards+'</div>','Số dư '+money(state.credit)+' trong game. Hồ mua xong sẽ vào kho.');
  for(const button of dialog.querySelectorAll('[data-buy]'))button.onclick=()=>{
    const tank=purchase(state,button.dataset.buy);
    if(!tank)return;
    const stored=save();
    redraw();inventory();
    if(stored)announce('Đã đưa '+stock[tank.kind].name+' vào kho hồ.');
  };
}

function inventory(){
  const rows=state.tanks.map(tank=>{
    const item=stock[tank.kind],label=tank.location?positionLabel(tank.location):'Đang trong kho';
    return '<article><div><h3>'+item.name+' <small>#'+tank.id+'</small></h3><p>'+label+'</p></div><button class="primary" type="button" data-tank="'+
      tank.id+'">'+(tank.location?'Tới hồ':'Đặt hồ')+'</button></article>';
  }).join('');
  sheet('Kho hồ','Hồ đã mua',rows?'<div class="inventory">'+rows+'</div>':'<button class="primary wide" type="button" data-shop>'+icon('shopping-bag')+' Mở cửa hàng</button>',
    rows?'Chọn một hồ trong kho để đặt, hoặc tới tọa độ của hồ đã bố trí.':'Kho đang trống.');
  const go=dialog.querySelector('[data-shop]');
  if(go)go.onclick=shop;
  for(const button of dialog.querySelectorAll('[data-tank]'))button.onclick=()=>{
    const tank=state.tanks.find(item=>item.id===Number(button.dataset.tank));
    if(!tank)return;
    tank.location?viewTank(tank):beginPlacement(tank);
  };
}

function viewTank(tank){
  closeSheet();
  selected=tank.id;
  changeFocus({...tank.location});
  space?.frameTank(tank.kind);
}
function startPreview(){
  if(!space){announce('Thiết bị chưa mở được cảnh 3D.');return false;}
  return true;
}
function beginPlacement(tank){
  if(!startPreview())return;
  closeSheet();
  const location=tank.location?{...tank.location}:{...focus};
  selected=null;draft={id:tank.id,kind:tank.kind,location};
  changeFocus({...location});
  space.frameTank(tank.kind);
  writeFields(placeForm,location);
}
function cancelPlacement(){
  draft=null;redraw();
}
placeForm.addEventListener('input',()=>{
  const location=formPoint(placeForm);
  if(!location||!draft){
    $('place-error').textContent='Nhập đủ bốn tọa độ hợp lệ.';
    return;
  }
  draft.location=location;
  if(location.w!==focus.w||Math.hypot(location.x-focus.x,location.y-focus.y,location.z-focus.z)>3)changeFocus({...location});
  else redraw();
});
placeForm.addEventListener('submit',event=>{
  event.preventDefault();
  if(!draft)return;
  const location=formPoint(placeForm);
  const tank=state.tanks.find(t=>t.id===draft.id);
  if(!tank)return;
  const issue=placementIssue(state,tank,location);
  if(issue){$('place-error').textContent=issue;return;}
  tank.location=location;draft=null;
  viewTank(tank);
  if(save())announce('Đã đặt '+stock[tank.kind].name+' tại W '+formatter.format(location.w)+'.');
});

function jump(){
  sheet('Tới tọa độ','Bản đồ 4D','<form id="jump-form"><div class="axis-fields"></div><p class="error" role="status"></p>'+
    '<button class="primary wide" type="submit">'+icon('crosshair')+' Đi tới điểm này</button></form>',
    'X, Y, Z tính bằng mét. W chuyển sang một lát không gian khác.');
  const form=$('jump-form');
  form.querySelector('.axis-fields').append($('fields').content.cloneNode(true));writeFields(form,focus);
  form.onsubmit=event=>{
    event.preventDefault();
    const location=formPoint(form);
    if(!location){form.querySelector('.error').textContent='Tọa độ vượt giới hạn số của thiết bị.';return;}
    closeSheet();
    if(draft){draft.location=location;writeFields(placeForm,location);}
    changeFocus(location);
  };
}

function help(){
  sheet('Cách chơi','Fishash','<ul class="help-list"><li>Mua hồ bằng số dư ảo. Mở <b>Kho hồ</b> và chọn <b>Đặt hồ</b> khi bạn muốn bố trí.</li>'+
    '<li>Dùng <b>X, Y, Z</b> để đặt vị trí 3D. <b>W</b> chọn lát không gian ở chiều thứ tư. Viền mờ là hồ ở lát W gần đó.</li>'+
    '<li>Kéo một ngón để xoay quanh hồ, chụm hoặc tách hai ngón để đổi mức zoom, kéo hai ngón để dịch góc nhìn.</li>'+
    '<li>Trên máy tính, dùng con lăn để zoom và kéo chuột phải hoặc giữ Shift để dịch góc nhìn.</li>'+
    '<li>Chạm một hồ trong lát hiện tại để lấy hồ đó làm tâm xoay. Tọa độ cho phép nhảy xa theo cả bốn trục.</li></ul>');
}

function onTap(x,y){
  if(draft){
    const hit=space.pointOnGrid(x,y);
    if(!hit)return;
    const location=point({...draft.location,...hit});
    if(!location)return;
    draft.location=location;writeFields(placeForm,location);redraw();
    return;
  }
  const id=space.pick(x,y);
  const tank=state.tanks.find(item=>item.id===id);
  if(tank)viewTank(tank);
  else{selected=null;redraw();}
}

try{space=spaceScene($('stage'),{onPan:changeFocus,onTap,onError:announce});}
catch{
  const unavailable=document.createElement('p');unavailable.className='empty';
  unavailable.textContent='Cần WebGL 2 để mở không gian 3D.';$('stage').append(unavailable);
}
for(const id of ['shop','empty-shop'])$(id).onclick=shop;
$('inventory').onclick=inventory;$('help').onclick=help;$('jump').onclick=jump;$('coords').onclick=jump;
$('wallet').onclick=()=>sheet('Số dư trong game','Ví Fishash','<p class="sheet-copy">'+money(state.credit)+' dùng để mua hồ trong Fishash.</p>');
$('previous').onclick=()=>shiftSlice(-1);$('next').onclick=()=>shiftSlice(1);
$('zoom-in').onclick=()=>space?.zoomBy(.76);$('zoom-out').onclick=()=>space?.zoomBy(1.32);
$('reset').onclick=()=>{
  space?.reset();
  if(draft)return changeFocus({...draft.location});
  const tank=currentTank();
  if(tank)return viewTank(tank);
  changeFocus({...origin,w:focus.w});
};
$('move').onclick=()=>{const tank=currentTank();if(tank)beginPlacement(tank);};
$('abort-place').onclick=cancelPlacement;
window.fishashBack=()=>{
  if(dialog.open){closeSheet();return true;}
  if(draft){cancelPlacement();return true;}
  return false;
};
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!dialog.open&&draft)cancelPlacement();
});
window.addEventListener('pagehide',save);
if(document.querySelector('meta[name="fishash-installable"]')&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
redraw();
