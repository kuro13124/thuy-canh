import '@fontsource-variable/dm-sans';
import './install.js';
import './style.css';
import './studio.css';
import './studio-apartment.css';
import {catalog,createGameStore} from './game.js';
import {icon} from './icons.js';
import {roomZoomPreference,ROOM_ZOOM_MIN,ROOM_ZOOM_MAX} from './room-zoom.js';
import {weatherLifetime} from './room-climate.js';
import {studioStands} from './stand-specs.js';
import {isRoomFurniture,ROOM_DEPTH,ROOM_WIDTH,roomFootprints,roomPlacementIssue,roomSuggestedSupport} from './studio-room-layout.js';
import {createRoomWeather} from './studio-weather.js';
import {mountStudioRoom} from './studio-world.js';
import {suppressWorldTapClick} from './studio-world-gestures.js';

const $=selector=>document.querySelector(selector);
const app=$('#app'),gate=$('#location-gate'),permission=$('#required-location'),dialog=$('#dialog');
const native=window.AquaSaveAndroid;
const game=createGameStore({edition:'studio'});
const lens=roomZoomPreference(()=>localStorage);
const now=()=>Number(native?.savingsTimeMillis?.())||Date.now();
const tanks=catalog.filter(item=>item.kind==='tank');
const furniture=Object.fromEntries([...tanks,...studioStands].map(item=>[item.id,item]));
const asset=path=>window.AQUASAVE_ASSETS?.[path]??`./${path}`;
const sizeFormat=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
const placed=id=>state.tanks[id]??state.stands[id];
const glassButton=(name,label,action)=>
  `<button class="apartment-glass apartment-icon" type="button" data-apartment="${action}" title="${label}" aria-label="${label}">${icon(name)}</button>`;
let state=game.getState(),world,loaded=false,draft,group='tank',working=false,preparation,toastTimer,restoreJson;

function toast(message){
  const output=$('#toast');
  output.textContent=message;output.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>output.classList.remove('show'),2600);
}

function mount(){
  native?.setRoomImmersive?.(true);
  app.innerHTML=`<main class="apartment-screen immersive">
    <div id="apartment-stage" class="apartment-stage"></div>
    <header class="apartment-top">
      <div class="apartment-glass apartment-name">
        <span class="apartment-emblem">${icon('Waves',19)}</span>
        <div><h1>Phòng của tôi</h1><p id="apartment-count"></p></div>
      </div>
      <div class="apartment-tools">
        ${glassButton('Focus','Về góc nhìn ban đầu','recenter')}
        ${glassButton('SlidersHorizontal','Tùy chọn phòng','settings')}
      </div>
    </header>
    <p id="apartment-loading" class="apartment-glass apartment-loading" role="status">Đang mở phòng 3D…</p>
    <button type="button" class="apartment-glass apartment-launch" data-apartment="palette" aria-expanded="false" aria-controls="apartment-palette" disabled>${icon('Plus',21)} <span>Bố trí hồ</span></button>
    <aside id="apartment-palette" class="apartment-glass apartment-panel" aria-label="Chọn hồ và kệ" hidden></aside>
    <aside id="apartment-editor" class="apartment-glass apartment-editor" aria-label="Đặt vật phẩm" hidden>
      <div class="apartment-edit-title"><h2 id="apartment-edit-label"></h2>${glassButton('X','Hủy bố trí','cancel')}</div>
      <p id="apartment-edit-hint"></p>
      <div class="apartment-edit-actions">
        ${glassButton('RotateCcw','Xoay trái','left')}
        ${glassButton('RotateCcw','Xoay phải','right')}
        <button type="button" data-apartment="place" class="apartment-primary"></button>
      </div>
      <p id="apartment-placement-status" role="status"></p>
    </aside>
  </main>`;
  updateCount();
  world=mountStudioRoom($('#apartment-stage'),{
    state,zoom:lens.value,isZoomLocked:()=>lens.locked,onZoomChange:value=>lens.set(value),
    onReady(){
      if(!loaded){
        loaded=true;
        $('#apartment-loading').hidden=true;
        $('[data-apartment="palette"]').disabled=false;
      }
      if(draft&&!draft.previewReady){draft.previewReady=true;syncDraft();}
    },
    onError(error){
      console.error(error);
      $('#apartment-loading').hidden=true;
      toast('Không mở được phòng 3D. Hãy tải lại ứng dụng.');
    },
    onPlacePoint(hit){
      if(!draft||!hit||working)return;
      const stand=state.stands[hit.supportId];
      draft.point={x:hit.x,z:hit.z,rotation:stand?.roomRotation??draft.point.rotation,standId:stand?.id??null};
      syncDraft();
    },
    onItemClick(id,key,tankId){beginFromScene(tankId??id);},
    onSelectTank:beginFromScene,
  });
}

function updateCount(){
  $('#apartment-count').textContent=`${Object.keys(state.tanks).length} hồ đã đặt`;
}

function palette(open){
  const panel=$('#apartment-palette');
  panel.hidden=!open;
  $('[data-apartment="palette"]').setAttribute('aria-expanded',String(open));
  if(!open)return;
  const isTank=group==='tank';
  const items=(isTank?tanks:studioStands).map(item=>{
    const {width,depth,height}=roomFootprints[item.id];
    const size=[width,depth,height].map(metres=>sizeFormat.format(metres*100)).join(' × ');
    const inRoom=!!placed(item.id);
    const text=inRoom?'Dời':state.storedTanks[item.id]?'Đặt lại':'Đặt';
    const image=item.modelId??item.id;
    return `<li><button type="button" data-apartment="choose" data-id="${item.id}">
      <img src="${asset(`fresh/thumbs/${image}.webp`)}" alt="" loading="lazy" width="60" height="48">
      <span><strong>${item.name}</strong><small>${size} cm</small></span>
      <span class="apartment-item-action">${text}</span>
    </button></li>`;
  }).join('');
  panel.innerHTML=`<div class="apartment-panel-top"><h2>Bố trí hồ</h2>${glassButton('X','Đóng danh sách','close-palette')}</div>
    <div class="apartment-tabs" role="group" aria-label="Loại vật phẩm">
      <button type="button" data-apartment="tanks" aria-pressed="${isTank}">Hồ cá</button>
      <button type="button" data-apartment="stands" aria-pressed="${!isTank}">Kệ đỡ</button>
    </div>
    <ul class="apartment-items">${items}</ul>`;
}

function placementIssue(id,point){
  return roomPlacementIssue(state,id,point)||(
    !point.standId&&world.touchesDecor(id,point)?'Chỗ này có nội thất. Hãy đưa vật phẩm ra khoảng sàn trống.':'');
}

function startingPoint(id){
  const preferred={x:.31,z:.72,rotation:0,standId:null};
  const support=roomSuggestedSupport(state,id,preferred);
  if(support&&!placementIssue(id,support))return support;
  if(!placementIssue(id,preferred))return preferred;
  // Search the empty floor outwards from the first placement area.
  let point=preferred,distance=Infinity;
  for(let row=1;row<24;row++)for(let col=1;col<32;col++){
    const candidate={...preferred,x:col/32,z:row/24};
    const gap=((candidate.x-preferred.x)*ROOM_WIDTH)**2+((candidate.z-preferred.z)*ROOM_DEPTH)**2;
    if(gap>=distance||placementIssue(id,candidate))continue;
    point=candidate;distance=gap;
  }
  return point;
}

function begin(id){
  if(!loaded||working||draft||!isRoomFurniture(id))return;
  const existing=placed(id);
  const point=existing?{...existing.roomPosition,rotation:existing.roomRotation,standId:existing.standId??null}:startingPoint(id);
  const issue=roomPlacementIssue(state,id,point);
  if(existing&&furniture[id].kind==='stand'&&issue){toast(issue);return;}
  palette(false);
  draft={id,moving:!!existing,point,previewReady:!!existing};
  const label=$('#apartment-edit-label'),hint=$('#apartment-edit-hint');
  label.textContent=furniture[id].name;
  hint.textContent=furniture[id].kind==='tank'
    ?'Chạm sàn hoặc kéo mẫu. Chạm kệ trống để đặt hồ lên kệ.'
    :'Chạm sàn hoặc kéo kệ đến chỗ trống.';
  $('#apartment-editor').hidden=false;
  $('[data-apartment="palette"]').hidden=true;
  syncDraft(true);
  world.focusPreview();
}

function beginFromScene(id){
  if(!loaded||!placed(id))return;
  suppressWorldTapClick();
  begin(id);
}

function syncDraft(start=false){
  const {id,moving,point}=draft;
  const issue=placementIssue(id,point);
  const preview={position:{x:point.x,z:point.z},rotation:point.rotation,supportId:point.standId,valid:!issue};
  if(start)world.editFurniture({itemId:id,tankId:id,moving},preview);
  else world.setPreview(preview);
  const status=$('#apartment-placement-status'),button=$('[data-apartment="place"]');
  const support=point.standId?furniture[point.standId]?.name:null;
  const message=issue||(support?`Trên ${support.toLocaleLowerCase('vi')}.`:'Vị trí hợp lệ trên sàn.');
  if(status.textContent!==message)status.textContent=message;
  status.classList.toggle('invalid',!!issue);
  button.textContent=moving?'Lưu vị trí':furniture[id].kind==='tank'?'Đặt hồ':'Đặt kệ';
  button.disabled=working||!draft.previewReady||!!issue;
  for(const direction of ['left','right'])$('[data-apartment="'+direction+'"]').disabled=working||!!point.standId;
}

function closeEditor(){
  if(!draft)return;
  draft=null;
  world.editFurniture(null,null);
  $('#apartment-editor').hidden=true;
  $('[data-apartment="palette"]').hidden=false;
}

async function place(){
  if(!draft||working||placementIssue(draft.id,draft.point))return;
  const {id,moving,point}=draft;
  working=true;syncDraft();
  try{
    if(moving)await game.repositionItem(id,id,point);
    else await game.furnishRoom(id,point);
    closeEditor();
    toast(moving?'Đã lưu vị trí.':`Đã đặt ${furniture[id].name.toLocaleLowerCase('vi')}.`);
  }catch(error){toast(error.message);}
  finally{working=false;if(draft)syncDraft();}
}

function openSettings(){
  const legacy=game.exportLegacySave();
  dialog.innerHTML=`<div class="apartment-panel-top"><h2 id="dialog-title">Tùy chọn phòng</h2>${glassButton('X','Đóng tùy chọn','close-settings')}</div>
    <div class="apartment-zoom"><label for="apartment-zoom">Thu phóng</label><output id="apartment-ratio" for="apartment-zoom"></output>
      <input id="apartment-zoom" type="range" min="${ROOM_ZOOM_MIN}" max="${ROOM_ZOOM_MAX}" step=".05">
    </div>
    <button data-apartment="lock" class="small-button" type="button"></button>
    <div class="apartment-backup">
      <button data-apartment="export" class="small-button" type="button">${icon('Download',17)} Tải bản lưu</button>
      <button data-apartment="import" class="small-button" type="button">${icon('Upload',17)} Nhập bản lưu</button>
      ${legacy?'<button data-apartment="legacy" class="small-button" type="button">Bản cũ trên máy</button>':''}
      <input id="backup-input" type="file" accept=".json,application/json" hidden>
    </div>`;
  dialog.classList.add('apartment-settings');
  updateLens();
  if(!dialog.open)dialog.showModal();
}

function updateLens(){
  const slider=$('#apartment-zoom');
  slider.value=lens.value;slider.disabled=lens.locked;
  $('#apartment-ratio').textContent=`${Number(lens.value.toFixed(2))}×`;
  const lock=$('[data-apartment="lock"]');
  lock.textContent=lens.locked?'Mở khóa thu phóng':'Khóa mức thu phóng';
  lock.setAttribute('aria-pressed',String(lens.locked));
}

function exportSave(){
  const json=game.exportSave();
  if(native?.exportBackup){native.exportBackup(json);return;}
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download=`ThuyCanh-${new Date().toISOString().slice(0,10)}.json`;
  link.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
}

function confirmRestore(json){
  const info=JSON.parse(json);
  if(info?.format!=='thuy-canh'||![9,10].includes(info.version))throw new Error('Tệp cần là bản lưu của Thủy Cảnh.');
  restoreJson=json;
  dialog.innerHTML=`<div class="apartment-panel-top"><h2 id="dialog-title">Khôi phục phòng?</h2></div>
    <p>Bản lưu vừa chọn sẽ thay thế tiến trình trên thiết bị này.</p>
    <div class="modal-actions"><button class="small-button" type="button" data-apartment="settings">Hủy</button>
      <button class="apartment-primary" type="button" data-apartment="restore">Khôi phục</button></div>`;
}

async function applyWeather(report){
  const until=report.fetched+weatherLifetime;
  preparation??=game.startEcology().catch(error=>{preparation=null;throw error;});
  await preparation;
  const current=game.getState().roomWeather;
  if(current?.target===report.ambient&&current.until===until&&current.humidity===report.humidity)return;
  if(until<=now())throw new Error('Bản tin đã hết hạn.');
  await game.setRoomWeather(report.ambient,undefined,{until,humidity:report.humidity});
}

function weatherChanged(view){
  gate.hidden=view.ready;app.hidden=!view.ready;
  if(!view.ready){
    world?.setPaused(true);
    if(dialog.open)dialog.close();
    permission.hidden=!view.canLocate;permission.disabled=view.pending;
    permission.textContent=view.pending?'Đang kết nối…':view.canRefresh?'Thử tải thời tiết lại':'Cấp quyền vị trí';
    $('#location-web').hidden=view.canLocate;
    $('#location-status').textContent=view.status||(!view.canLocate?'Mở game trên trang HTTPS để cấp vị trí.':'');
    return;
  }
  if(!world)mount();
  world.setPaused(document.hidden);
  world.setClimate?.(view);
}

const weather=createRoomWeather({apply:applyWeather,changed:weatherChanged,now});
game.subscribe(next=>{
  state=next;
  if(!world)return;
  world.setState(state);
  updateCount();
  if(!$('#apartment-palette').hidden)palette(true);
  if(draft&&!working)syncDraft();
});
permission.addEventListener('click',()=>weather.view().canRefresh?weather.refresh(true):weather.locate());
function updateWeather(force=false){
  weather.checkPermission();
  weatherChanged(weather.view());
  weather.refresh(force);
}
document.addEventListener('visibilitychange',()=>{
  world?.setPaused(document.hidden||!weather.view().ready);
  if(!document.hidden)updateWeather();
});
window.addEventListener('online',()=>updateWeather(true));
setInterval(updateWeather,30_000);

document.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-apartment]');
  if(!button||button.disabled)return;
  const action=button.dataset.apartment;
  if(action==='palette')palette($('#apartment-palette').hidden);
  if(action==='close-palette')palette(false);
  if(action==='recenter')world.resetView();
  if(action==='choose')begin(button.dataset.id);
  if(action==='tanks'||action==='stands'){group=action==='tanks'?'tank':'stand';palette(true);}
  if(action==='cancel'&&!working)closeEditor();
  if((action==='left'||action==='right')&&draft&&!working){
    let angle=draft.point.rotation+(action==='left'?-1:1)*Math.PI/12;
    if(angle>Math.PI)angle-=2*Math.PI;
    if(angle< -Math.PI)angle+=2*Math.PI;
    draft.point={...draft.point,rotation:angle};
    syncDraft();
  }
  if(action==='place')await place();
  if(action==='settings'){world.stopMovement?.();openSettings();}
  if(action==='close-settings')dialog.close();
  if(action==='lock'){lens.toggleLock();updateLens();}
  if(action==='export')exportSave();
  if(action==='import')$('#backup-input').click();
  if(action==='legacy')confirmRestore(game.exportLegacySave());
  if(action==='restore'&&restoreJson){
    button.disabled=true;
    try{
      closeEditor();
      await game.importSave(restoreJson);
      const {report}=weather.view();
      if(report)await applyWeather(report);
      restoreJson=null;dialog.close();toast('Đã nhập bản lưu.');
    }catch(error){button.disabled=false;toast(error.message);}
  }
});
document.addEventListener('input',event=>{
  if(event.target.id!=='apartment-zoom')return;
  lens.set(event.target.valueAsNumber);world.setZoom(lens.value);updateLens();
});
document.addEventListener('change',async event=>{
  if(event.target.id!=='backup-input'||!event.target.files?.length)return;
  try{confirmRestore(await event.target.files[0].text());}
  catch(error){event.target.value='';toast(error instanceof SyntaxError?'Tệp bản lưu không đọc được.':error.message);}
});
window.thuyCanhBack=()=>{
  if(dialog.open){dialog.close();return true;}
  if(working)return true;
  if(draft){closeEditor();return true;}
  if(world&&!$('#apartment-palette').hidden){palette(false);return true;}
  return false;
};
weather.start();
weatherChanged(weather.view());
