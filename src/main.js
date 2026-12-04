import '@fontsource-variable/dm-sans';
import './install.js';
import './style.css';
import './studio.css';
import './studio-pages.css';
import {studioControls,showRoomZoom} from './studio-controls.js';
import {roomZoomPreference} from './room-zoom.js';
import {roomPresentation} from './room-presentation.js';
import {game as savingsGame,createGameStore,catalog,limits} from './game.js';
import {studioFrame,studioOverview,studioScene,studioRoutes,studioCareShell,roomStatus,roomAction} from './studio-interface.js';
import {roomStockSheet} from './studio-room-stock.js';
import {standsByTank,tankSetImage,studioStands,studioStandsById,standDeck,tankBase,standSupportsTank} from './stand-specs.js';
import {createSetupController,setupPage,installedItems} from './studio-setup.js';
import {schoolTarget,socialProfile} from './fish-care.js';
import {communityPlan,communityAdvice} from './community-plan.js';
import {quarantineDestinationIssue} from './fish-welfare.js';
import {habitatPanel,shopFishInfo} from './habitat-panel.js';
import {scenarioTank,habitatDemos,studioHabitatDemos} from './habitat-demo.js';
import {applyAdvancedCare,feedTankPortion,recruitLivebearers} from './advanced-care.js';
import {addLifeFish} from './fish-life.js';
import {lifePanel} from './care-controls.js';
import {buyLamp,equipLamp,setLampLevel,setLampMode} from './lighting.js';
import {isLivebearer,pairLivebearers,setNursery,releaseYoung} from './breeding.js';
import {servePortion,setLightHours,skimLeftovers} from './husbandry.js';
import {groupNames as baseGroups,itemsById as baseItems} from './catalog.js';
import {hardscapeItems,hardscapeById,sandItems} from './studio-hardscape.js';
import {studioSupplies,studioSuppliesById,supplyForCare,siphonItem} from './studio-supplies.js';
import {filterSettings,workshopPanel} from './aquarium-workshop-panel.js';
import {diets,filterChambers,mediaTypes} from './aquarium-workshop.js';
import {siphonLitres} from './water-upkeep.js';
import {createRoomWeather,weatherPanel} from './studio-weather.js';
import {weatherLifetime} from './room-climate.js';
import {tankFilmFaces,tankFilmBit} from './tank-film.js';
import {setTankPump,rinseTankFilter,changeTankWater,primeTankCycle} from './water.js';
import {startTankEcology,advanceTankEcology,armTankHunt,cleanTankEcology,ecologyView} from './ecology.js';
import {mountStudioRoom} from './studio-world.js';
import {mountAquarium,mountItemViewer} from './aquarium.js';
import {icon,brand} from './icons.js';
import {setAmbient,setAmbientVolume,setWaterSound,playBubbles} from './sound.js';
import {displayModelId} from './nachat-fish.js';
import {studioSells} from './studio-inventory.js';
const $ = (q, el=document)=>el.querySelector(q);
const num = n => new Intl.NumberFormat('vi-VN').format(n);
const money = n => `${num(n)} ₫`;
const currentGoalName = () => state.hasTank && state.goal.name==='Hồ cá đầu tiên'?'Quỹ chăm hồ':state.goal.name;
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asset = name => window.AQUASAVE_ASSETS?.[name] || `./${name}`;
const img = id => asset(!studio&&Object.hasOwn(standsByTank,id)?tankSetImage(id):`fresh/thumbs/${displayModelId(baseItems[id]??{id},studio)}.webp`);
const studio=document.documentElement.dataset.edition==='studio';
const game=studio?createGameStore({edition:'studio'}):savingsGame;
const roomWeatherNow=()=>Number(window.AquaSaveAndroid?.savingsTimeMillis?.())||Date.now();
const localWeather=studio?createRoomWeather({apply:applyRoomWeather,changed:refreshRoomWeather,now:roomWeatherNow}):null;
let weatherLocked=studio,gameOpened=false,gamePreparation;
const roomLens=studio?roomZoomPreference(()=>window.localStorage):null;
function roomZoomOptions(){
  return {zoom:roomLens.value,isZoomLocked:()=>roomLens.locked,onZoomChange(value){
    roomLens.set(value);showRoomZoom(roomLens);
  }};
}
function chooseRoomZoom(value){
  if(roomLens.locked)return;
  roomLens.set(value);
  if(!setup.setZoom(roomLens.value))aquarium?.setZoom?.(roomLens.value);
  showRoomZoom(roomLens);
}
let studioGroup='daily', lastRoomPose=null,homeDetailsPending=false,studioRoomMount=null;
let worldZone='yard';
let atCheckout=false,neighborhoodSale='',counterKind='',neighborhoodItem='';
const shopCart=new Map();
let inventoryTab='stored',roomStockFilter='all',roomShopFilter='furniture',shoppingInRoom=false,roomShopReturn='stock';
let tankToolSource='',toolBuyReturn=null;
let standFitTank='',roomStandFitTank='';
const items=studio?{...baseItems,...studioStandsById,...hardscapeById,...studioSuppliesById}:baseItems;
const merchandise=studio?[...catalog,...studioStands,...hardscapeItems,...studioSupplies].filter(studioSells):catalog.filter(item=>!item.studioOnly);
const catalogTanks=merchandise.filter(item=>item.kind==='tank');
const catalogFishCount=merchandise.filter(item=>item.kind==='fish').length;
const groupNames={...baseGroups,stand:'Kệ đỡ',substrate:'Nền cát',rock:'Đá trang trí',supply:'Vật tư'};
const socialNote=id=>{
  const p=socialProfile(id);
  return p?`<p class="care-hint"><b>${p.label}</b> · ${p.advice}${p.target?' Nhóm gợi ý trong game: '+p.target+' con cùng loài.':''}</p>`:'';
};
const species = Object.fromEntries(catalog.filter(i=>i.kind==='fish').map(i=>[i.id,i]));
const routes = studio?studioRoutes:{'ho-ca':['Hồ cá','Fish'], 'cua-hang':['Cửa hàng','ShoppingBag'], 'nhat-ky':['Nhật ký','BookOpen']};
const currentRoute = ()=>Object.hasOwn(routes,location.hash.slice(1)) ? location.hash.slice(1) : 'ho-ca';
let state, route, aquarium, viewer, tankSignature, soundOn=false, immersive=false;
let volume=80;
if(studio){
  try {
    const saved=localStorage.getItem('thuy-canh.volume');
    if(saved!==null&&/^(100|[1-9]?\d)$/.test(saved))volume=Number(saved);
  } catch {}
  setAmbientVolume(volume);
}
let previewSound=null;
let shopQuery='', storeFilter='all', historyFilter='all', toastTimer, modalKind='', lastFocus, actionBusy=false, recoveryJson=null;
const dialog = $('#dialog');
const fishTotal = id => state.fish.filter(f=>f===id).length;
const fishKinds = ()=>Object.keys(species).filter(id=>fishTotal(id));
const tankPrice = () => items.tank.price;
const progressPercent = (current, target) => Math.min(100, Math.floor(current / target * 100));
const btn = (act,ico,title,classes='icon-button')=>`<button type="button" class="${classes}" data-act="${act}" aria-label="${title}" title="${title}">${icon(ico,17)}</button>`;
const nav = ()=>Object.entries(routes).map(([id,[name,ico]])=>`<a href="#${id}" ${id===route?'aria-current="page"':''} class="nav-link ${id===route?'active':''}">${icon(ico,18)}<span>${name}</span></a>`).join('');
const pills = (values,selected,act)=>`<div class="tabs" role="group" aria-label="Bộ lọc">${values.map(([id,title])=>`<button type="button" data-act="${act}" data-id="${id}" aria-pressed="${selected===id}" class="${selected===id?'selected':''}">${title}</button>`).join('')}</div>`;
function showToast(message, error=false) {
  const el=$('#toast');
  el.innerHTML=`${icon(error?'Info':'CircleCheck',18)}<span>${esc(message)}</span>`;
  el.className=error?'show error':'show';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.className='',3400);
}
function heading(title,desc,actions='') {
  return `<div class="page-head"><div><h1>${title}</h1><p>${desc}</p></div><div class="page-actions">${actions}</div></div>`;
}
const depositButton = ()=>`<button class="primary" data-act="deposit">${icon('Plus',18)}Ghi tiết kiệm</button>`;
function renderFrame() {
  if(studio){$('#app').innerHTML=studioFrame(route);return;}
  $('#app').innerHTML=`<header class="header"><div class="header-inner">
    <a class="brand" href="#ho-ca" aria-label="AquaSave, về hồ cá">${brand}</a>
    <nav aria-label="Điều hướng chính">${nav()}</nav>
    <div class="header-tools"><a class="credit-pill" href="#nhat-ky" aria-label="Số tiền còn trong quỹ"><span class="coin-symbol">${icon('Wallet',15)}</span><strong id="fund-balance">${money(state.balance)}</strong></a><i class="header-divider"></i><span id="sound-control"></span></div>
    </div></header><main id="main"></main><footer><span>${icon('Waves',16)} AquaSave</span><button class="inline-action" data-act="handbook">${icon('BookOpen',14)} Sổ tay nuôi cá</button><span>${icon('Save',13)} Lưu trên thiết bị này</span></footer>`;
  renderSound();
}
function renderSound() {
  const el=$('#sound-control');
  if(el)el.innerHTML=btn('sound',soundOn?'Volume2':'VolumeX',soundOn?'Tắt âm thanh hồ cá':'Bật âm thanh hồ cá','sound-button');
  const toggle=dialog.querySelector('.studio-menu-grid [role="switch"]');
  if(toggle){
    toggle.setAttribute('aria-checked',String(soundOn));
    toggle.querySelector('.control-disc').innerHTML=icon(soundOn?'Volume2':'VolumeX',20);
    toggle.querySelector('small').textContent=soundOn?'Đang bật':'Đang tắt';
  }
}
function updateVolume(level) {
  volume=level;
  setAmbientVolume(level);
  const range=$('#studio-volume',dialog);
  if(range){
    range.value=String(level);
    range.style.setProperty('--level',level+'%');
    range.labels[0].querySelector('output').textContent=level+'%';
  }
}
function saveVolume(){
  try{localStorage.setItem('thuy-canh.volume',String(volume));}catch{}
}
async function changeSound(on) {
  await setAmbient(on);
  if(on&&studio&&volume===0){updateVolume(80);saveVolume();}
  soundOn=on;
  syncWaterSound();
  renderSound();
}
function syncWaterSound() {
  if(!soundOn)return;
  const owned=route==='ho-ca'&&(!modalKind||(studio&&modalKind==='menu'));
  const id=previewSound?.filterId||(owned?state.filterId:null);
  const flow=previewSound?.flowPercent??(owned?state.ecology?.water?.flowPercent:0);
  const upkeep=previewSound?.upkeep??(owned?state.ecology?.upkeep:null);
  setWaterSound(id,flow,upkeep,document.hidden||weatherLocked);
}
function previewWaterSound(filterId,flowPercent,upkeep=null) {
  previewSound={filterId,flowPercent,upkeep};
  syncWaterSound();
}
function tankMarkup() {
  const firstFish=state.fish[0];
  return `<section class="tank-frame" id="tank-frame" aria-label="Hồ cá tương tác">
    <div id="tank-stage" class="tank-stage">
      <div id="aquarium" class="aquarium-mount"></div><div class="tank-shade"></div>
      <div class="tank-top"><span class="live"><i></i>TRỰC TIẾP</span><span id="stage-pump">${pumpButton(state.activeTankId,state.filterId,state.ecology?.water)}</span><button class="glass-icon" data-act="expand" aria-label="Mở rộng hồ cá" title="Mở rộng hồ cá">${icon('Maximize',16)}</button></div>
      <div class="tank-caption"><div><div class="habitat-label">${icon('Waves',14)} HỒ NƯỚC NGỌT</div><h2>${esc(items[state.activeTankId].name)}</h2></div>${firstFish?`<button class="glass-button" data-act="inspect" data-id="${firstFish}">${icon('Orbit',16)} Xem cá 360°</button>`:'<a class="glass-button tank-shop" href="#cua-hang">Chọn cá đầu tiên</a>'}</div>
    </div>
    <div class="tank-toolbar"><span class="drag-hint">${icon('Hand',16)} <span>Kéo để xoay hồ</span></span><div id="tank-feed">${feedButton()}</div><div class="zoom-buttons">${btn('zoom-out','Minus','Thu nhỏ góc nhìn')}${btn('zoom-in','Plus','Phóng to góc nhìn')}<i></i>${btn('reset','RotateCcw','Đặt lại góc nhìn')}</div></div>
    </section>`;
}
function firstTankCard() {
  const cost=tankPrice(), left=Math.max(0,cost-state.balance);
  const pct=progressPercent(state.balance,cost);
  return `<section class="tank-frame first-tank">
    <div class="tank-product" style="background-image:url('${img('tank')}')">
    <button class="glass-button see-demo" data-act="demo">${icon('Orbit',16)} Ngắm hồ mẫu 3D</button><span class="product-label">${icon('Target',14)} Đang dành tiền mua</span>
    <div class="product-caption"><h2>${esc(items.tank.name)}</h2><span>${money(cost)}</span></div></div>
    <div class="first-tank-foot"><div class="first-progress"><div><strong>${left?'Còn thiếu '+money(left):'Đã đủ tiền mua hồ'}</strong><span>${pct}%</span></div>
    <div class="progress" role="progressbar" aria-label="Tiến độ mua hồ" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><b style="width:${pct}%"></b></div></div>
    <button class="${left?'small-button':'primary'}" data-act="buy" data-id="tank">${left?'Xem hồ':'Mua hồ'} ${icon('ChevronRight',15)}</button></div></section>`;
}
function walletPanel() {
  const goalPct=progressPercent(state.balance,state.goal.amount);
  return `<section class="panel savings">
    <div class="panel-header"><div class="panel-title"><span class="tile mint">${icon('Wallet',18)}</span><h2>Tiền còn trong quỹ</h2></div></div>
    <div class="savings-number">${num(state.balance)} <span>₫</span></div>
    <div class="today">${icon('ArrowUpRight',14)} Đã bỏ ống ${money(state.todaySaved)} hôm nay</div>
    ${state.hasTank?`<div class="goal-meter"><div class="goal-line"><span>${icon('Target',14)} ${esc(currentGoalName())}</span>${btn('goal','Pencil','Chỉnh mục tiêu tiết kiệm','quiet-icon')}</div>
    <div class="progress" role="progressbar" aria-label="Tiến độ mục tiêu" aria-valuenow="${goalPct}" aria-valuemin="0" aria-valuemax="100"><b style="width:${goalPct}%"></b></div><div class="goal-foot">Mục tiêu <b>${money(state.goal.amount)}</b></div></div>`:
    `<div class="goal-meter wallet-math"><span>Đã ghi từ đầu <b>${money(state.saved)}</b></span><span>Đã chi & điều chỉnh <b>${money(state.spent+state.adjusted)}</b></span></div>`}
    </section>`;
}
function dailyPanel() {
  return `<section class="panel daily-panel"><div class="panel-title"><span class="tile blue">${icon('Banknote',18)}</span><h2>Bỏ ống hôm nay</h2></div>
    <p>${state.clockBehind?'Kiểm tra lại ngày giờ trên máy để tiếp tục ghi tiền.':'Tổng bạn đã để riêng hôm nay'}</p>
    <strong>${money(state.todaySaved)}</strong><small>Bạn có thể ghi thêm từng khoản trong ngày.</small>
    <button class="small-button" data-act="reconcile">${icon('Wallet',15)} Đếm lại quỹ</button></section>`;
}
function visibleFry(eco) {
  const brood=eco?.fishLife?.brood;
  return (eco?.breeding?.count||0)+(brood&&brood.stage!=='eggs'?brood.count:0);
}
function foodUnavailable(eco) {
  const food=eco?.garden?.food;
  return food?.spoiled?'Cần thay hũ thức ăn hỏng':food?.remaining===0?'Hũ thức ăn đã hết':'';
}
function feedButton() {
  if(studio)return '<button class="feed" data-act="studio-feed">'+icon('Utensils',16)+' Cho ăn</button>';
  if (!state.fish.length&&!visibleFry(state.ecology)) return '<a class="feed" href="#cua-hang">Đến cửa hàng</a>';
  const issue=foodUnavailable(state.ecology);
  if(issue)return `<button class="feed" disabled>${issue}</button>`;
  const ready=state.canFeed, next=ready?'':new Date(state.feedReadyAt).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
  return `<button class="feed" data-act="feed" ${ready?'':`disabled title="Có thể cho ăn lại lúc ${next}"`}>${icon(ready?'Utensils':'Clock',16)} ${ready?'Cho cá ăn':`Bữa sau · ${next}`}</button>`;
}
function roomContents(s=state) {
  const eco=s.ecology;
  const tank=s.tanks[s.activeTankId];
  return {roomMode:studio,roomPosition:tank?.roomPosition,positions:tank?.positions,tankId:s.activeTankId,fish:s.fish,plants:s.plants,filterId:s.filterId,matrixCount:s.matrixCount,flowPercent:eco?.water?.flowPercent??0,
    ecology:eco||null};
}
function tankPicker() {
  const ids=Object.keys(state.tanks);
  if(ids.length<2)return '';
  return `<label class="room-picker">Hồ đang chọn <select id="room-select">${ids.map(id=>`<option value="${id}" ${state.activeTankId===id?'selected':''}>${items[id].name}</option>`).join('')}</select></label>`;
}
function ownership(item) {
  if(item.kind==='lamp'&&state.ecology?.lighting?.owned.includes(item.id))return state.ecology.lighting.active===item.id?'Đang lắp':'Đã sở hữu';
  if(item.kind==='stand')return state.stands?.[item.id]?'Đã đặt kệ':'';
  if(item.kind==='tank')return state.tanks[item.id]?'Đã có hồ':'';
  if(item.kind==='plant')return state.plants.includes(item.id)?'Đã trồng':'';
  if(item.kind==='filter'&&Object.hasOwn(state.filters,item.id))return state.filterId===item.id?'Đang lắp':'Đã sở hữu';
  return '';
}
function carePanel() {
  const filter=items[state.filterId], filters=Object.keys(state.filters);
  return `<section class="panel care"><div class="panel-header"><div class="panel-title"><span class="tile blue">${icon('HeartPulse',18)}</span><h2>Chăm sóc hồ</h2></div></div>
    <div class="care-rows"><div><span>${icon('Utensils',15)} Độ no</span><b>${state.fish.length||visibleFry(state.ecology)?state.satiety+'%':'Chưa có cá'}</b></div>
    <div><span>${icon('Fish',15)} Đàn cá</span><b>${state.fish.length} / ${state.capacity} cá lớn${visibleFry(state.ecology)?` · ${visibleFry(state.ecology)} cá con`:''}</b></div>
    <div><span>${icon('Sprout',15)} Cây thủy sinh</span><b>${state.plants.length} cụm</b></div>
    <div><span>${icon('SlidersHorizontal',15)} Bộ lọc</span>${filters.length>1?`<select id="filter-select" aria-label="Bộ lọc đang lắp">${filters.map(id=>`<option value="${id}" ${state.filterId===id?'selected':''}>${items[id].name}</option>`).join('')}</select>`:`<b>${filter?.name||'Chưa lắp'}</b>`}</div>
    ${filter?`<div><span>${icon('Layers',15)} Matrix</span><button class="inline-action" data-act="inspect" data-id="${filter.id}">${state.matrixCount} / ${filter.mediaSlots} phần ${icon('ChevronRight',13)}</button></div>`:''}</div>
    ${feedButton()}</section>`;
}
const careLabels={waste:['Cặn phân dưới đáy','Hút cặn','Layers'],algae:['Rêu bám kính','Cạo rêu','Sprout']};
const clockLabel=at=>new Date(at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
function riskText(risks=[]) {
  const predators=new Map();
  for(const {predatorId,preyId} of risks){
    if(!predators.has(predatorId))predators.set(predatorId,new Set());
    predators.get(predatorId).add(items[preyId].name);
  }
  return Array.from(predators,([key,prey])=>`${items[key].name} có thể ăn ${[...prey].join(', ').toLocaleLowerCase('vi')}.`).join(' ');
}
function riskBox(risks) {
  const description=riskText(risks);
  return description?`<div class="risk-note"><strong>${icon('Fish',16)} Có nguy cơ săn mồi</strong><p>${esc(description)}</p></div>`:'';
}
function conditionRow(eco,kind,demo=false) {
  const [label,verb,symbol]=careLabels[kind];
  const value=Math.min(100,Math.max(0,eco?.[kind]||0));
  const pct=value>0&&value<1?'&lt;1':Math.round(value);
  return `<div class="condition-row"><div class="condition-title"><span>${icon(symbol,15)} ${label}</span><b>${pct}%</b></div>
    <div class="condition-track" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(value)}"><i class="${kind}" style="width:${value}%"></i></div>
    <button class="small-button" data-act="${demo?'demo-care':studio&&kind==='waste'?'studio-siphon':'clean-tank'}" data-value="${kind}" ${value<=0?'disabled':''}>${verb}</button></div>`;
}
const waterRoute={
  internal:'Nước qua khe hút ở thân lọc, qua vật liệu rồi ra vòi dưới mặt nước.',
  hangon:'Ống hút đưa nước lên hộp treo. Nước đi qua ngăn vật liệu rồi tràn qua máng về hồ.',
  canister:'Nước xuống lọc thùng qua ống hút, đi qua các giỏ vật liệu rồi trở lại hồ qua ống trả riêng.',
  overhead:'Bơm đẩy nước lên khay lọc trên miệng hồ. Nước đi qua vật liệu rồi chảy xuống hồ nhờ trọng lực.',
  sump:'Nước từ hồ chính tràn xuống các ngăn lọc bên dưới. Bơm ở ngăn cuối đẩy nước trở lại hồ.',
};

function pumpButton(tankId,filterId,water,demo=false) {
  if(!filterId||!water)return '';
  const action=water.pumpOn?'pump-off':'pump-on';
  return `<button type="button" class="pump-switch" data-act="${demo?'demo-water':'water-care'}" data-value="${action}" data-tank="${tankId}" data-filter="${filterId}" aria-pressed="${water.pumpOn}" aria-label="${water.pumpOn?'Tắt':'Bật'} bơm ${items[filterId].name.toLowerCase()}">
    <i aria-hidden="true"></i>${water.pumpOn?'Tắt bơm':'Bật bơm'}</button>`;
}
function waterDashboard(tankId,filterId,water,demo=false) {
  if(!water)return '';
  const metrics=[['Amoniac',water.ammonia],['Nitrit',water.nitrite],['Nitrat',water.nitrate],['Oxy hòa tan',water.oxygen],['Mức căng thẳng của cá',water.stress]];
  const action=(key,label,disabled=false)=>`<button class="small-button" data-act="${demo?'demo-water':'water-care'}" data-value="${key}" data-tank="${tankId}" data-filter="${filterId||''}" ${disabled?'disabled':''}>${label}</button>`;
  const scope=demo?'sample':'owned', detailsId=`water-readings-${scope}-${tankId}`;
  const open=document.getElementById(detailsId)?.open;
  const flow=water.flowPercent;
  let heading='Chưa có bộ lọc', advice='Lắp lọc để nước tuần hoàn qua vật liệu và quay về hồ.';
  if(filterId){
    heading=items[filterId].name+' · '+(water.pumpOn?`Dòng trả ${flow}%`:'Bơm đang tắt');
    if(!water.pumpOn)advice='Nước ngừng qua vật liệu. Bật lại bơm để khôi phục dòng trả và trao đổi khí ở mặt hồ.';
    else if(water.clogPercent>=30)advice=`Cặn đang bám ở lọc (${water.clogPercent}%). Giũ mút lọc trong nước vừa rút từ hồ để khôi phục lưu lượng.`;
    else advice=waterRoute[filterId];
  }
  const status=water.oxygen<40?'Oxy đang thấp. Kiểm tra bơm và dòng trả ở mặt hồ.':Math.max(water.ammonia,water.nitrite)>=40?'Amoniac hoặc nitrit đang cao. Thay một phần nước và kiểm tra lọc.':'';
  return `<div class="water-card"><div class="water-heading"><div>${icon('Waves',17)}<strong>${heading}</strong></div>${pumpButton(tankId,filterId,water,demo)}</div>
    <p class="water-hint">${advice}</p>
    ${status?`<p class="water-alert">${status}</p>`:''}
    <details class="water-readings" id="${detailsId}" ${open?'open':''}><summary>Kiểm tra nước${filterId?' và vật liệu lọc':''}</summary>
    <p>Chỉ số mô phỏng từ 0 đến 100. Amoniac, nitrit và nitrat càng thấp càng tốt.</p>
    <dl>${metrics.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}/100</dd></div>`).join('')}
    ${filterId?`<div><dt>Mút lọc bám cặn</dt><dd>${water.clogPercent}%</dd></div><div><dt>Vi sinh trong lọc</dt><dd>${water.maturity}%</dd></div>`:''}</dl>
    ${filterId&&water.maturity<40?'<p>Lọc còn mới. Vi sinh cần thời gian, nước lưu thông và chất thải để phát triển.</p>':''}</details>
    <div class="water-actions">${studio&&!demo?'<button class="small-button" data-act="studio-water-add">Châm nước</button>':''}${action('water-change','Thay 25% nước')}${filterId?action('rinse','Giũ mút lọc',!water.canRinse):''}${water.canPrime?action('prime','Khởi động chu trình không cá'):''}</div></div>`;
}
function schoolAdvice(fish) {
  const counts=new Map();
  for(const id of fish)counts.set(id,(counts.get(id)||0)+1);
  const small=Array.from(counts).filter(([id,n])=>schoolTarget(id)>n);
  const rows=small.map(([id,n])=>`${items[id].name} · ${n}/${schoolTarget(id)} con`);
  const pair=counts.get('betta')>1?'<p class="water-alert">Các betta trống trong hồ cũ đang ở chung lãnh thổ. Bạn có thể chuyển chúng sang các hồ riêng.</p>':'';
  return pair+(rows.length?`<div class="shoal-note"><strong>Đàn còn thưa</strong><p>${rows.join(' · ')}. Số bên phải là cỡ nhóm gợi ý cho từng loài trong game.</p></div>`:'');
}
const carePreferences=new Map();
function carePreferencesFor(id,demo) {
  const key=(demo?(showingEmpty.has(id)?'empty-':'sample-'):'owned-')+id;
  if(!carePreferences.has(key))carePreferences.set(key,{tab:demo&&id==='tank_long'?'brood':'food',portion:'normal'});
  return carePreferences.get(key);
}
function dailyCare(tankId,eco,demo,now,fishCount,lastFedAt) {
  const nextMeal=lastFedAt?Date.parse(lastFedAt)+limits.feedIntervalMs:0;
  fishCount+=visibleFry(eco);
  const sparse=demo&&tankId==='tank_long'?sampleRoom(tankId).tank.plants.length===1:undefined;
  return lifePanel({tankId,ecology:eco,demo,now,sparse,freeFeeding:studio&&!demo,foodIssue:foodUnavailable(eco),hasFish:fishCount>0,canFeed:fishCount>0&&now>=nextMeal,nextMeal,...carePreferencesFor(tankId,demo)});
}
function updateLifePanel(id,demo) {
  if(demo){showDemo(id);return;}
  const section=$('#ecology-panel .life-panel');
  if(section&&id===state.activeTankId){
    const room=state.tanks[id];
    section.outerHTML=dailyCare(id,state.ecology,false,room.environment.cursor,room.fish.length,room.lastFedAt);
  }
}
function openBrood(demo) {
  const id=demo?dialog.dataset.sample:state.activeTankId;
  if(!id)return;
  if(studio&&!demo){jumpStudioCare('brood');return;}
  if(!demo&&immersive)toggleExpand();
  carePreferencesFor(id,demo).tab='brood';updateLifePanel(id,demo);
  $(demo?'#sample-description .life-panel':'#ecology-panel .life-panel')?.scrollIntoView({block:'nearest'});
}
function ecologyPanel() {
  const eco=state.ecology;
  const tank=state.tanks[state.activeTankId],slot=eco.welfare?.quarantine;
  const destinations=slot?Object.values(state.tanks).filter(t=>t!==tank).map(t=>({target:t.id,issue:quarantineDestinationIssue(tank,t,slot.token,tank.environment.cursor)})):[];
  const risks=eco?.risks||[], events=eco?.history||[];
  const tools=state.fish.length&&Object.keys(state.tanks).length>1?'<button class="small-button" data-act="move-fish">Chuyển cá sang hồ khác</button>':'';
  const last=events.slice(0,5).map(event=>`<li><span>${esc(items[event.predatorId].name)} đã ăn một con ${esc(items[event.preyId].name.toLocaleLowerCase('vi'))}.</span><time datetime="${esc(event.at)}">${clockLabel(event.at)}</time></li>`).join('');
  return `<div class="section-head"><div class="panel-title"><span class="tile mint">${icon('Droplet',18)}</span><h2>Nước &amp; đàn cá</h2></div>${tools}</div>
    ${dailyCare(state.activeTankId,eco,false,tank.environment?.cursor??Date.now(),state.fish.length,state.lastFedAt)}${habitatPanel(state.activeTankId,eco,carePreferencesFor(state.activeTankId,false),false,destinations)}${waterDashboard(state.activeTankId,state.filterId,eco?.water)}<div class="condition-grid">${conditionRow(eco,'waste')}${conditionRow(eco,'algae')}</div>${riskBox(risks)}${schoolAdvice(state.fish)}
    ${risks.length?`<p class="care-hint">${eco.nextHuntAt?'Thời điểm sớm nhất cá có thể săn lại: '+clockLabel(eco.nextHuntAt)+' (giờ Việt Nam). ':''}Nuôi ở hai hồ riêng để bảo vệ cá nhỏ.</p>`:''}
    ${last?`<h3 class="eco-history-title">Diễn biến trong hồ</h3><ul class="eco-history">${last}</ul>`:''}`;
}
function sexSelect(id,value,inputId) {
  if(!isLivebearer(id))return '';
  return `<label class="sex-select" for="${inputId}">Giới tính <select id="${inputId}"><option value="male" ${value==='male'?'selected':''}>Cá trống</option><option value="female" ${value==='female'?'selected':''}>Cá mái</option></select></label>`;
}
function moveSexOptions() {
  const groups=state.ecology?.breeding?.adults||[];
  return fishKinds().map(id=>{
    const row=groups.find(g=>g.speciesId===id);
    if(!row)return `<option value="${id}">${items[id].name} · ${fishTotal(id)} con</option>`;
    return [['male','trống'],['female','mái']].filter(([sex])=>row[sex]).map(([sex,label])=>`<option value="${id}/${sex}">${items[id].name} ${label} · ${row[sex]} con</option>`).join('');
  }).join('');
}
function movePreview() {
  const from=dialog.dataset.fromTank;
  const [fish,sex]=$('#move-species').value.split('/'), to=$('#move-room').value;
  const issue=game.moveIssue(fish,to,from,sex), risks=issue?[]:game.stockingRisks(fish,to,from,sex);
  dialog.dataset.moveRisks=JSON.stringify(risks);
  const destination=state.tanks[to];
  const advice=destination?.waterSamples?communityAdvice(communityPlan(to,[...destination.fish,fish])):'';
  $('#move-details').innerHTML=issue?`<p class="purchase-issue">${esc(issue)}</p>`:riskBox(risks)+(advice?`<p class="care-hint">${advice}</p>`:'');
  const submit=$('#move-form [type="submit"]');
  submit.disabled=!!issue;
  submit.textContent=risks.length?'Chuyển và nuôi chung':'Chuyển một con';
}
function showMove() {
  const rooms=Object.keys(state.tanks).filter(id=>id!==state.activeTankId);
  if(!rooms.length||!state.fish.length)return;
  modal('move',modalHeading('Fish','Chuyển cá sang hồ khác',`Chọn một con từ ${esc(items[state.activeTankId].name.toLocaleLowerCase('vi'))}. Chuyển cá miễn phí.`)+
    `<form id="move-form"><label for="move-species">Cá cần chuyển</label><select id="move-species">${moveSexOptions()}</select>
    <label for="move-room">Hồ nhận cá</label><select id="move-room">${rooms.map(id=>`<option value="${id}">${items[id].name}</option>`).join('')}</select>
    <div id="move-details"></div><p class="form-error" role="alert"></p><button class="primary full" type="submit">Chuyển một con</button></form>`);
  dialog.dataset.fromTank=state.activeTankId;
  movePreview();
}
function collectionMarkup() {
  return fishKinds().map(id=>`<button class="fish-card ${species[id].color}" data-act="inspect" data-id="${id}">
    <span class="mini-habitat"><i></i><img src="${img(id)}" alt=""></span><span class="fish-card-copy"><strong>${items[id].name}</strong><em lang="la">${species[id].latin}</em><span class="qty"><i></i>${fishTotal(id)} cá thể</span></span><span class="card-corner">${icon('ChevronRight',16)}</span></button>`).join('');
}
function firstPurchases() {
  return `<section class="collection"><div class="section-head"><h2>Sau khi có hồ</h2><a class="text-link" href="#cua-hang">Đến cửa hàng ${icon('ArrowRight',16)}</a></div>
    <div class="fish-cards">${['swordtail','anubias','internal'].map(id=>{
      const item=items[id], color=item.color;
      return `<button class="fish-card ${color}" data-act="buy" data-id="${id}"><span class="mini-habitat"><img src="${img(id)}" alt=""></span><span class="fish-card-copy"><strong>${item.name}</strong><span class="qty">${money(item.price)}</span></span><span class="card-corner">${icon('ChevronRight',16)}</span></button>`;
    }).join('')}</div></section>`;
}
function ownedCollection() {
  return `<section class="collection"><div class="section-head"><div><h2>Đàn cá của tôi</h2><span class="count-badge" id="species-count">${fishKinds().length} loài</span></div><a class="text-link" href="#cua-hang">Đến cửa hàng ${icon('ArrowRight',16)}</a></div><div class="fish-cards" id="fish-cards">${collectionMarkup()||'<p class="empty-fish">Hồ đã sẵn sàng. Bạn có thể mua chú cá đầu tiên trong cửa hàng.</p>'}</div></section>`;
}
function renderHome() {
  const hasTank=state.hasTank;
  if(studio){
    $('#main').innerHTML=studioScene(state,tankPicker(),feedButton());
    $('#studio-below').innerHTML=studioOverview(state,img);
    ensureStudioRoom($('#aquarium'));
    showRoomZoom(roomLens);
    aquarium.setPaused(document.hidden||dialog.open);
    return;
  }
  aquarium?.dispose();aquarium=null;
  $('#main').innerHTML=heading(hasTank?'Hồ cá của tôi':'Hồ cá đầu tiên',hasTank?'Dùng số tiền đã để dành để chăm và trang trí hồ.':'Bỏ ống từng ngày để mua chiếc hồ đầu tiên.',(hasTank?'<button class="small-button" data-act="demo">Ngắm hồ mẫu 3D</button>':'')+depositButton())
    +tankPicker()+`<div class="home-grid">${hasTank?tankMarkup():firstTankCard()}<aside id="side-panels">${walletPanel()+(hasTank?carePanel():dailyPanel())}</aside></div>`
    +(hasTank?`<section class="panel eco-panel" id="ecology-panel">${ecologyPanel()}</section>`+ownedCollection():firstPurchases());
  if(hasTank)mountOwnedTank();
}
function ensureStudioRoom(slot){
  if(!aquarium){
    studioRoomMount=slot||document.createElement('div');
    studioRoomMount.id='aquarium';studioRoomMount.className='aquarium-mount';
    aquarium=mountStudioRoom(studioRoomMount,{...roomZoomOptions(),state,pose:lastRoomPose,merchandise,
      onZoneChange(zone){worldZone=zone;syncVisitTarget();},
      onCounterRange(near){atCheckout=near;syncCheckoutButton();},
      onCheckout(){if(immersive){suppressWorldTapClick();openCheckout();}},
      onShopProduct(id){if(immersive){
        suppressWorldTapClick();
        toolBuyReturn=null;shoppingInRoom=false;neighborhoodSale='shelf';renderBuyDialog(id);
      }},
      onFishClick:(id,index,sex)=>showInspect(id,false,'',sex),
      onItemClick:selectRoomItem,onClearItem:clearRoomItem,onSelectTank:id=>{if(id!==state.activeTankId)perform(()=>game.selectTank(id));},onFryClick:()=>openBrood(false)});
    aquarium.setPaused(!slot||document.hidden||dialog.open);
    aquarium.setClimate?.(localWeather.view());
  }else if(slot&&slot!==studioRoomMount){
    slot.replaceWith(studioRoomMount);
    aquarium.setState(state);
  }
  return aquarium;
}
function suppressWorldTapClick(){
  // The dialog opens on pointerup. Prevent the synthesized click from
  // activating whichever control the new dialog places under the release.
  const pending=new AbortController(),opts={capture:true,once:true,signal:pending.signal};
  window.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();pending.abort();},opts);
  window.addEventListener('pointerdown',()=>pending.abort(),opts);
  setTimeout(()=>pending.abort(),450);
}
function prepareGame(){
  return gamePreparation??=game.startEcology().catch(error=>{gamePreparation=null;throw error;});
}
async function applyRoomWeather(report){
  const until=report.fetched+weatherLifetime;
  await prepareGame();
  const current=game.getState().roomWeather;
  if(current?.target===report.ambient&&current.until===until&&current.humidity===report.humidity)return;
  if(until<=roomWeatherNow())throw new Error('Bản tin đã hết hạn.');
  await game.setRoomWeather(report.ambient,undefined,{until,humidity:report.humidity});
}
function refreshRoomWeather(view=localWeather.view(),updatePanel=true){
  const blocked=!view.ready,changed=weatherLocked!==blocked;
  const gate=$('#location-gate'),button=$('#required-location');
  weatherLocked=blocked;
  gate.hidden=!blocked;$('#app').hidden=blocked;
  if(blocked){
    $('#location-status').textContent=view.status||(!view.canLocate?'Mở game trên trang HTTPS để cấp vị trí.':'');
    button.hidden=!view.canLocate;
    button.disabled=view.pending;
    button.textContent=view.pending?'Đang kết nối…':view.canRefresh?'Thử tải thời tiết lại':'Cấp quyền vị trí';
    $('#location-web').hidden=view.canLocate;
    if(changed){
      if(modalKind==='studio-setup')setup.dispose();
      if(dialog.open)dialog.close();
      if(immersive)setVisit(false,false);
      aquarium?.setPaused(true);
      syncWaterSound();
      document.title='Vị trí · Thủy Cảnh';
      (view.canLocate?button:$('#location-web')).focus({preventScroll:true});
    }
    return;
  }
  if(!gameOpened){void openGame();return;}
  if(changed){
    if(route!==currentRoute())renderPage();
    else document.title=`${routes[route][0]} · Thủy Cảnh`;
    aquarium?.setPaused(document.hidden||route!=='ho-ca');
    syncWaterSound();
  }
  aquarium?.setClimate?.(view);
  if(updatePanel&&modalKind==='studio-weather')showRoomWeather(view);
}
function showRoomWeather(view=localWeather.view()){
  modal('studio-weather',modalHeading('Clock','Thời tiết và mùa','Phòng nuôi cá')+weatherPanel(view),'weather-modal');
}
function showTankFilm(){
  const id=state.activeTankId,tank=state.tanks[id];
  if(!tank)return;
  const panes=Object.entries(tankFilmFaces).map(([face,{label,bit}])=>
    `<button type="button" class="small-button" data-act="studio-film-toggle" data-id="${face}" aria-pressed="${Boolean(tank.blackFilm&bit)}"><span class="film-swatch" aria-hidden="true"></span>${label}</button>`);
  modal('studio-tank-film',modalHeading('Layers','Đề-can đen',items[id].name)+
    `<div class="film-faces" role="group" aria-label="Mặt kính">${panes.join('')}</div><p class="form-error" role="status"></p>`,'film-modal');
  dialog.dataset.filmTank=id;
}
function syncTankFilmDialog(){
  const id=dialog.dataset.filmTank,tank=state.tanks[id];
  if(!tank||id!==state.activeTankId){dialog.close();return;}
  for(const button of dialog.querySelectorAll('[data-act="studio-film-toggle"]'))
    button.setAttribute('aria-pressed',String(Boolean(tank.blackFilm&tankFilmBit(button.dataset.id))));
}
function clearRoomItem(){
  const bar=$('.room-picked');
  if(bar)bar.hidden=true;
}
function selectRoomItem(id,key=id,tankId){
  if(tankId){
    void perform(async()=>{
      if(tankId!==state.activeTankId)await game.selectTank(tankId);
      tankToolSource='';
      if(id===tankId)showTankTools();
      else showFilterTools();
    });
    return;
  }
  const bar=$('.room-picked'),tank=state.tanks[state.activeTankId];
  const row=immersive&&bar&&installedItems(state,tank).find(r=>r.item.id===id&&r.key===key&&r.move);
  if(!row){showInspect(id);return;}
  bar.querySelector('strong').textContent=row.item.name;
  const move=bar.querySelector('[data-act="studio-move"]');
  move.dataset.id=id;move.dataset.key=key;
  bar.querySelector('[data-act="inspect"]').dataset.id=id;
  bar.hidden=false;
}
function mountOwnedTank(){
    tankSignature=JSON.stringify(roomContents());
    aquarium=mountAquarium($('#aquarium'),{...roomContents(),onFishClick:(id,index,sex)=>showInspect(id,false,'',sex),onItemClick:id=>showInspect(id),onFryClick:()=>openBrood(false)});
}
function syncVisitTarget(){
  clearRoomItem();
  const slot=$('#visit-tank');if(!slot)return;
  const frame=$('#tank-frame');
  if(frame)frame.dataset.zone=worldZone;
  syncCheckoutButton();
  if(worldZone!=='home'){
    const hints={yard:'Sân nhà · Tiệm cá bên kia đường',street:'Khu phố · Nhà số 12 đối diện tiệm cá',shop:'Tiệm cá · Chọn hàng rồi đến quầy cuối tiệm'};
    slot.textContent=hints[worldZone];return;
  }
  slot.innerHTML=tankPicker().replace('id="room-select"','id="visit-select"')||
    (state.activeTankId?`<button type="button" class="room-current-tank" data-act="studio-tank-tools">${items[state.activeTankId].name}</button>`:'<span class="room-current-tank">Phòng trống</span>');
}
function syncCheckoutButton(){
  const button=$('.visit-checkout');
  if(!button)return;
  button.hidden=worldZone!=='shop'||!atCheckout;
  $('span',button).textContent=shopCart.size?`Tính tiền · ${num(shopCart.size)} món`:'Chủ tiệm';
}
const kitButton=(act,ico,name)=>`<button type="button" data-act="${act}">${icon(ico,20)}<span>${name}</span></button>`;
function showTankTools(){
  const tank=state.tanks[state.activeTankId];if(!tank)return;
  const u=tank.ecology.upkeep;
  modal('tank-tools',`<header class="room-care-head"><h2 id="dialog-title">${items[tank.id].name}</h2>
    <p>${litresLabel(u.currentLitres)} / ${litresLabel(u.capacityLitres)} · Cặn đáy ${tank.ecology.waste}%</p></header>
    <div class="room-care-actions">${kitButton('studio-water-add','Droplet','Châm nước')}
      ${kitButton('studio-sand-tools','Layers','Rải cát')}${kitButton('studio-siphon','Waves','Hút cặn')}
      ${kitButton('studio-feed','Utensils','Cho ăn')}${kitButton('studio-tank-film','Layers','Đề-can đen')}
      ${tank.filterId?kitButton('studio-filter-tools','Box','Mở bộ lọc'):''}
      <button type="button" data-act="studio-move" data-id="${tank.id}">${icon('MousePointer2',20)}<span>Dời hồ</span></button></div>`,
    immersive?'immersive-stock-drawer room-care-drawer tool-sheet':'tool-sheet');
}
function showSandTools(){
  const tank=items[state.activeTankId];if(!tank)return;
  const row=item=>{
    const count=state.inventory[item.id]||0,label=count?'Cầm':'Mua';
    const name=item.kg===1?`${item.name} 1 kg`:item.name;
    return `<button type="button" class="small-button" data-act="${count?'studio-setup':'buy'}" data-id="${item.id}"
      aria-label="${label} ${name}"><strong>${item.kg} kg</strong><span>${count?num(count)+' bịch trong kho':money(item.price)}</span></button>`;
  };
  const sandGroup=(dark,name)=>`<fieldset><legend>${name}</legend><div>${sandItems.filter(item=>item.dark===dark).map(row).join('')}</div></fieldset>`;
  modal('studio-sand-tools',modalHeading('Layers','Rải cát',tank.name)+
    `<div class="sand-bag-choices">${sandGroup(false,'Cát suối sáng')}${sandGroup(true,'Cát đen')}</div>`,'tool-sheet');
}
function updateSiphon(form){
  const u=state.tanks[form.dataset.tank]?.ecology?.upkeep;if(!u)return;
  const litres=siphonLitres(u,Number(form.elements.percent.value));
  $('[data-siphon-volume]',form).textContent=litres>=.01?'Nước hút ra · '+litresLabel(litres):'Hãy châm nước trước khi hút thêm.';
  form.querySelector('[type="submit"]').disabled=litres<.01;
}
function showSiphon(){
  const id=state.activeTankId,tank=state.tanks[id];if(!tank)return;
  const owned=state.inventory[siphonItem.id]>0;
  const dirty=tank.ecology.waste>0||tank.ecology.husbandry?.canSkim;
  modal('studio-siphon',modalHeading('Waves','Hút cặn',items[id].name)+(!owned?
    `<p>Cần một bộ hút cặn dùng nhiều lần.</p><button class="primary" data-act="buy" data-id="${siphonItem.id}">Mua bộ hút cặn · ${money(siphonItem.price)}</button>`:
    !dirty?'<p>Đáy hồ đang sạch.</p>':`<form id="studio-siphon-form" data-tank="${id}">
      <label class="setup-field">Mức hút<select name="percent"><option value="10">Nhẹ · 10%</option><option value="15">Vừa · 15%</option><option value="25">Kỹ · 25%</option></select></label>
      <p data-siphon-volume class="water-hint" aria-live="polite"></p><p class="form-error" role="alert"></p>
      <button type="submit" class="primary full">Dùng bộ hút cặn</button></form>`),'tool-sheet');
  const form=$('#studio-siphon-form');if(form)updateSiphon(form);
}
function showFilterTools(savedDraft){
  const tank=state.tanks[state.activeTankId],filter=items[tank?.filterId];if(!filter)return;
  const slots=filterChambers(tank,filter.id,filter.mediaSlots),water=tank.ecology.water;
  const draft=savedDraft?.tank===tank.id&&savedDraft.filter===filter.id&&slots.every((id,i)=>id===savedDraft.original[i])
    ?savedDraft.slots:slots;
  const mediaOptions=selected=>{
    const option=(id,name)=>`<option value="${id}" ${selected===id?'selected':''}>${name}</option>`;
    const group=(role,label)=>`<optgroup label="${label}">${Object.entries(mediaTypes).filter(([,media])=>media.role===role)
      .map(([id,media])=>option(id,media.name)).join('')}${role==='biological'?option('matrix','Matrix'):''}</optgroup>`;
    return option('empty','Để trống')+group('mechanical','Giữ cặn')+group('biological','Giá thể vi sinh');
  };
  modal('studio-filter-tools',`<div class="filter-workbench">
    <div class="viewer-stage" id="filter-workbench-model"></div><div class="filter-workbench-controls">
    <header class="room-care-head"><h2 id="dialog-title">${filter.name}</h2><p>${items[tank.id].name} · Lưu lượng ${water.flowPercent}%</p></header>
    <form id="studio-filter-form" data-tank="${tank.id}" data-filter="${filter.id}">
      <div class="filter-chambers">${slots.map((id,i)=>`<label class="setup-field">Ngăn ${i+1}<select name="chamber" data-original="${id??'empty'}">
        ${mediaOptions(draft[i]??'empty')}</select></label>`).join('')}</div>
      <p data-filter-stock class="water-hint"></p><p class="form-error" role="alert"></p>
      <button class="primary full" type="submit">Lưu ngăn lọc</button>
    </form>
    <div class="life-actions"><button type="button" class="small-button" data-act="buy" data-id="matrix">Mua Matrix</button>
      <button type="button" class="small-button" data-act="studio-filter-care" data-value="${water.pumpOn?'off':'on'}">${water.pumpOn?'Tắt bơm':'Bật bơm'}</button>
      <button type="button" class="small-button" data-act="studio-filter-care" data-value="rinse" ${water.canRinse?'':'disabled'}>Giũ mút lọc</button>
      ${['internal','hangon'].includes(filter.id)?`<button type="button" class="small-button" data-act="studio-move" data-id="${filter.id}">Dời bộ lọc</button>`:''}</div>
    <details class="filter-settings" ${savedDraft?.advanced?'open':''}><summary>Bơm${['sump','canister','overhead'].includes(filter.id)?' và đường ống':''}</summary>
      ${filterSettings(filter,tank.ecology.workshop?.filter)}</details>
    </div></div>`,'filter-workbench-modal');
  viewer=mountItemViewer($('#filter-workbench-model'),filter,{filterChambers:draft});
  updateFilterDraft($('#studio-filter-form'));
}
const draftChambers=(form,original=false)=>Array.from(form.querySelectorAll('select'),select=>{
  const value=original?select.dataset.original:select.value;
  return value==='empty'?null:value;
});
const readFilterDraft=form=>({...form.dataset,slots:draftChambers(form),original:draftChambers(form,true),advanced:$('.filter-settings').open});
function updateFilterDraft(form){
  const draft=draftChambers(form),original=draftChambers(form,true);
  const remaining=(state.inventory.matrix||0)+original.filter(id=>id==='matrix').length-draft.filter(id=>id==='matrix').length;
  $('[data-filter-stock]',form).textContent=remaining<0?'Kho chưa đủ Matrix.':'Matrix còn trong kho sau khi lưu · '+num(remaining);
  $('button[type="submit"]',form).disabled=remaining<0;
  viewer?.setChambers?.(draft);
}
function syncVisitLight(){
  const button=$('[data-act="studio-light-now"]');if(!button)return;
  const light=state.ecology?.lighting;
  button.hidden=!light?.active;
  if(button.hidden)return;
  button.dataset.tank=state.activeTankId;
  button.dataset.fixture=light.active;
  button.setAttribute('aria-pressed',String(light.lit));
  $('span',button).textContent=light.lit?'Tắt đèn hồ':'Bật đèn hồ';
}
function openRoomCare(){
  shoppingInRoom=false;
  const label=items[state.activeTankId]?.name??'Phòng nuôi cá';
  const task=(act,ico,name)=>`<button type="button" data-act="${act}">${icon(ico,20)}<span>${name}</span></button>`;
  const care=state.hasTank?kitButton('studio-tank-tools','Box','Thao tác với hồ')+task('studio-feed','Utensils','Cho ăn')+task('studio-water-add','Droplet','Châm nước')+
    (state.ecology?.lighting?.active?task('studio-light-now','Sun','Bật đèn hồ'):'')+task('studio-tank-film','Layers','Đề-can đen'):'';
  modal('room-care',`<header class="room-care-head"><h2 id="dialog-title">Chăm hồ</h2><p>${label}</p></header>
    <div class="room-care-actions">${care}${task('studio-weather','Clock','Thời tiết và mùa')}</div>`,'immersive-stock-drawer room-care-drawer');
  syncVisitLight();
}
function openRoomStock(){
  shoppingInRoom=false;
  if(immersive){
    modal('room-stock',roomStockSheet(state,img,{section:inventoryTab,filter:roomStockFilter}),'immersive-stock-drawer');
    return;
  }
  const contents=setupPage(state,'',img,inventoryTab).replace('<h1>','<h1 id="dialog-title">');
  modal('room-stock',contents,'room-stock-sheet');
}
function openRoomShop(){
  shoppingInRoom=true;
  const groups=[['furniture','Kệ & hồ'],['stand','Kệ'],['hardscape','Đá & cát'],['plant','Cây'],['filter','Lọc'],['media','Matrix'],['lamp','Đèn'],['supply','Vật tư'],['fish','Cá'],['food','Thức ăn']];
  const matches=item=>roomShopFilter==='furniture'?['tank','stand'].includes(item.kind):roomShopFilter==='hardscape'?['rock','substrate'].includes(item.kind):roomShopFilter==='food'?item.action==='buyFood':item.kind===roomShopFilter&&item.action!=='buyFood';
  const stock=merchandise.filter(item=>matches(item)&&(roomShopFilter!=='stand'||!roomStandFitTank||standSupportsTank(item.id,roomStandFitTank)));
  const back=roomShopReturn==='feed'?'Cho ăn':'Kho đồ';
  modal('room-shop',`<div class="visit-shop-head"><button class="small-button" data-act="studio-back-stock" aria-label="Về ${back.toLocaleLowerCase('vi')}">${icon('ArrowLeft',16)} ${back}</button><h2 id="dialog-title">Cửa hàng</h2></div>
    ${pills(groups,roomShopFilter,'studio-shop-tab')}${roomShopFilter==='stand'?standFitPicker('room-stand-fit',roomStandFitTank):''}
    <div class="visit-shop-grid">${stock.map(item=>roomShopRow(item)).join('')}</div>`,'immersive-stock-drawer visit-shop');
}
function openCheckout(){
  toolBuyReturn=null;shoppingInRoom=false;neighborhoodSale='counter';counterKind='';neighborhoodItem='';
  const lines=[...shopCart].map(([id,quantity])=>({item:items[id],quantity}));
  const total=lines.reduce((sum,{item,quantity})=>sum+item.price*quantity,0);
  const products=lines.map(({item,quantity})=>`<li><div><b>${item.name}</b><small>${num(quantity)} × ${money(item.price)}</small></div>
    <button class="small-button" data-act="counter-remove" data-id="${item.id}" aria-label="Bỏ ${item.name} khỏi giỏ">${icon('X',16)}</button></li>`).join('');
  modal('neighborhood-counter',`<header class="room-care-head"><h2 id="dialog-title">Chủ tiệm cá</h2></header>
    <div class="room-care-actions">
      <button data-act="counter-furniture" data-id="tank">${icon('Box',20)} Mua hồ</button>
      <button data-act="counter-furniture" data-id="stand">${icon('Layers',20)} Mua kệ</button>
    </div>
    ${lines.length?`<ul class="counter-cart" aria-label="Giỏ hàng">${products}</ul>
      <button class="primary full" data-act="counter-pay">Thanh toán · ${money(total)}</button>`:
      '<p class="counter-empty">Chọn hàng trong tiệm rồi mang giỏ tới đây thanh toán.</p>'}
    <p class="form-error" role="alert"></p>`,'immersive-stock-drawer neighborhood-counter');
}
function openCounterFurniture(kind){
  counterKind=kind;neighborhoodItem='';
  const title=kind==='tank'?'Hồ cá':'Kệ đỡ hồ';
  const stock=merchandise.filter(item=>item.kind===kind&&(kind!=='stand'||!roomStandFitTank||standSupportsTank(item.id,roomStandFitTank)));
  modal('counter-furniture',`<div class="visit-shop-head"><button class="small-button" data-act="studio-back-stock">${icon('ArrowLeft',16)} Về quầy</button><h2 id="dialog-title">${title}</h2></div>
    ${kind==='stand'?standFitPicker('counter-stand-fit',roomStandFitTank):''}
    <div class="visit-shop-grid">${stock.map(item=>roomShopRow(item,true)).join('')}</div>`,'immersive-stock-drawer visit-shop');
}
function renderStudioInventory(){
  $('#main').innerHTML=setupPage(state,tankPicker(),img,inventoryTab);
}
function renderStudioCare(){
  const eco=state.ecology,id=state.activeTankId,tank=state.tanks[id];
  if(!tank){
    $('#main').innerHTML='<div class="studio-title"><h1>Chăm sóc</h1></div><div class="studio-empty">'+icon('Waves',34)+'<h2>Chưa có hồ trên sàn</h2><p>Đặt hồ từ kho để bắt đầu chăm nước và nuôi cá.</p><a class="small-button" href="#bo-tri">Mở bố trí</a></div>';return;
  }
  let content;
  const prefs=carePreferencesFor(id,false);
  if(studioGroup==='daily'){
    content=dailyCare(id,eco,false,tank.environment.cursor,tank.fish.length,tank.lastFedAt);
  }else if(studioGroup==='water'){
    const filters=Object.keys(tank.filters);
    const fitted=filters.length?`<label class="room-picker">Lọc đang lắp <select id="filter-select">${filters.map(key=>`<option value="${key}" ${key===tank.filterId?'selected':''}>${items[key].name}</option>`).join('')}</select></label>`:'';
    content=fitted+(tank.filterId?'<button class="small-button" data-act="studio-filter-tools">Mở bộ lọc</button>':'')+pumpButton(id,tank.filterId,eco.water)+waterDashboard(id,tank.filterId,eco.water)+`<div class="condition-grid">${conditionRow(eco,'waste')}${conditionRow(eco,'algae')}</div>`;
  }else if(studioGroup==='workshop'){
    content=workshopPanel(state,tank);
  }else{
    prefs.habitatOpen=true;
    const slot=eco.welfare?.quarantine;
    const destinations=slot?Object.values(state.tanks).filter(t=>t!==tank).map(t=>({target:t.id,issue:quarantineDestinationIssue(tank,t,slot.token,tank.environment.cursor)})):[];
    content=habitatPanel(id,eco,prefs,false,destinations)+(tank.fish.length&&Object.keys(state.tanks).length>1?'<button class="small-button" data-act="move-fish">Chuyển cá giữa các hồ</button>':'')+riskBox(eco.risks||[]);
  }
  $('#main').innerHTML=studioCareShell(tankPicker(),studioGroup,content);
}
function jumpStudioCare(target){
  const prefs=carePreferencesFor(state.activeTankId,false);
  studioGroup=target==='water'?'water':target==='advanced'?'advanced':'daily';
  if(['food','light','brood'].includes(target))prefs.tab=target;
  if(route==='cham-soc')renderStudioCare();else location.hash='cham-soc';
}
const setup=createSetupController({game,getState:()=>state,modal,dialog,showToast,riskBox,sexSelect,
  getZoomOptions:roomZoomOptions,
  getRoomWorld:()=>studio?ensureStudioRoom():null,
  getRoomPose:()=>aquarium?.getPose?.()??lastRoomPose,
  setRoomPose:pose=>{if(pose){lastRoomPose=pose;aquarium?.setPose?.(pose);}},onDone:returnFromSetup});
function returnFromSetup(source=modalKind==='room-stock'?'stock':'room'){
  if(source==='studio-sand-tools'){showSandTools();return;}
  if(source==='studio-filter-tools'){showFilterTools();return;}
  if(source==='tank-tools'){showTankTools();return;}
  if(immersive&&source==='stock')openRoomStock();
  else if(immersive&&source==='feed')showStudioFeed();
  else if(dialog.open)dialog.close();
}
function shopCategory(category,fitTank=''){
  if(dialog.open)dialog.close();
  storeFilter=category;shopQuery='';standFitTank=fitTank;
  if(route==='cua-hang')renderShop();else location.hash='cua-hang';
}
const hasSupplyIcon=item=>item.kind==='supply'&&(item.action!=='buyFood'||item.diet);
function supplyArt(item){
  return `<span class="supply-art" aria-hidden="true">${icon(item.icon,44)}</span>`;
}
const litresFormat=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3});
const litresLabel=value=>value>0&&value<.0005?'< 0,001 L':litresFormat.format(value)+' L';
function readPourLitres(input){
  const raw=input.value.trim();
  return /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw)?Number(raw.replace(',','.')):NaN;
}
function updateWaterPour(form){
  if(!form)return;
  const u=state.tanks[form.dataset.room]?.ecology?.upkeep;
  if(!u)return;
  const amount=readPourLitres(form.elements.litres);
  const room=Math.max(0,u.capacityLitres-u.currentLitres);
  const excess=Number.isFinite(amount)?Math.max(0,amount-room):0;
  $('[data-current-water]',form).textContent=litresLabel(u.currentLitres)+' / '+litresLabel(u.capacityLitres);
  $('[data-water-preview]',form).textContent=excess>0?'Dự kiến tràn '+litresLabel(excess)+'.':
    room>0?'Còn chỗ cho '+litresLabel(room)+'.':'Hồ đang ở vạch đầy.';
}
document.addEventListener('input',event=>{
  const input=event.target;
  if(input.form?.id==='studio-water-pour'&&input.name==='litres')updateWaterPour(input.form);
});
function showWaterPour(){
  const id=state.activeTankId,eco=state.ecology,u=eco?.upkeep;
  if(!id||!u)return;
  modal('studio-water',modalHeading('Droplet','Châm nước',items[id].name)+`
    <form id="studio-water-pour" data-room="${id}">
      <div class="studio-jar"><span>Nước trong hồ</span><strong data-current-water></strong></div>
      <label class="setup-field">Lượng muốn châm (lít)<input name="litres" inputmode="decimal" placeholder="Ví dụ 2,5" required></label>
      ${eco.minerals?'<label class="setup-field">Loại nước<select name="source"><option value="ro">Nước RO</option><option value="source">Nguồn đã chọn cho hồ</option></select></label>':''}
      <p class="water-hint" data-water-preview aria-live="polite"></p>
      <p class="form-error" role="alert"></p>
      <button class="primary full" type="submit">${icon('Droplet',17)} Châm vào hồ</button>
    </form>`);
  updateWaterPour($('#studio-water-pour'));
}
function showStudioFeed(){
  const id=state.activeTankId,food=state.ecology?.garden?.food;
  if(!id||!food)return;
  const usable=food.spoiled?0:food.remaining;
  const bags=studioSupplies.filter(it=>it.action==='buyFood'&&state.inventory[it.id]>0);
  const setup=state.tanks[id].workshop;
  modal('studio-feed',modalHeading('Utensils','Rải thức ăn',items[id].name)+`
    <div class="studio-jar"><span>${food.spoiled?'Thức ăn trong hũ đã hỏng':diets[state.tanks[id].workshop?.diet]?.name??'Thức ăn trong hũ'}</span><strong>${num(usable)} muỗng</strong></div>
    ${usable?`<form id="studio-meal-form" data-room="${id}"><label>Số muỗng muốn rải <input required name="scoops" type="number" inputmode="numeric" min="1" max="${usable}" step="1" value="1"></label>
    <p class="form-error" role="alert"></p><button class="primary full" type="submit">${icon('Utensils',17)} Rải vào hồ</button></form>`:''}
    <div class="life-actions">${Object.entries(setup?.foodBins??{}).filter(([,b])=>b.jar.remaining>0).map(([key])=>
      `<button class="small-button" data-act="studio-workshop-action" data-id="setDiet" data-value="${key}">Dùng ${diets[key]?.name??'hũ cơ bản'}</button>`).join('')}
    ${setup?.diet==='shrimp'?`<button class="small-button" data-act="studio-workshop-action" data-id="prepareMeat" data-value="${!setup.preparedFood}">${setup.preparedFood?'Tép hoặc thịt đã sơ chế':'Dùng phần đã sơ chế'}</button>`:''}
    ${bags.map(it=>`<button class="small-button" data-act="studio-setup" data-id="${it.id}">Mở ${it.name.toLowerCase()} · ${state.inventory[it.id]} trong kho</button>`).join('')}
    <button class="small-button" data-act="studio-food-shop">Mua thức ăn</button></div>`);
}
function studioShopAction(item){
  const furniture=['tank','stand'].includes(item.kind);
  const fitted=item.kind==='tank'?!!state.tanks[item.id]:item.kind==='stand'&&!!state.stands?.[item.id];
  const action=fitted?'inspect':furniture&&state.inventory?.[item.id]?'studio-setup':'buy';
  return {action,label:fitted?'Đã đặt':action==='studio-setup'?'Đặt vào phòng':'Mua vào kho',symbol:fitted?'Check':action==='studio-setup'?'Layers':'Plus'};
}
const studioPrice=item=>money(item.price)+(item.kind==='substrate'?` / bịch ${item.kg??1} kg`:'');
const footprintLabel=({width,depth,bow=0})=>`${num(width)} × ${num(depth+bow)} cm`;
function standFitPicker(id,selected){
  return `<label class="stand-fit"><span>Kệ vừa hồ</span><select id="${id}"><option value="">Tất cả kích thước</option>
    ${catalogTanks.map(({id,name})=>`<option value="${id}"${id===selected?' selected':''}>${name} · ${footprintLabel(tankBase(id))}</option>`).join('')}
    </select></label>`;
}
function furnitureSize(item){
  const spec=item.kind==='stand'?standDeck(item.id):item.kind==='tank'?tankBase(item.id):null;
  return spec?footprintLabel(spec):'';
}
function roomShopRow(item,atCounter=false){
  const {action,label,symbol}=atCounter?{action:'buy',label:'Chọn',symbol:'Plus'}:studioShopAction(item);
  const art=hasSupplyIcon(item)?icon(item.icon,23):`<img src="${img(item.id)}" alt="" loading="lazy">`;
  const size=furnitureSize(item);
  return `<article class="visit-catalog-row"><button class="visit-shop-details" data-act="inspect" data-id="${item.id}" aria-label="Xem ${item.name}">${art}<span><b>${item.name}</b><small>${size?size+' · ':''}${studioPrice(item)}</small></span></button>
    <button class="visit-shop-add" data-act="${action}" data-id="${item.id}" aria-label="${label} · ${item.name}" title="${label}">${icon(symbol,18)}</button></article>`;
}
function shopCard(item) {
  if(studio){
    const {action,label,symbol}=studioShopAction(item);
    const size=furnitureSize(item);
    return `<article class="shop-card item-${item.kind} ${item.color}"><button class="shop-art model-art" data-act="inspect" data-id="${item.id}" aria-label="Xem ${item.name}">${hasSupplyIcon(item)?supplyArt(item):`<img loading="lazy" decoding="async" src="${img(item.id)}" alt="">`}</button>
      <div class="shop-copy"><div><h2>${item.name}</h2>${size?`<small class="furniture-size">${size}</small>`:''}<b class="price">${studioPrice(item)}</b></div><button class="studio-add" data-act="${action}" data-id="${item.id}" title="${label}" aria-label="${label} · ${item.name}">${icon(symbol,18)}</button></div></article>`;
  }
  const owned=ownership(item);
  return `<article class="shop-card ${item.color} item-${item.kind}"><button class="shop-art model-art" data-act="inspect" data-id="${item.id}" aria-label="Xem ${item.name} 360°"><span class="kind-tag">${groupNames[item.kind]}</span><span class="view-model" aria-hidden="true">${icon('Orbit',16)}</span><img loading="lazy" decoding="async" src="${img(item.id)}" alt=""></button>
    <div class="shop-copy"><h2>${item.name}</h2><p>${item.description}</p><div class="shop-foot"><b class="price">${icon('Banknote',16)}${money(item.price)}</b><button class="small-button" data-act="${owned?'inspect':'buy'}" data-id="${item.id}">${owned||'Chọn mua'} ${icon('ChevronRight',14)}</button></div></div></article>`;
}
function searchKey(s) {
  return s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim();
}
function renderShopGrid() {
  const query=searchKey(shopQuery);
  const matches=item=>storeFilter==='all'||(storeFilter==='furniture'?['tank','stand'].includes(item.kind):storeFilter==='food'?item.action==='buyFood':storeFilter==='hardscape'?['rock','substrate'].includes(item.kind):storeFilter==='supply'?item.kind==='supply'&&item.action!=='buyFood':item.kind===storeFilter);
  const fit=$('#stand-fit-control');if(fit)fit.hidden=storeFilter!=='stand';
  const found=merchandise.filter(item=>matches(item)&&
    (storeFilter!=='stand'||!standFitTank||standSupportsTank(item.id,standFitTank))&&
    searchKey(`${item.name} ${item.latin||''} ${item.id}`).includes(query));
  $('#shop-grid').innerHTML=found.map(shopCard).join('')||'<p class="empty-fish">Chưa tìm thấy vật phẩm phù hợp.</p>';
}
function renderShop() {
  const groups=[['all','Tất cả'],['tank','Hồ · '+catalogTanks.length],['fish','Cá · '+catalogFishCount],['plant','Cây · 10'],['lamp','Đèn · 3'],['filter','Lọc · 5'],['media','Matrix']];
  if(studio){
    groups.splice(1,0,['furniture','Đồ phòng']);groups.splice(3,0,['stand','Kệ · '+studioStands.length],['food','Thức ăn']);
    groups.push(['hardscape','Đá & cát'],['supply','Vật tư']);
    $('#main').innerHTML=`<div class="studio-title"><h1>Cửa hàng</h1><span id="catalog-room-picker">${tankPicker()}</span></div>
      <div class="catalog-tools"><label class="studio-search">${icon('Search',18)}<input id="shop-search" type="search" placeholder="Tìm trong cửa hàng" aria-label="Tìm trong cửa hàng" value="${esc(shopQuery)}"></label>
      <label class="catalog-filter">${icon('SlidersHorizontal',17)}<select id="studio-category" aria-label="Danh mục cửa hàng">${groups.map(([id,name])=>`<option value="${id}"${id===storeFilter?' selected':''}>${name}</option>`).join('')}</select>${icon('ChevronRight',13)}</label></div>
      <div id="stand-fit-control">${standFitPicker('studio-stand-fit',standFitTank)}</div>
      <div id="shop-grid" class="shop-grid"></div>`;
    renderShopGrid();return;
  }
  $('#main').innerHTML=heading('Cửa hàng hồ cá','Chạm vào hình để xoay mô hình 3D. Mua bằng tiền trong quỹ.',depositButton())+
    `<div class="shop-controls">${tankPicker()}${state.hasTank?'<button class="small-button" data-act="open-supplies">Trang trí &amp; thiết bị chăm hồ</button>':''}<input id="shop-search" type="search" placeholder="Tìm theo tên cá, cây hoặc thiết bị" aria-label="Tìm trong cửa hàng" value="${esc(shopQuery)}"></div>
    <div class="shop-strip">${pills(groups,storeFilter,'shop-filter')}<span class="balance-note">${icon('Wallet',16)} Số dư <b>${money(state.balance)}</b></span></div><div id="shop-grid" class="shop-grid"></div>`;
  renderShopGrid();
}
function historyList() {
  const filtered=state.transactions.filter(e=>historyFilter==='all'||historyFilter===e.type);
  const kinds={deposit:['Ghi tiết kiệm','ArrowDownLeft'],purchase:['Mua trong hồ','ShoppingBag'],adjustment:['Kiểm quỹ','Wallet']};
  if (!filtered.length) {
    const title=state.transactions.length?'Chưa có giao dịch loại này':'Chưa có khoản tiết kiệm';
    return `<div class="empty-state"><span>${icon('BookOpen',27)}</span><h3>${title}</h3>${state.transactions.length?'':`<button class="inline-action" data-act="deposit">${icon('Plus',15)} Ghi khoản đầu tiên</button>`}</div>`;
  }
  return `<div class="history-list">${filtered.map(e=>{
    const incoming=e.type==='deposit', [label,symbol]=kinds[e.type];
    const date=new Date(e.at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
    return `<div class="history-row"><span class="tile ${incoming?'mint':'blue'}">${icon(symbol,19)}</span><div><strong>${esc(e.label)}</strong><small>${label} · ${date}</small></div><b class="${incoming?'positive':''}">${incoming?'+':'−'}${money(e.amount)}</b></div>`;
  }).join('')}</div>`;
}
function renderHistory() {
  const metrics=[['Wallet','Còn trong quỹ',money(state.balance),'mint'],['HandCoins','Tổng đã bỏ ống',money(state.saved),'gold'],['ShoppingBag','Đã mua cho hồ',money(state.spent),'blue']];
  $('#main').innerHTML=heading('Nhật ký tiết kiệm','Từng khoản bỏ ống, mua sắm và điều chỉnh quỹ.',depositButton())+
  `<div class="metric-grid">${metrics.map(([ico,label,value,color])=>`<div class="metric panel"><span class="tile ${color}">${icon(ico,20)}</span><div><span>${label}</span><strong>${value}</strong></div></div>`).join('')}</div>
  <div class="check-strip"><span>${icon('Flame',16)} ${state.streak} ngày ghi liên tiếp</span><button class="small-button" data-act="reconcile">${icon('Wallet',15)} Đếm lại quỹ</button></div>
  <section class="panel log-panel"><div class="section-head"><h2>Lịch sử giao dịch</h2>${pills([['all','Tất cả'],['deposit','Bỏ ống'],['purchase','Mua sắm'],['adjustment','Kiểm quỹ']],historyFilter,'history-filter')}</div>${historyList()}</section>
  <div class="backup-strip"><span>${icon('DatabaseBackup',18)} Bản sao lưu hồ cá</span><div><button class="small-button" data-act="export">${icon('Download',14)} Xuất bản lưu</button><button class="small-button" data-act="import">${icon('Upload',14)} Nhập bản lưu</button></div><input type="file" id="backup-input" accept="application/json,.json" hidden></div>
  ${game.exportLegacySave()?'<button class="inline-action" data-act="legacy">Nhập khoản tiết kiệm từ bản cũ trên máy</button>':''}`;
}
function refreshHomeDetails(){
  $('#room-status').innerHTML=roomStatus(state);
  $('#room-picker-slot').innerHTML=tankPicker();
  $('#tank-feed').innerHTML=roomAction(state,feedButton());
  $('#studio-below').innerHTML=studioOverview(state,img);
  homeDetailsPending=false;
}
function refresh(s) {
  const prev=state;
  state=s;
  syncWaterSound();
  const balance=$('#fund-balance');
  if(balance)balance.textContent=money(state.balance);
  if(studio&&route==='ho-ca'){
    aquarium?.setState(s);
    if(immersive){
      homeDetailsPending=true;
      if(s.activeTankId!==prev.activeTankId||Object.keys(s.tanks).length!==Object.keys(prev.tanks).length){
        syncVisitTarget();
        if(modalKind==='room-care')openRoomCare();
      }else syncVisitLight();
    }else refreshHomeDetails();
  }else if(route==='ho-ca'){
    if(!state.hasTank||state.activeTankId!==prev.activeTankId||Boolean(s.fish.length)!==Boolean(prev.fish.length)){
      if(immersive)toggleExpand();
      renderHome();
    }else{
      $('#tank-feed').innerHTML=feedButton();
      $('#side-panels').innerHTML=walletPanel()+carePanel();
      $('#stage-pump').innerHTML=pumpButton(s.activeTankId,s.filterId,s.ecology?.water);
      $('#ecology-panel').innerHTML=ecologyPanel();
      $('#fish-cards').innerHTML=collectionMarkup()||'<p class="empty-fish">Hồ đã sẵn sàng đón chú cá đầu tiên.</p>';
      $('#species-count').textContent=`${fishKinds().length} loài`;
      const signature=JSON.stringify(roomContents(s));
      if(signature!==tankSignature){aquarium?.setContents(roomContents(s));tankSignature=signature;}
    }
  }else if(studio&&route==='cua-hang'){
    renderShopGrid();
    if(s.activeTankId!==prev.activeTankId||Object.keys(s.tanks).length!==Object.keys(prev.tanks).length)$('#catalog-room-picker').innerHTML=tankPicker();
  }else if(route==='cua-hang'&&document.activeElement?.id!=='shop-search')renderShop();
  else if(studio&&route==='cham-soc')renderStudioCare();
  else if(studio&&route==='bo-tri'){aquarium?.setState(s);renderStudioInventory();}
  else if(route==='nhat-ky')renderHistory();
  if(studio&&modalKind==='studio-setup')setup.refreshValidation();
  if(modalKind==='studio-tank-film')syncTankFilmDialog();
  if(modalKind==='studio-water')updateWaterPour($('#studio-water-pour'));
  if(modalKind==='studio-siphon'){
    const form=$('#studio-siphon-form');if(form)updateSiphon(form);
  }
  if(modalKind==='move'){
    if(dialog.dataset.fromTank!==s.activeTankId||!s.fish.length)dialog.close();else movePreview();
  }
  if(modalKind==='buy'&&!studio)renderBuyDialog(dialog.dataset.id,false);
  if(modalKind==='deposit'){
    if(!$('#amount') && !s.clockBehind && s.remainingToday>0)showDeposit();
    else if($('#amount'))previewDeposit();
  }
}
function renderPage(snapshot=game.getState()) {
  if(modalKind==='studio-setup')setup.dispose();
  if(dialog.open)dialog.close();
  if(immersive){if(studio)setVisit(false,false);else toggleExpand();}
  if(studio&&aquarium?.getPose)lastRoomPose=aquarium.getPose();
  route=currentRoute();state=snapshot;
  if(studio&&aquarium&&['ho-ca','bo-tri'].includes(route))aquarium.setPaused(true);
  else {aquarium?.dispose();aquarium=null;studioRoomMount=null;}
  renderFrame();
  syncWaterSound();
  if(route==='ho-ca')renderHome();else if(route==='cua-hang')renderShop();else if(route==='bo-tri')renderStudioInventory();else if(studio)renderStudioCare();else renderHistory();
  document.title=`${routes[route][0]} · ${studio?'Thủy Cảnh':'AquaSave'}`;
  window.scrollTo(0,0);
}
function modal(kind,contents,classes='') {
  if(studio)clearRoomItem();
  if(!dialog.open){lastFocus=document.activeElement;dialog.returnValue='';}
  viewer?.dispose();viewer=null;
  modalKind=kind;
  dialog.dataset.kind=kind;
  previewSound=null;
  syncWaterSound();
  dialog.className=`modal ${classes}`;
  dialog.innerHTML=`<div class="modal-shell">${btn('close','X','Đóng','modal-close')}${contents}</div>`;
  if(studio&&kind==='studio-setup')showRoomZoom(roomLens,dialog);
  if(!dialog.open)dialog.showModal();
  document.body.classList.add('has-dialog');
  aquarium?.setPaused(true);
  syncRoomPresentation();
}
function modalHeading(ico,title,desc) {
  return `<div class="modal-heading"><span class="tile mint">${icon(ico,22)}</span><h2 id="dialog-title">${title}</h2><p>${desc}</p></div>`;
}
function formError(msg='') {
  const el=$('.form-error',dialog);
  if(el)el.textContent=msg;
  else if(msg)showToast(msg,true);
}
function showDeposit() {
  const blocked=state.clockBehind||!state.remainingToday;
  modal('deposit',modalHeading('HandCoins','Ghi tiền bỏ ống','Để riêng tiền cho hồ cá, rồi ghi đúng số tiền vừa bỏ vào quỹ.')+
    (blocked?`<div class="reward">${esc(state.clockBehind?'Ngày trên máy đang lùi so với nhật ký. Hãy kiểm tra lại ngày giờ.':`Bạn đã ghi đủ ${money(limits.dailyDeposit)} hôm nay. Hạn mức mới bắt đầu lúc 00:00, giờ Việt Nam.`)}</div><button class="primary full done" data-act="close">Đã hiểu</button>`:
    `<form id="deposit-form"><div class="allowance"><span>Đã ghi hôm nay</span><b id="saved-today">${money(state.todaySaved)}</b></div>
    <label for="amount">Số tiền vừa để riêng</label><div class="input-wrap"><input id="amount" name="amount" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="0" required autofocus><span>₫</span></div>
    <div class="presets">${[20000,50000,200000,1000000].map(n=>`<button data-act="preset" data-value="${n}" type="button" ${n>state.remainingToday?'disabled':''}>${num(n)}</button>`).join('')}</div>
    <div id="deposit-check" class="deposit-check" hidden><label for="counted-today">Tổng tiền thực tế đã bỏ ống hôm nay</label><small>Tổng ghi trong ngày đã vượt ${money(limits.reviewDailyDeposit)}. Hãy đếm lại và nhập tổng hôm nay, gồm cả khoản vừa thêm.</small><div class="input-wrap"><input id="counted-today" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="Nhập tổng vừa đếm"><span>₫</span></div></div>
    <label for="note">Ghi chú <small>(tùy chọn)</small></label><input name="note" id="note" maxlength="100" placeholder="Ví dụ: Tiền cà phê đã bỏ ống">
    <div class="reward"><span>${icon('Wallet',17)} Quỹ sau khi ghi</span><b id="preview-balance">${money(state.balance)}</b></div>
    <p class="form-error" role="alert"></p><button class="primary full" type="submit">${icon('Check',17)} Ghi khoản đã để riêng</button></form>`));
  if($('#amount')){previewDeposit();$('#amount').focus();}
}
function showReconcile() {
  modal('reconcile',modalHeading('Wallet','Đếm lại quỹ','Đếm số tiền còn để riêng cho hồ. Nếu thiếu, bạn có thể ghi phần chênh lệch vào nhật ký.')+
    `<form id="reconcile-form" data-balance="${state.balance}"><div class="allowance"><span>Số dư đang ghi</span><b>${money(state.balance)}</b></div>
    <label for="counted">Số tiền đếm được</label><div class="input-wrap"><input id="counted" required inputmode="numeric" maxlength="24" value="${num(state.balance)}"><span>₫</span></div>
    <div class="reward"><span>${icon('BookOpen',16)} Điều chỉnh giảm</span><b id="adjust-preview">0 ₫</b></div>
    <p class="form-error" role="alert"></p><button class="primary full" type="submit">${icon('Check',17)} Xác nhận số đã đếm</button></form>`);
}
function showGoal() {
  modal('goal',modalHeading('Target','Mục tiêu tiết kiệm','Chọn số tiền bạn muốn tích lũy để theo dõi tiến độ.')+
  `<form id="goal-form"><label for="goal-name">Tên mục tiêu</label><input id="goal-name" required maxlength="60" value="${esc(currentGoalName())}"><label for="goal-amount">Số tiền mục tiêu</label><div class="input-wrap"><input id="goal-amount" inputmode="numeric" maxlength="16" required value="${num(state.goal.amount)}"><span>₫</span></div><p class="form-error" role="alert"></p><button type="submit" class="primary full">${icon('Check',17)} Lưu mục tiêu</button></form>`);
}
const samples={
  tank:{name:'Bể cá vàng',fish:studio?['oranda','oranda']:['goldfish','goldfish'],plants:['anubias','java_fern','buce'],filterId:'internal',matrixCount:1,caption:`Hai chú cá vàng ${studio?'Oranda':'đuôi quạt'} bơi quanh cụm ráy và dương xỉ. Bạn có thể đổi bộ lọc để xem từng kiểu dòng trả.`},
  tank_long:{name:'Suối thủy sinh',fish:['swordtail','neon','swordtail','guppy','neon','neon','guppy','swordtail','neon','neon'],plants:['amazon_sword','java_fern','anubias','rotala','vallisneria','cryptocoryne','ludwigia','bacopa'],filterId:'hangon',matrixCount:2,caption:'Hồ có cả cá bảy màu trống và mái. Mở mục Cá con để ghép một cặp, gắn lưới và theo dõi lứa đầu tiên.'},
  tank_bow:{name:studio?'Hồ cá tai tượng da beo':'Hồ cá hổ',fish:[studio?'oscar':'datnoid','neon','neon','neon'],plants:['amazon_sword','vallisneria','buce','cryptocoryne','java_fern'],filterId:'canister',matrixCount:3,caption:`${studio?baseItems.oscar.name:'Cá hổ vàng'} có thể ăn neon nhỏ. Thử cho cá ăn hoặc cho thời gian trôi qua để xem điều gì xảy ra trong hồ mẫu.`}
};
const demoChoices=studio?studioHabitatDemos:habitatDemos;
const sampleRooms=new Map();
const emptySamples=new Map();
const showingEmpty=new Set();
function sampleRoom(id) {
  const empty=showingEmpty.has(id), rooms=empty?emptySamples:sampleRooms;
  if(rooms.has(id))return rooms.get(id);
  const spec=samples[id], day=86400000;
  const now=Math.floor((Date.now()+7*3600000)/day)*day+2*3600000;
  const tank={id,fish:empty?[]:[...spec.fish],plants:[...spec.plants],filterId:spec.filterId,filters:{[spec.filterId]:spec.matrixCount},lastFedAt:null};
  const sexes=tank.fish.map((fish,i)=>isLivebearer(fish)?(i===tank.fish.indexOf(fish)?'male':'female'):null);
  startTankEcology(tank,now,true,5,sexes);
  const room={tank,now,hours:0};
  rooms.set(id,room);
  return room;
}
function sampleContents(id) {
  const {tank}=sampleRoom(id), ecology=ecologyView(tank);
  return {tankId:id,fish:[...tank.fish],plants:tank.plants,filterId:tank.filterId,matrixCount:tank.filters[tank.filterId],flowPercent:ecology.water?.flowPercent??0,ecology};
}
function showDemo(id='tank_long') {
  const sample=samples[id];if(!sample)return;
  dialog.dataset.sample=id;
  const room=sampleRoom(id), contents=sampleContents(id), eco=contents.ecology;
  const last=eco.lastPredation, fedAt=Date.parse(room.tank.lastFedAt);
  const empty=showingEmpty.has(id);
  const caption=room.scenario&&room.scenario!=='original'?demoChoices[room.scenario]+'. Mở Chăm hồ chuyên sâu để theo dõi và dùng các nút thời gian để thử.':empty?'Bật bơm rồi thêm nguồn amoniac bằng nút “Khởi động chu trình không cá”. Cho thời gian trôi qua và mở bảng kiểm tra nước để theo dõi vi sinh xử lý amoniac, rồi nitrit.':sample.caption;
  const detail=`<div class="sample-choices">${pills(Object.entries(samples).map(([key,s])=>[key,s.name]),id,'sample')}</div><h2 id="dialog-title">${items[id].name}</h2><p>${caption}</p><label class="scenario-field">Tình huống nuôi cá <select id="habitat-demo">${Object.entries(demoChoices).map(([k,v])=>`<option value="${k}" ${(room.scenario||'original')===k?'selected':''}>${v}</option>`).join('')}</select></label>${sampleFilterSelect(room.tank.filterId)}
    <div class="demo-tools"><div class="demo-clock"><span>Ngày ${Math.floor(room.hours/24)+1} · ${new Date(room.now).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'})} · ${room.tank.fish.length} cá</span><div class="sample-time"><button class="small-button" data-act="demo-care" data-value="half-hour">Qua 30 phút</button><button class="small-button" data-act="demo-care" data-value="advance-six">Qua 6 giờ</button><button class="small-button" data-act="demo-care" data-value="advance">Qua 1 ngày</button><button class="small-button" data-act="demo-care" data-value="week">Qua 7 ngày</button>${eco.fishLife?.brood?.nextAt?'<button class="small-button" data-act="demo-care" data-value="next-stage">Đến mốc lứa trứng</button>':''}${room.scenario==='schooling'?'<button class="small-button" data-act="demo-care" data-value="add-barb">Thêm tứ vân mẫu</button>':''}</div></div>
    <div class="demo-care-actions"><button class="small-button" data-act="demo-care" data-value="feed" ${(!room.tank.fish.length&&!visibleFry(eco))||foodUnavailable(eco)||room.now-fedAt<limits.feedIntervalMs?'disabled':''}>${foodUnavailable(eco)||'Cho ăn'}</button>
    <button class="small-button" data-act="demo-care" data-value="waste" ${eco.waste>0?'':'disabled'}>Hút cặn · ${Math.round(eco.waste)}%</button>
    <button class="small-button" data-act="demo-care" data-value="algae" ${eco.algae>0?'':'disabled'}>Cạo rêu · ${Math.round(eco.algae)}%</button></div>
    <button class="inline-action sample-toggle" data-act="demo-empty">${empty?'Về đàn cá mẫu':'Thử hồ trống để gây vi sinh'}</button>
    ${last?`<div class="demo-incident">${items[last.predatorId].name} đã ăn một con ${items[last.preyId].name.toLocaleLowerCase('vi')}.</div>`:''}</div>${dailyCare(id,eco,true,room.now,room.tank.fish.length,room.tank.lastFedAt)}${habitatPanel(id,eco,carePreferencesFor(id,true),true)}${waterDashboard(id,room.tank.filterId,eco.water,true)}`;
  if(modalKind==='demo'&&dialog.open&&viewer){
    $('#sample-description').innerHTML=detail;
    $('#sample-pump').innerHTML=pumpButton(id,room.tank.filterId,eco.water,true);
    viewer.setContents(contents);previewWaterSound(contents.filterId,contents.flowPercent,contents.ecology?.upkeep);return;
  }
  modal('demo',`<div class="viewer-stage demo-stage"><div id="demo-aquarium" class="aquarium-mount"></div><span class="model-tag">${icon('Waves',14)} HỒ MẪU</span><span id="sample-pump">${pumpButton(id,room.tank.filterId,eco.water,true)}</span><span class="viewer-hint">${icon('Hand',14)} Kéo để xoay hồ · Chạm vào cá để xem</span></div>
    <div class="viewer-details" id="sample-description">${detail}</div>`,'viewer-modal');
  viewer=mountAquarium($('#demo-aquarium'),{...contents,onFishClick:(key,index,sex)=>showInspect(key,false,dialog.dataset.sample,sex),onItemClick:key=>showInspect(key,false,dialog.dataset.sample),onFryClick:()=>openBrood(true)});
  previewWaterSound(contents.filterId,contents.flowPercent,contents.ecology?.upkeep);
}
function setSampleFilter(id) {
  if(modalKind!=='demo'||items[id]?.kind!=='filter')return;
  const room=sampleRoom(dialog.dataset.sample);
  if(!Object.hasOwn(room.tank.filters,id))room.tank.filters[id]=1;
  room.tank.filterId=id;
  showDemo(room.tank.id);
}
function sampleFilterSelect(active) {
  return `<label class="sample-filter">Lọc đang lắp <select id="demo-filter">${catalog.filter(item=>item.kind==='filter').map(item=>`<option value="${item.id}" ${item.id===active?'selected':''}>${item.name}</option>`).join('')}</select></label>`;
}
function changeSampleWater(action) {
  if(modalKind!=='demo')return;
  const room=sampleRoom(dialog.dataset.sample), tank=room.tank;
  if(action==='water-change')changeTankWater(tank,room.now);
  else if(action==='rinse')rinseTankFilter(tank);
  else if(action==='prime')primeTankCycle(tank);
  else setTankPump(tank,action==='pump-on');
  showDemo(tank.id);
}
function specimenFlowButton(percent) {
  return `<button class="small-button" data-act="specimen-flow" data-value="${percent>0?'off':'on'}">${icon('Waves',15)} ${percent>0?'Thử tắt bơm':'Thử bật bơm'}</button>`;
}
function showHandbook() {
  modal('handbook',modalHeading('BookOpen','Sổ tay nuôi cá','Các quy tắc đang áp dụng trong hồ của bạn.')+`<ol class="handbook">
    <li><strong>Cho lọc chạy trước khi thả cá.</strong> Trong hồ trống, bật bơm rồi chọn “Khởi động chu trình không cá”. Kiểm tra amoniac và nitrit khi thời gian trôi qua. Lọc vi sinh xử lý hai chất này dần dần.</li>
    <li><strong>Nhìn cửa trả nước.</strong> Lọc chìm tạo dòng dưới nước, lọc treo đổ qua mép máng. Khi mút bị nghẹt, dòng yếu đi. Giũ mút trong nước đã rút từ hồ để phục hồi dòng.</li>
    <li><strong>Chăm đáy, kính và nước riêng.</strong> Hút cặn để lấy phân dưới đáy. Cạo kính để gỡ rêu. Thay 25% bằng nước đã khử clo và cùng nhiệt độ giúp pha loãng chất thải hòa tan.</li>
    <li><strong>Chọn bạn cùng hồ.</strong> Neon và những loài sống đàn cần bạn cùng loài. Dành hồ riêng cho từng betta trống. Tách cá nhỏ khỏi cá săn mồi kể cả khi chúng được cho ăn đều.</li>
    <li><strong>Canh bữa và giờ đèn.</strong> Chọn phần ăn theo độ no của đàn. Vớt hạt còn dư trước khi chúng phân hủy. Đặt giờ tắt đèn để cá có khoảng tối mỗi ngày và hạn chế rêu.</li>
    <li><strong>Ương một lứa cá con.</strong> Ghép một cặp cùng loài trong mục Cá con. Cá bảy màu, đuôi kiếm, cá mún và bình tích đẻ con. Lưới có ngăn cho cá bột tránh cá mẹ và cá lớn. Khi con đủ lớn, chọn cho nhập đàn nếu hồ còn chỗ.</li>
    <li><strong>Nhìn vạch nước và mặt kính.</strong> Châm bù khi nước bốc hơi, vớt váng ở mặt hồ và lau nắp đóng cặn. Khi bọt sủi yếu dần, kiểm tra đá sủi. Các thao tác nằm trong Chăm hồ chuyên sâu.</li>
    <li><strong>Theo dõi cây và thức ăn.</strong> Tỉa bụi vảy ốc rậm rồi cắm ngọn sang góc khác. Kiểm tra trứng ốc trên lá mới và lượng thức ăn còn dư. Hũ đã mở xuống chất lượng nhanh hơn ở nơi nóng ẩm.</li>
    <li><strong>Quan sát cá khi lớn.</strong> Cá mới có 30 phút làm quen nước trong túi. So chiều dài hồ và nhiệt kế với loài định mua. Cá tứ vân có thể rỉa vây dài, cá chạch có thể rúc cát. Cá hoàng kim bụng tím cần hang để đẻ, còn cá đĩa bột bám bố mẹ để ăn.</li>
  </ol><button class="primary full" data-act="close">Về game</button>`,'handbook-modal');
}
function playSample(action) {
  if(modalKind!=='demo')return;
  const id=dialog.dataset.sample, room=sampleRoom(id);
  if(action==='add-barb'&&room.scenario==='schooling'){
    if(room.tank.fish.length>=12)throw new Error('Đàn mẫu đã đầy.');
    room.tank.fish.push('tiger_barb');room.tank.breeding.sexes.push(null);addLifeFish(room.tank,'tiger_barb',room.now);
  }else if(['advance','advance-six','half-hour','week','next-stage'].includes(action)){
    const next=ecologyView(room.tank).fishLife?.brood?.nextAt;
    const step=action==='next-stage'?Math.max(0,((next||room.now)-room.now)/3600000):{advance:24,'advance-six':6,'half-hour':.5,week:168}[action];
    room.hours+=step;room.now+=step*3600000;
    advanceTankEcology(room.tank,room.now);
  }else if(action==='feed'){
    const eco=ecologyView(room.tank);
    if((!room.tank.fish.length&&!visibleFry(eco))||foodUnavailable(eco)||room.now<Date.parse(room.tank.lastFedAt)+limits.feedIntervalMs)return;
    feedTankPortion(room.tank,carePreferencesFor(id,true).portion,room.now);
    room.tank.lastFedAt=new Date(room.now).toISOString();
    armTankHunt(room.tank,room.now);
    viewer.feed();
  }else if(Object.hasOwn(careLabels,action)){
    cleanTankEcology(room.tank,action);
  }
  showDemo(id);
}
function showInspect(id, demonstrate=false, sampleId=modalKind==='inspect'?dialog.dataset.backTo:'',chosenSex) {
  const item=items[id];if(!item)return;
  if(immersive&&!studio)toggleExpand();
  if(hasSupplyIcon(item)){renderBuyDialog(id);return;}
  const group=merchandise.filter(i=>i.kind===item.kind&&!hasSupplyIcon(i)), n=group.findIndex(i=>i.id===id);
  const neighbor=step=>group[(n+group.length+step)%group.length].id;
  const sample=samples[sampleId], owned=ownership(item);
  const canBuy=(!studio||studioSells(item))&&!(owned&&(!studio||['tank','stand'].includes(item.kind)));
  const sampleTank=sample?sampleRoom(sampleId).tank:null;
  const matrix=sampleTank?(sampleTank.filters[id]||0):(state.filters[id]||0);
  const viewWater=sampleTank?ecologyView(sampleTank).water:state.ecology?.water;
  const isFitted=(sampleTank?sampleTank.filterId:state.filterId)===id;
  const flowPercent=isFitted?(viewWater?.flowPercent??100):100;
  const subtitle=item.kind==='lamp'?`${item.watts} W · ${num(item.kelvin)} K`:item.kind==='substrate'?'Bịch 1 kg':(studio&&furnitureSize(item))||item.latin||(item.action==='buyFood'?'Thức ăn cá':groupNames[item.kind]);
  const sourceBreeding=sampleTank?ecologyView(sampleTank).breeding:state.ecology?.breeding;
  const groupSex=sourceBreeding?.adults?.find(a=>a.speciesId===id);
  const sex=chosenSex||$('#buy-sex')?.value||(groupSex?.female&&!groupSex.male?'female':'male');
  const count=sample?sampleRoom(sampleId).tank.fish.filter(key=>key===id).length:fishTotal(id);
  const label=item.kind==='fish'?`${count} con ${sample?'ở hồ mẫu':'trong hồ'}`:sample?groupNames[item.kind]:owned||groupNames[item.kind];
  const placedFurniture=studio&&['stand','tank'].includes(item.kind)&&owned;
  const staging=studio&&['stand','tank'].includes(item.kind)&&state.inventory[id]>0;
  const placeAction=neighborhoodSale?'':placedFurniture?`<button class="small-button" data-act="studio-move" data-id="${id}">Dời ${groupNames[item.kind].toLocaleLowerCase('vi')}</button>`:
    staging?`<button class="small-button" data-act="studio-setup" data-id="${id}">Đặt vào phòng</button>`:'';
  const addMedia=state.filterId===id && matrix<item.mediaSlots && !sampleId ? '<button class="small-button" data-act="buy" data-id="matrix">Thêm Matrix</button>':'';
  const fittings=item.kind==='filter'?`<div class="matrix-spec"><span>${demonstrate?'Xem thử':'Ngăn lọc'} · ${demonstrate?1:matrix} / ${item.mediaSlots} phần Matrix</span>${matrix?'':`<button class="small-button" data-act="preview-matrix" data-id="${id}" data-value="${demonstrate?'0':'1'}">${demonstrate?'Xem ngăn trống':'Xem thử có Matrix'}</button>`}${addMedia}</div><p class="water-hint">${waterRoute[id]}</p><div id="specimen-pump" data-running="${Math.max(1,flowPercent||100)}">${specimenFlowButton(flowPercent)}</div>`:'';
  modal('inspect',`<div class="viewer-stage ${item.color}"><div id="specimen"></div>${studio?'':`<span class="model-tag">${icon('Box',14)} MÔ HÌNH 3D</span>`}<span class="viewer-hint">${icon('Hand',14)} Kéo để xoay 360°</span></div>
    <div class="viewer-details"><div class="viewer-title-row"><div><h2 id="dialog-title">${item.name}</h2><em>${subtitle}</em></div><span class="qty">${label}</span></div><p>${item.description}</p>${sexSelect(id,sex,'inspect-sex')}${socialNote(id)}${fittings}${samples[sampleId]?`<button class="inline-action back-to-sample" data-act="sample" data-id="${sampleId}">‹ Về hồ mẫu</button>`:''}
    ${item.kind==='lamp'?`<button class="small-button try-lamp" data-act="try-lamp" data-id="${id}">Thử đèn trên hồ mẫu</button>`:''}${standFitDetails(item)}
    ${placeAction}<div class="spec-controls">${n>=0&&group.length>1?`<div class="spec-page"><button class="small-button" aria-label="Mẫu trước" data-act="inspect" data-id="${neighbor(-1)}">‹</button><span>${n+1} / ${group.length}</span><button class="small-button" aria-label="Mẫu kế" data-act="inspect" data-id="${neighbor(1)}">›</button></div>`:'<span></span>'}
    <button class="small-button" data-act="${canBuy?'buy':'close'}" data-id="${id}">${canBuy?`Mua · ${money(item.price)}`:'Đóng'}</button></div></div>`,'viewer-modal');
  dialog.dataset.backTo=sampleId||'';dialog.dataset.inspected=id;
  viewer=mountItemViewer($('#specimen'),item,{matrixCount:demonstrate?1:matrix,flowPercent,sex,withStand:!studio,
    blackFilm:studio?state.tanks[id]?.blackFilm:0});
  if(item.kind==='filter')previewWaterSound(id,flowPercent);
}
function standFitDetails(item){
  if(!studio)return '';
  if(item.kind==='tank'){
    const count=studioStands.filter(stand=>standSupportsTank(stand.id,item.id)).length;
    return `<button class="small-button" data-act="studio-fitting-stands" data-id="${item.id}">Tìm kệ vừa hồ · ${count} mẫu</button>`;
  }
  if(item.kind!=='stand')return '';
  const deck=standDeck(item.id);
  const matching=catalogTanks.filter(tank=>standSupportsTank(item.id,tank.id));
  return `${deck.height?`<p class="furniture-size">Cao ${deck.height} cm · Tải mô phỏng ${deck.maxLoad} kg</p>`:''}
    <details class="stand-fit-details"><summary>Hồ phù hợp · ${matching.length} mẫu</summary>
    <ul>${matching.map(({name})=>`<li>${name}</li>`).join('')}</ul></details>`;
}
function fishPurchaseNote(item) {
  if(item.kind!=='fish'||!state.hasTank)return '';
  const water=state.ecology?.water, notes=[];
  if(state.ecology?.minerals)notes.push(communityAdvice(communityPlan(state.activeTankId,[...state.fish,item.id])));
  if(!state.filterId)notes.push('Hồ chưa lắp lọc. Chất thải sẽ tích tụ khi thả cá.');
  else if(!water?.pumpOn)notes.push('Bơm đang tắt. Bật lại để nước có thể đi qua lọc.');
  else if(water.oxygen<40||Math.max(water.ammonia,water.nitrite)>=40||state.ecology?.minerals?.ammoniaRisk>=50)notes.push('Nước đang gây căng thẳng cho cá. Kiểm tra oxy, amoniac và nitrit trước khi thả thêm.');
  else if(water.maturity<40)notes.push('Lọc còn mới. Thả cá từ từ và theo dõi amoniac, nitrit trong hồ.');
  const target=schoolTarget(item.id), count=state.fish.filter(id=>id===item.id).length;
  if(target&&count<target)notes.push(`Đàn trong hồ hiện có ${count} con cùng loài. Từ ${target} con, chúng sẽ bơi theo nhóm.`);
  return notes.length?`<p class="fish-purchase-note">${notes.join(' ')}</p>`:'';
}
function renderBuyDialog(id,open=true) {
  const item=items[id];if(!item)return;
  if(studio){
    if(neighborhoodSale)neighborhoodItem=id;
    const furniture=['tank','stand'].includes(item.kind);
    const issue=game.purchaseIssue(id)||(neighborhoodSale&&furniture&&shopCart.has(id)?'Mẫu này đã có trong giỏ.':'');
    const art=hasSupplyIcon(item)?`<div class="purchase-pic model-art">${supplyArt(item)}</div>`:`<button class="purchase-pic model-art ${item.color}" data-act="inspect" data-id="${id}"><img src="${img(id)}" alt=""><span class="viewer-hint">${icon('Orbit',15)} Xem 360°</span></button>`;
    const quantity=furniture?'':`<label class="studio-quantity">${item.kind==='substrate'?`Số bịch ${item.kg??1} kg`:'Số lượng'} <input id="studio-buy-count" type="number" inputmode="numeric" min="1" step="1" value="1"></label>`;
    const note=neighborhoodSale?'Thanh toán với chủ tiệm ở cuối lối đi.':
      item.action==='buyFood'?'Mua xong, mở gói từ kho hoặc từ nút Cho ăn của hồ.':'Mua vào kho. Bạn chọn hồ và vị trí khi bố trí.';
    const contents=art+`<div class="purchase-copy"><h2 id="dialog-title">${item.name}</h2><p>${item.description}</p>${socialNote(id)}${quantity}
      <div class="purchase-price"><span>Thành tiền</span><b id="studio-total">${money(item.price)}</b></div>
      <p>${issue?esc(issue):note}</p><p class="form-error" role="alert"></p>
      <button class="primary full" data-act="${neighborhoodSale?'counter-add':'confirm-buy'}" data-id="${id}" ${issue?'disabled':''}>${icon('ShoppingBag',17)} ${neighborhoodSale?'Thêm vào giỏ':'Mua vào kho'}</button></div>`;
    if(open){modal('buy',contents,'purchase-modal');dialog.dataset.id=id;}
    else {const shell=$('.modal-shell',dialog);if(shell)shell.innerHTML=btn('close','X','Đóng','modal-close')+contents;}
    return;
  }
  const target=state.activeTankId||'', filter=state.filterId||'';
  if(!open && item.kind!=='tank' && (target!==dialog.dataset.targetTank || (item.kind==='media'&&filter!==dialog.dataset.targetFilter))){
    dialog.close();showToast('Hồ hoặc bộ lọc vừa thay đổi. Hãy chọn lại vật phẩm.');return;
  }
  const group=state.ecology?.breeding?.adults?.find(a=>a.speciesId===id);
  const selected=(!open?$('#buy-sex')?.value:modalKind==='inspect'&&dialog.dataset.inspected===id?$('#inspect-sex')?.value:null)||(group?.male&&!group.female?'female':'male');
  const quarantine=item.kind==='fish'&&!open&&$('#buy-quarantine')?.checked===true;
  const station=state.ecology?.welfare;
  const routeChoice=item.kind==='fish'&&station?.hasQuarantine?`<label class="quarantine-choice"><input id="buy-quarantine" type="checkbox" ${quarantine?'checked':''} ${station.quarantine&&!quarantine?'disabled':''}>${station.quarantine?'Bể cách ly đang có cá':'Đưa cá mới vào bể cách ly riêng'}</label>`:'';
  const price=item.price, issue=game.purchaseIssue(id,quarantine);
  const risks=item.kind==='fish'&&target&&!quarantine?game.stockingRisks(id,target):[];
  let action=`<button class="primary full" data-act="confirm-buy" data-id="${id}" ${issue?'disabled':''}>${icon('ShoppingBag',17)} ${risks.length?'Mua và nuôi chung':'Xác nhận mua'}</button>`;
  if(item.kind!=='tank'&&!state.hasTank)action='<button class="primary full" data-act="buy" data-id="tank">Xem hồ đầu tiên</button>';
  else if(issue.startsWith('Cần thêm'))action=`<button class="primary full" data-act="deposit">${icon('Plus',16)} Ghi tiết kiệm</button>`;
  else if(item.kind==='media'&&!filter)action='<button class="primary full" data-act="buy" data-id="internal">Xem lọc chìm</button>';
  const destination=item.kind==='tank'?'':`<div class="purchase-balance"><span>${item.kind==='media'?'Lắp vào':'Thêm vào hồ'}</span><b>${item.kind==='media'&&filter?items[filter].name+' · ':''}${target?items[target].name:'Chưa có hồ'}</b></div>`;
  const contents=`<button class="purchase-pic model-art item-${item.kind} ${item.color}" data-act="inspect" data-id="${id}" aria-label="Xem ${item.name} 360°"><img src="${img(id)}" alt=""><span class="viewer-hint">${icon('Orbit',15)} Xem 360°</span></button>
    <div class="purchase-copy"><h2 id="dialog-title">${item.name}</h2><p>${item.description}</p>${destination}${routeChoice}${sexSelect(id,selected,'buy-sex')}${riskBox(risks)}${quarantine?'<p>Con cá sẽ ở bể riêng. Kiểm tra đàn và nước của hồ chính trước khi cho nhập đàn.</p>':fishPurchaseNote(item)}${item.kind==='fish'?shopFishInfo(item.id,target,state.ecology?.upkeep?.temperature??22):''}
    ${item.kind==='lamp'&&target?'<p>Đèn sẽ được lắp ngay. Bạn có thể đổi lại đèn cũ trong mục Đèn hồ.</p>':''}<div class="purchase-price"><span>Giá mua</span><b>${money(price)}</b></div>
    <div class="purchase-balance"><span>Còn trong quỹ</span><b>${money(state.balance)}</b></div>
    ${!issue?`<div class="purchase-balance"><span>Còn lại sau khi mua</span><b>${money(state.balance-price)}</b></div>`:''}
    ${issue?`<p class="purchase-issue">${esc(issue)}</p>`:''}<p class="form-error" role="alert"></p>${action}</div>`;
  dialog.dataset.buyRisks=JSON.stringify(risks);
  if(open){modal('buy',contents,'purchase-modal');Object.assign(dialog.dataset,{id,targetTank:target,targetFilter:filter});}
  else {const shell=$('.modal-shell',dialog);if(shell)shell.innerHTML=btn('close','X','Đóng','modal-close')+contents;}
}
function parseAmount(text) {
  const value=text.trim();
  if(!/^(?:\d+|\d{1,3}(?:[. ,]\d{3})+)$/.test(value))return NaN;
  return Number(value.replace(/[. ,]/g,''));
}
function previewDeposit() {
  const field=$('#amount'), amount=parseAmount(field.value);
  let issue='';
  if(state.clockBehind)issue='Hãy kiểm tra ngày giờ trên máy.';
  else if(amount>state.remainingToday)issue=`Game nhận tối đa ${money(limits.dailyDeposit)} mỗi ngày. Hôm nay còn ${money(state.remainingToday)}.`;
  else if(field.value&&(!Number.isSafeInteger(amount)||amount<=0))issue='Hãy nhập số đồng nguyên lớn hơn 0.';
  const add=!issue&&Number.isSafeInteger(amount)?amount:0;
  const total=state.todaySaved+add;
  const review=add>0&&total>limits.reviewDailyDeposit;
  const check=$('#counted-today');
  check.disabled=!review;
  check.required=review;
  $('#deposit-check').hidden=!review;
  if(!review)check.value='';
  const matches=!review||parseAmount(check.value)===total;
  $('#preview-balance').textContent=money(state.balance+add);
  $('#saved-today').textContent=money(state.todaySaved);
  $('#deposit-form button[type="submit"]').disabled=Boolean(issue)||!add||!matches;
  for(const b of document.querySelectorAll('.presets button')){
    b.disabled=Number(b.dataset.value)>state.remainingToday;
    b.classList.toggle('chosen',Number(b.dataset.value)===amount);
  }
  if(review&&check.value&&!matches)issue='Số vừa đếm chưa khớp tổng các khoản hôm nay. Hãy kiểm tra lại cả hai ô.';
  formError(issue);
}
const coarsePointer=window.matchMedia('(any-pointer: coarse)');
const roomHasTouch=()=>!!window.AquaSaveAndroid||navigator.maxTouchPoints>0||coarsePointer.matches;
if(studio){
  const updateTouchControls=()=>document.documentElement.classList.toggle('room-touch',roomHasTouch());
  updateTouchControls();
  coarsePointer.addEventListener?.('change',updateTouchControls);
}
const webRoom=roomPresentation(document,window.screen,window.matchMedia.bind(window),roomHasTouch);
let presentingRoom=false;
const roomCarePanels=new Set(['studio-feed','studio-water','studio-weather','studio-tank-film']);
const toolsForTank={
  'studio-siphon':showSiphon,'studio-sand-tools':showSandTools,'studio-filter-tools':showFilterTools
};
function returnFromToolBuy(){
  if(!toolBuyReturn)return false;
  const {kind,draft}=toolBuyReturn;toolBuyReturn=null;
  toolsForTank[kind](draft);return true;
}
function syncRoomPresentation(){
  if(!studio)return;
  const native=window.AquaSaveAndroid;
  const editor=dialog.open&&dialog.classList.contains('setup-workspace');
  const present=immersive||(editor&&roomHasTouch());
  if(present===presentingRoom)return;
  presentingRoom=present;
  if(native?.setRoomImmersive)native.setRoomImmersive(present);
  else if(present)void webRoom.enter();
  else webRoom.exit();
}
function setVisit(enter,updateHistory=true){
  if(enter&&weatherLocked)return;
  const frame=$('#tank-frame');if(!frame||enter===immersive)return;
  immersive=enter;
  clearRoomItem();
  for(const lens of frame.querySelectorAll('.room-lens[open]'))lens.open=false;
  frame.classList.toggle('immersive',enter);
  document.body.classList.toggle('in-tank',enter);
  document.body.classList.toggle('room-entered',enter);
  if(enter){
    roomStockFilter='all';shoppingInRoom=false;syncVisitTarget();
    if(updateHistory&&!history.state?.thuyCanhRoom)history.pushState({thuyCanhRoom:true},'',location.href);
    $('.room-leave',frame)?.focus({preventScroll:true});
  }else{
    shoppingInRoom=false;
    aquarium?.stopMovement?.();
    if(homeDetailsPending&&$('#studio-below'))refreshHomeDetails();
    if(updateHistory&&history.state?.thuyCanhRoom)history.back();
    $('.enter-room-control',frame)?.focus({preventScroll:true});
  }
  syncRoomPresentation();
}
function backInRoom(){
  const lens=document.querySelector('.room-lens[open]');
  if(lens){lens.open=false;lens.querySelector('summary')?.focus({preventScroll:true});return true;}
  if(studio&&dialog.open){
    if(neighborhoodSale){
      if(actionBusy&&modalKind==='neighborhood-counter')return true;
      if(modalKind==='inspect'&&neighborhoodItem){renderBuyDialog(neighborhoodItem);return true;}
      if(modalKind==='counter-furniture')openCheckout();
      else if(neighborhoodSale==='counter'&&counterKind)openCounterFurniture(counterKind);
      else dialog.close();
      return true;
    }
    if(modalKind==='buy'&&returnFromToolBuy())return true;
    if(modalKind==='studio-setup'&&['studio-sand-tools','studio-filter-tools','tank-tools'].includes(dialog.dataset.setupSource)){
      setup.dispose();returnFromSetup(dialog.dataset.setupSource);return true;
    }
    if(modalKind==='tank-tools'&&tankToolSource==='room-care'){tankToolSource='';openRoomCare();return true;}
    if(tankToolSource==='tank-tools'&&(roomCarePanels.has(modalKind)||Object.hasOwn(toolsForTank,modalKind))){
      tankToolSource='';showTankTools();return true;
    }
  }
  if(!studio||!immersive)return false;
  if(!dialog.open&&$('.room-picked:not([hidden])')){clearRoomItem();return true;}
  if(!dialog.open){setVisit(false);return true;}
  if(modalKind==='room-shop'){
    if(roomShopReturn==='feed'){shoppingInRoom=false;showStudioFeed();}
    else openRoomStock();
    return true;
  }
  if(shoppingInRoom&&['buy','inspect'].includes(modalKind)){openRoomShop();return true;}
  if(roomCarePanels.has(modalKind)){openRoomCare();return true;}
  if(modalKind==='studio-setup'){setup.dispose();returnFromSetup(dialog.dataset.setupSource);return true;}
  shoppingInRoom=false;dialog.close();return true;
}
if(studio){
  document.addEventListener('pointerdown',event=>{
    const current=event.target.closest?.('.room-lens');
    for(const lens of document.querySelectorAll('.room-lens[open]'))if(lens!==current)lens.open=false;
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&document.querySelector('.room-lens[open],.room-picked:not([hidden])')){
      event.preventDefault();event.stopImmediatePropagation();backInRoom();
    }
  },true);
  window.thuyCanhBack=backInRoom;
  window.addEventListener('popstate',()=>{
    if(immersive&&!history.state?.thuyCanhRoom){
      if((dialog.open||$('.room-picked:not([hidden])'))&&currentRoute()==='ho-ca'){
        history.pushState({thuyCanhRoom:true},'',location.href);backInRoom();
      }else setVisit(false,false);
    }else if(!immersive&&history.state?.thuyCanhRoom&&currentRoute()==='ho-ca')setVisit(true,false);
  });
}
function toggleExpand() {
  if(studio){setVisit(!immersive);return;}
  const frame=$('#tank-frame');if(!frame)return;
  immersive=!immersive;
  frame.classList.toggle('immersive',immersive);
  document.body.classList.toggle('in-tank',immersive);
  const control=$('[data-act="expand"]',frame);
  control.innerHTML=icon(immersive?'X':'Maximize',17);
  control.setAttribute('aria-label',studio?(immersive?'Thu gọn phòng':'Toàn màn hình'):(immersive?'Thu gọn hồ cá':'Mở rộng hồ cá'));
  control.title=control.getAttribute('aria-label');
  control.focus({preventScroll:true});
}
async function feedOwned(room) {
  await game.feed(undefined,room,carePreferencesFor(room,false).portion);
  aquarium?.feed();playBubbles();
  showToast(state.ecology?.husbandry?.canSkim?'Đã rải thức ăn. Còn hạt thừa trong hồ.':'Đã cho đàn cá ăn.');
}
function fitSampleLamp(tank,id) {
  if(id&&!Object.hasOwn(tank.lighting?.owned||{},id))buyLamp(tank,id);
  else if(tank.lighting)equipLamp(tank,id);
}
async function handleLampControl(control) {
  const panel=control.closest('.life-panel'),id=panel.dataset.lifeTank,demo=panel.dataset.lifeDemo==='true';
  const from=control.closest('.lamp-controls').dataset.mounted||null;
  const setting=control.matches('select')?'equip':control.dataset.setting;
  const value=setting==='equip'?control.value||null:setting==='level'?Number(control.dataset.option):control.dataset.option;
  if(!demo){await game.changeLamp(setting,value,id,from);return;}
  if(modalKind!=='demo'||dialog.dataset.sample!==id)return;
  const tank=sampleRoom(id).tank;
  if((tank.lighting?.active||null)!==from)return;
  if(setting==='equip')fitSampleLamp(tank,value);
  else if(setting==='level')setLampLevel(tank,value);
  else setLampMode(tank,value);
  showDemo(id);
}
async function handleLifeControl(button) {
  const panel=button.closest('.life-panel');
  const id=panel.dataset.lifeTank, demo=panel.dataset.lifeDemo==='true';
  if(demo?(modalKind!=='demo'||dialog.dataset.sample!==id):state.activeTankId!==id)return;
  const {value:action,option}=button.dataset, prefs=carePreferencesFor(id,demo);
  if(action==='see'){
    if(studio&&!demo){location.hash='ho-ca';return;}
    $(demo?'#demo-aquarium':'#tank-stage')?.scrollIntoView({block:'center'});return;
  }
  if(action==='tab'||action==='portion'){
    prefs[action]=option;updateLifePanel(id,demo);return;
  }
  if(demo){
    const room=sampleRoom(id), tank=room.tank;
    if(action==='serve')return playSample('feed');
    if(action==='light')setLightHours(tank,Number(option));
    else if(action==='skim')skimLeftovers(tank);
    else if(action==='pair')pairLivebearers(tank,option,room.now);
    else if(action==='cover'&&id==='tank_long'){
      if(tank.plants.length===1 && room.denseGarden){
        tank.plants=room.denseGarden.plants;
        tank.garden.patches=room.denseGarden.patches;
        room.denseGarden=null;
      }else{
        room.denseGarden={plants:tank.plants,patches:tank.garden.patches};
        tank.plants=['anubias'];
        tank.garden.patches=tank.garden.patches.filter(p=>p.id==='anubias');
      }
    }
    else if(action==='net')setNursery(tank,option==='on',room.now);
    else if(action==='release'){recruitLivebearers(tank,room.now);armTankHunt(tank,room.now);}
    else if(action==='jump'){
      const brood=ecologyView(tank).breeding;
      const target=brood.stage==='pregnant'?brood.dueAt:brood.stage==='fry'?brood.readyAt:0;
      if(target>room.now){room.hours+=(target-room.now)/3600000;room.now=target;advanceTankEcology(tank,target);}
    }
    showDemo(id);return;
  }
  if(action==='serve')await feedOwned(id);
  else if(action==='light')await game.setLight(Number(option),id);
  else if(action==='skim')await game.removeLeftovers(id);
  else if(action==='pair')await game.startBreeding(option,id);
  else if(action==='net')await game.setNursery(option==='on',id);
  else if(action==='release')await game.releaseFry(id);
}
async function perform(fn) {
  if(studio&&!localWeather.view().ready){refreshRoomWeather();return;}
  if(actionBusy)return;
  actionBusy=true;
  try{await fn();}catch(e){if(dialog.open)formError(e.message);else showToast(e.message,true);}finally{actionBusy=false;}
}
document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-act]');if(!button||button.disabled)return;
  const {act,id,value}=button.dataset;
  if(studio&&!localWeather.view().ready){refreshRoomWeather();return;}
  if(studio&&act.startsWith('studio-')){
    if(['studio-water-add','studio-feed','studio-tank-film','studio-siphon','studio-sand-tools','studio-filter-tools','studio-tank-tools'].includes(act))
      tankToolSource=modalKind==='tank-tools'?'tank-tools':act==='studio-tank-tools'&&modalKind==='room-care'?'room-care':'';
    if(act==='studio-funds')modal('funds',modalHeading('Wallet','Ví phòng nuôi',`<strong>${money(state.balance)}</strong><br>Ví luôn đầy để bạn thử mọi cách bố trí và nuôi cá.`));
    if(act==='studio-menu')modal('menu',studioControls(soundOn,volume,img('goldfish')));
    if(act==='studio-jump')jumpStudioCare(value);
    if(act==='studio-group'){studioGroup=id;renderStudioCare();}
    if(act==='studio-room-care'){openRoomCare();return;}
    if(act==='studio-tank-tools'){showTankTools();return;}
    if(Object.hasOwn(toolsForTank,act)){toolsForTank[act]();return;}
    if(act==='studio-filter-care'){
      const draft=readFilterDraft($('#studio-filter-form')),{tank,filter}=draft;
      await perform(async()=>{
        if(value==='rinse')await game.rinseFilter(tank,filter);
        else await game.setPump(value==='on',tank,filter);
        showFilterTools(draft);
      });
      return;
    }
    if(act==='studio-water-add'){showWaterPour();return;}
    if(act==='studio-weather'){showRoomWeather();return;}
    if(act==='studio-tank-film'){showTankFilm();return;}
    if(act==='studio-film-toggle'){
      await perform(()=>game.setTankFilm(dialog.dataset.filmTank,id,button.getAttribute('aria-pressed')!=='true'));
      return;
    }
    if(act==='studio-exterior'){localWeather.chooseExterior(id);return;}
    if(act==='studio-weather-locate'){void localWeather.locate();return;}
    if(act==='studio-weather-refresh'){void localWeather.refresh(true);return;}
    if(act==='studio-workshop-action'){
      const tank=state.tanks[state.activeTankId];
      const setting=id==='setEmergent'?{key:value,enabled:tank.garden.patches.find(p=>p.key===value)?.bed?.placement!=='emergent'}:
        ['setCo2','switchSupplyPower','prepareMeat'].includes(id)?value==='true':value;
      await perform(async()=>{await game.habitat(id,setting,tank.id);if(modalKind==='studio-feed')showStudioFeed();});return;
    }
    if(act==='studio-room-exit'){setVisit(false);return;}
    if(act==='studio-clear-item'){clearRoomItem();return;}
    if(act==='studio-zoom-lock'){roomLens.toggleLock();showRoomZoom(roomLens);return;}
    if(act==='studio-zoom-reset'){chooseRoomZoom(1);return;}
    if(act==='studio-light-now'){
      const light=state.ecology?.lighting, fixture=button.dataset.fixture, tank=button.dataset.tank;
      if(tank===state.activeTankId&&fixture&&fixture===light?.active){
        await perform(()=>game.changeLamp('mode',light.lit?'off':'on',tank,fixture));
      }
      return;
    }
    if(act==='studio-room-shop'){roomShopReturn='stock';roomShopFilter=state.hasTank?'hardscape':'furniture';openRoomShop();return;}
    if(act==='studio-shop-tab'){roomShopFilter=id;openRoomShop();return;}
    if(act==='studio-edit-stock'){setup.dispose();openRoomStock();return;}
    if(act==='studio-back-stock'){backInRoom();return;}
    if(act==='studio-room-stock-tab'){inventoryTab=id;roomStockFilter='all';openRoomStock();return;}
    if(act==='studio-room-stock-filter'){roomStockFilter=id;openRoomStock();return;}
    if(act==='studio-room-stock'){if(!immersive)setVisit(true);roomStockFilter='all';inventoryTab=Object.values(state.inventory||{}).some(Boolean)?'stored':Object.keys(state.stands||{}).length||state.hasTank?'placed':'stored';openRoomStock();}
    if(act==='studio-inventory-tab'){inventoryTab=id;if(modalKind==='room-stock')openRoomStock();else renderStudioInventory();}
    if(act==='studio-tank-shop')shopCategory('tank');
    if(act==='studio-stand-shop')shopCategory('stand');
    if(act==='studio-fitting-stands'){
      if(neighborhoodSale==='counter'){roomStandFitTank=id;openCounterFurniture('stand');}
      else if(shoppingInRoom){roomStandFitTank=id;roomShopFilter='stand';openRoomShop();}
      else shopCategory('stand',id);
      return;
    }
    if(act==='studio-furniture-shop')shopCategory('furniture');
    if(act==='studio-fish-shop')shopCategory('fish');
    if(act==='studio-food-shop'){
      if(immersive){roomShopReturn='feed';roomShopFilter='food';openRoomShop();}
      else shopCategory('food');
      return;
    }
    if(act==='studio-setup'||act==='studio-move'){
      if(act==='studio-setup'&&id===siphonItem.id){tankToolSource='';showSiphon();return;}
      if(act==='studio-setup'&&id==='matrix'&&state.filterId){tankToolSource='';showFilterTools();return;}
      const source=['studio-sand-tools','studio-filter-tools','tank-tools'].includes(modalKind)?modalKind:
        modalKind==='room-stock'?'stock':modalKind==='studio-feed'?'feed':'room';
      setup.open(id,act==='studio-move',button.dataset.key||id,source);
    }
    if(act==='studio-commit')await perform(()=>setup.commit());
    if(act==='studio-recover')await perform(()=>setup.recover(button.dataset.key||id));
    if(act==='studio-feed')showStudioFeed();
    return;
  }
  if(act==='deposit')showDeposit();
  if(act==='goal')showGoal();
  if(act==='reconcile')showReconcile();
  if(act==='inspect')showInspect(id);
  if(act==='demo'){sampleRooms.clear();emptySamples.clear();showingEmpty.clear();for(const k of carePreferences.keys())if(!k.startsWith('owned-'))carePreferences.delete(k);showDemo();}
  if(act==='demo-empty'&&modalKind==='demo'){
    const key=dialog.dataset.sample;
    if(showingEmpty.has(key))showingEmpty.delete(key);else showingEmpty.add(key);
    showDemo(key);
  }
  if(act==='demo-care')await perform(()=>playSample(value));
  if(act==='sample')showDemo(id);
  if(act==='demo-water')await perform(()=>changeSampleWater(value));
  if(act==='handbook')showHandbook();
  if(act==='specimen-flow'){
    const controls=$('#specimen-pump'), flow=value==='on'?Number(controls.dataset.running):0;
    viewer?.setFlowPercent(flow);previewWaterSound(previewSound?.filterId,flow);
    controls.innerHTML=specimenFlowButton(flow);
  }
  if(act==='preview-matrix')showInspect(id,value==='1');
  if(act==='buy'){
    if(studio&&Object.hasOwn(toolsForTank,modalKind))toolBuyReturn={kind:modalKind,
      draft:modalKind==='studio-filter-tools'?readFilterDraft($('#studio-filter-form')):null};
    renderBuyDialog(id);
  }
  if(act==='close'){if(!backInRoom())dialog.close();}
  if(act==='preset'){$('#amount').value=num(Number(value));previewDeposit();$('#amount').focus();}
  if(act==='expand')toggleExpand();
  if(act==='zoom-in')aquarium?.zoom(1);
  if(act==='zoom-out')aquarium?.zoom(-1);
  if(act==='reset'){
    aquarium?.resetView();
    const lens=button.closest('.room-lens');if(lens)lens.open=false;
  }
  if(act==='sound')await perform(async()=>{await changeSound(!soundOn);if(!studio||modalKind!=='menu')showToast(soundOn?'Đã bật âm thanh hồ cá.':'Đã tắt âm thanh hồ cá.');});
  if(act==='habitat')await perform(()=>handleHabitat(button));
  if(act==='open-supplies'){
    if(studio){shopCategory('supply');return;}
    carePreferencesFor(state.activeTankId,false).habitatTab='fish';
    carePreferencesFor(state.activeTankId,false).habitatOpen=true;
    location.hash='ho-ca';
    requestAnimationFrame(()=>document.querySelector('.habitat-panel')?.scrollIntoView({block:'start'}));
  }
  if(act==='water-care')await perform(async()=>{
    const room=button.dataset.tank, filter=button.dataset.filter;
    if(value==='water-change'){await game.changeWater(room);showToast('Đã thay 25% nước bằng nước đã khử clo, cùng nhiệt độ.');}
    else if(value==='prime'){await game.primeCycle(room);showToast('Đã thêm nguồn amoniac để nuôi vi sinh trong hồ trống.');}
    else if(value==='rinse'){await game.rinseFilter(room,filter);showToast('Đã giũ mút lọc trong nước hồ và giữ lại vật liệu vi sinh.');}
    else {await game.setPump(value==='pump-on',room,filter);showToast(value==='pump-on'?'Đã bật bơm.':'Đã tắt bơm.');}
  });
  if(act==='move-fish')showMove();
  if(act==='clean-tank')await perform(async()=>{await game.cleanTank(value,state.activeTankId);showToast(value==='algae'?'Đã cạo rêu trên kính.':'Đã hút cặn dưới đáy hồ.');});
  if(act==='life')await perform(()=>handleLifeControl(button));
  if(act==='lamp-control')await perform(()=>handleLampControl(button));
  if(act==='shop-lamps'){shopQuery='';storeFilter='lamp';if(currentRoute()==='cua-hang')renderShop();else location.hash='cua-hang';}
  if(act==='try-lamp'&&items[id]?.kind==='lamp'){
    const room=samples[dialog.dataset.backTo]?dialog.dataset.backTo:'tank_long';
    fitSampleLamp(sampleRoom(room).tank,id);carePreferencesFor(room,true).tab='light';showDemo(room);
  }
  if(act==='feed')await perform(()=>feedOwned(state.activeTankId));
  if(act==='shop-filter'){storeFilter=id;renderShop();}
  if(act==='history-filter'){historyFilter=id;renderHistory();}
  if(act==='counter-open'&&immersive&&atCheckout){openCheckout();return;}
  if(act==='counter-furniture'&&modalKind==='neighborhood-counter'&&!actionBusy&&['tank','stand'].includes(id)){
    roomStandFitTank='';openCounterFurniture(id);return;
  }
  if(act==='counter-remove'&&modalKind==='neighborhood-counter'&&!actionBusy){
    shopCart.delete(id);syncCheckoutButton();openCheckout();return;
  }
  if(act==='counter-add'&&neighborhoodSale&&modalKind==='buy'){
    const count=Number($('#studio-buy-count')?.value??1),item=items[id];
    const quantity=(shopCart.get(id)??0)+count;
    const issue=game.purchaseIssue(id);
    if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(quantity*item.price))formError('Nhập số lượng nguyên dương hợp lệ.');
    else if(issue)formError(issue);
    else if(['tank','stand'].includes(item.kind)&&quantity!==1)formError('Chỉ có thể mua mỗi mẫu một chiếc.');
    else{
      shopCart.set(id,quantity);syncCheckoutButton();
      if(neighborhoodSale==='counter')openCheckout();
      else dialog.close();
      showToast(`Đã thêm ${item.name.toLocaleLowerCase('vi')} vào giỏ.`);
    }
    return;
  }
  if(act==='counter-pay'&&modalKind==='neighborhood-counter'){
    button.disabled=true;
    await perform(async()=>{
      await game.buyStockCart([...shopCart].map(([id,quantity])=>({id,quantity})));
      shopCart.clear();syncCheckoutButton();dialog.close();
      showToast('Đã thanh toán. Hàng đã được chuyển vào kho đồ.');
    });
    if(button.isConnected)button.disabled=false;
    return;
  }
  if(act==='confirm-buy')await perform(async()=>{
    if(studio){
      const count=Number($('#studio-buy-count')?.value??1);
      await game.buyStock(id,count);
      if(!returnFromToolBuy()){
        if(immersive&&worldZone==='shop'){dialog.close();}
        else if(immersive&&shoppingInRoom&&roomShopReturn==='feed'){shoppingInRoom=false;showStudioFeed();}
        else if(immersive){inventoryTab='stored';roomStockFilter='all';openRoomStock();}
        else dialog.close();
      }
      const item=items[id];
      showToast(`Đã thêm ${num(count)}${item.kind==='substrate'?' bịch ':' × '}${item.name.toLowerCase()} vào kho.`);return;
    }
    await game.buy(id,undefined,dialog.dataset.targetTank||null,dialog.dataset.targetFilter||null,dialog.dataset.buyRisks,$('#buy-sex')?.value,true,$('#buy-quarantine')?.checked===true);
    dialog.close();playBubbles();showToast(items[id].kind==='media'?'Đã đặt một phần Matrix vào ngăn lọc.':'Đã mua '+items[id].name.toLocaleLowerCase('vi')+'.');
  });
  if(act==='export')await perform(async()=>{
    const json=game.exportSave();
    if(window.AquaSaveAndroid?.exportBackup){window.AquaSaveAndroid.exportBackup(json);return;}
    const file=new Blob([json],{type:'application/json'}), url=URL.createObjectURL(file);
    const link=document.createElement('a');link.href=url;link.download=`${studio?'ThuyCanh':'AquaSave'}-${new Date().toISOString().slice(0,10)}.json`;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  });
  if(act==='import')$('#backup-input').click();
  if(act==='legacy')await perform(async()=>{
    const json=game.exportLegacySave();
    if(json)confirmRestore(json,'bản cũ trên máy');
  });
  if(act==='restore')await perform(async()=>{
    if(!recoveryJson)return;
    await game.importSave(recoveryJson);
    if(studio){
      const {report}=localWeather.view();
      if(report)await applyRoomWeather(report);
    }
    dialog.close();showToast('Đã nhập bản lưu.');
  });
});
document.addEventListener('input',e=>{
  if(studio&&e.target.matches('[data-room-zoom]')){chooseRoomZoom(e.target.valueAsNumber);return;}
  if(studio&&e.target.id==='studio-volume'){updateVolume(e.target.valueAsNumber);return;}
  if(e.target.id==='studio-buy-count'){const q=Number(e.target.value),item=items[dialog.dataset.id];$('#studio-total').textContent=Number.isSafeInteger(q)&&q>0&&Number.isSafeInteger(q*item.price)?money(q*item.price):'—';}
  if(e.target.id==='shop-search'){shopQuery=e.target.value;renderShopGrid();}
  if(e.target.id==='amount'||e.target.id==='counted-today')previewDeposit();
  if(e.target.id==='counted'){
    const amount=parseAmount(e.target.value);
    $('#adjust-preview').textContent=Number.isSafeInteger(amount)&&amount>=0?money(Math.max(0,state.balance-amount)):'—';
    formError('');
  }
});
function confirmRestore(json,title) {
  let info;
  try{info=JSON.parse(json);}catch{throw new Error('Tệp đã chọn không phải bản lưu AquaSave hợp lệ.');}
  if(info?.format!==(studio?'thuy-canh':'aqua-savings')||!(studio?[9,10]:[1,2,3,4,5,6,7,8,9]).includes(info.version))throw new Error('Tệp đã chọn không thuộc phiên bản ứng dụng này.');
  const legacy=info.version===1;
  const desc=legacy?
    `Chỉ nhập các khoản bỏ ống, tối đa ${money(limits.legacyDailyDeposit)} mỗi ngày. Bạn sẽ bắt đầu lại với hồ và vật phẩm chưa mua. Bản nhập sẽ thay thế tiến trình hiện tại.`:
    `Dữ liệu từ <b>${esc(title)}</b> sẽ thay thế quỹ và hồ hiện tại.`;
  recoveryJson=json;
  modal('restore',modalHeading('DatabaseBackup',legacy?'Chuyển các khoản bỏ ống cũ?':'Khôi phục hồ cá?',desc)+
  `<p class="form-error" role="alert"></p><div class="modal-actions"><button class="small-button" data-act="close">Hủy</button><button class="primary" data-act="restore">${legacy?'Chuyển khoản đã ghi':'Khôi phục bản lưu'}</button></div>`);
}
document.addEventListener('toggle',e=>{
  if(e.target.matches?.('.habitat-panel')&&e.target.isConnected){
    const {room,demo}=e.target.dataset;carePreferencesFor(room,demo==='true').habitatOpen=e.target.open;
  }
},true);
async function handleHabitat(button){
  const panel=button.closest('.habitat-panel'), id=panel.dataset.room, demo=panel.dataset.demo==='true';
  const action=button.dataset.action||button.dataset.habitatSetting;
  const value=button.dataset.habitatSetting?JSON.parse(button.value):button.dataset.choice===undefined?undefined:JSON.parse(button.dataset.choice);
  if(demo?(modalKind!=='demo'||dialog.dataset.sample!==id):state.activeTankId!==id)return;
  carePreferencesFor(id,demo).habitatOpen=true;
  if(demo){
    const room=sampleRoom(id);
    applyAdvancedCare(room.tank,action,value,room.now);
    if(['recruitEggs','isolateBag','releaseQuarantine'].includes(action))armTankHunt(room.tank,room.now);
    showDemo(id);
  }else {
    const supply=studio?supplyForCare(action,value):null;
    if(supply){if(state.inventory[supply.id])setup.open(supply.id);else renderBuyDialog(supply.id);return;}
    await game.habitat(action,value,id,undefined,button.dataset.bagStart?Number(button.dataset.bagStart):undefined);
  }
  showToast('Đã cập nhật '+(demo?'hồ mẫu.':'hồ của bạn.'));
}
document.addEventListener('change',e=>{
  if(e.target.form?.id==='studio-filter-form'){updateFilterDraft(e.target.form);return;}
  if(e.target.form?.id==='studio-siphon-form'){updateSiphon(e.target.form);return;}
  if(studio&&e.target.id==='studio-volume'){
    updateVolume(e.target.valueAsNumber);saveVolume();
    if(soundOn!==(volume>0))perform(()=>changeSound(volume>0));
    return;
  }
  if(studio&&e.target.id==='studio-category'){storeFilter=e.target.value;renderShopGrid();return;}
  if(e.target.id==='studio-stand-fit'){standFitTank=e.target.value;renderShopGrid();return;}
  if(e.target.id==='room-stand-fit'){
    roomStandFitTank=e.target.value;openRoomShop();$('#room-stand-fit')?.focus({preventScroll:true});return;
  }
  if(e.target.id==='counter-stand-fit'){
    roomStandFitTank=e.target.value;openCounterFurniture('stand');$('#counter-stand-fit')?.focus({preventScroll:true});return;
  }
  if(e.target.id==='buy-quarantine'){renderBuyDialog(dialog.dataset.id,false);return;}
  if(e.target.matches('[data-lamp-equip]')){perform(()=>handleLampControl(e.target));return;}
  if(e.target.id==='habitat-demo'){
    const id=dialog.dataset.sample,scenario=e.target.value;
    const base=sampleRoom(id);
    showingEmpty.delete(id);
    if(scenario==='original')sampleRooms.delete(id);
    else sampleRooms.set(id,{tank:scenarioTank(id,scenario,base.now,studio),now:base.now,hours:0,scenario});
    const prefs=carePreferencesFor(id,true);prefs.habitatOpen=scenario!=='original';prefs.habitatTab=({waterlab:'minerals',isolation:'welfare',feeding:'welfare',planting:'planting',garden:'plants'})[scenario]||'fish';
    showDemo(id);return;
  }
  if(e.target.matches('[data-habitat-tab]')){
    const panel=e.target.closest('.habitat-panel'),id=panel.dataset.room,demo=panel.dataset.demo==='true';
    const prefs=carePreferencesFor(id,demo);prefs.habitatTab=e.target.value;prefs.habitatOpen=true;
    if(demo)showDemo(id);else if(studio)renderStudioCare();else $('#ecology-panel').innerHTML=ecologyPanel();return;
  }
  if(e.target.matches('[data-habitat-setting]')){perform(()=>handleHabitat(e.target));return;}
  if(e.target.id==='move-room'||e.target.id==='move-species'){movePreview();return;}
  if(e.target.id==='inspect-sex'){showInspect(dialog.dataset.inspected,false,dialog.dataset.backTo,e.target.value);return;}
  if(e.target.id==='demo-filter'){setSampleFilter(e.target.value);return;}
  if(e.target.id==='room-stock-target'||e.target.id==='visit-select'){
    const next=e.target.value,fromStock=e.target.id==='room-stock-target';
    perform(async()=>{await game.selectTank(next);if(fromStock&&dialog.open&&modalKind==='room-stock')openRoomStock();});return;
  }
  if(e.target.id==='room-select') {perform(async()=>{try{await game.selectTank(e.target.value);}finally{if(e.target.isConnected)e.target.value=state.activeTankId;}});return;}
  if(e.target.id==='filter-select'){perform(async()=>{try{await game.installFilter(e.target.value,state.activeTankId);}finally{if(e.target.isConnected)e.target.value=state.filterId;}});return;}
  if(e.target.id!=='backup-input'||!e.target.files.length)return;
  const file=e.target.files[0];e.target.value='';
  perform(async()=>{
    if(file.size>20000000)throw new Error('Tệp vượt quá dung lượng bản lưu cho phép.');
    confirmRestore(await file.text(),file.name);
  });
});
document.addEventListener('submit',e=>{
  if(e.target.id==='studio-filter-form'){
    e.preventDefault();
    const form=e.target,{tank,filter}=form.dataset;
    void perform(async()=>{
      await game.setFilterChambers(tank,filter,draftChambers(form),draftChambers(form,true));
      showFilterTools();showToast('Đã lưu ngăn lọc.');
    });
    return;
  }
  if(e.target.id==='studio-siphon-form'){
    e.preventDefault();
    const {tank}=e.target.dataset,percent=Number(e.target.elements.percent.value);
    void perform(async()=>{await game.siphon(tank,percent);showSiphon();showToast('Đã hút cặn và rút nước khỏi hồ.');});
    return;
  }
  if(e.target.id==='studio-water-pour'){
    e.preventDefault();
    const form=e.target,room=form.dataset.room;
    const litres=readPourLitres(form.elements.litres),source=form.elements.source?.value??'ro';
    perform(async()=>{
      await game.habitat('addWaterLitres',{litres,source},room);
      const pour=state.tanks[room].ecology.upkeep.lastPour;
      if(tankToolSource==='tank-tools'){tankToolSource='';showTankTools();}
      else dialog.close();
      showToast('Đã châm '+litresLabel(pour.litres)+(pour.spilled>0?' · Tràn '+litresLabel(pour.spilled):'')+'.');
    });
    return;
  }
  if(studio&&e.target.matches('[data-workshop]')){
    e.preventDefault();
    const form=e.target,fields=new FormData(form),action=form.dataset.workshop;
    let value=fields.get('value');
    if(action==='setPumpSpec')value={type:fields.get('type'),turnover:Number(fields.get('turnover')),speed:Number(fields.get('speed'))};
    if(action==='setPipePart')value={mm:Number(fields.get('mm')),part:fields.get('part'),open:Number(fields.get('open'))};
    if(action==='setChiller'||action==='setHeater')value=value==='off'?null:Number(value);
    const draft=modalKind==='studio-filter-tools'?readFilterDraft($('#studio-filter-form')):null;
    perform(async()=>{
      if(draft&&state.tanks[draft.tank]?.filterId!==draft.filter)throw new Error('Bộ lọc đang lắp đã thay đổi.');
      await game.habitat(action,value,draft?.tank??state.activeTankId);
      if(draft){showFilterTools(draft);showToast('Đã lưu cài đặt bộ lọc.');}
    });
    return;
  }
  e.preventDefault();
  if(e.target.id==='studio-meal-form')perform(async()=>{
    const count=Number(e.target.elements.scoops.value),room=e.target.dataset.room;
    await game.feedSpoons(count,room);dialog.close();aquarium?.feed(count);playBubbles();showToast(`Đã rải ${num(count)} muỗng vào hồ.`);
  });
  if(e.target.id==='move-form')perform(async()=>{
    const [fish,sex]=$('#move-species').value.split('/'), to=$('#move-room').value;
    await game.moveFish(fish,to,dialog.dataset.fromTank,undefined,dialog.dataset.moveRisks,sex);dialog.close();showToast(`Đã chuyển ${items[fish].name.toLocaleLowerCase('vi')} sang ${items[to].name.toLocaleLowerCase('vi')}.`);
  });
  if(e.target.id==='deposit-form')perform(async()=>{
    const n=parseAmount($('#amount').value);const counted=$('#counted-today');await game.deposit(n,$('#note').value,undefined,counted.disabled?undefined:parseAmount(counted.value));dialog.close();playBubbles();showToast(`Đã bỏ ống ${money(n)}. Quỹ còn ${money(state.balance)}.`);
  });
  if(e.target.id==='reconcile-form')perform(async()=>{
    const counted=parseAmount($('#counted').value);
    if(!Number.isSafeInteger(counted)||counted<0)throw new Error('Hãy nhập số đồng nguyên từ 0 trở lên.');
    if(counted>state.balance)throw new Error('Hãy dùng Ghi tiết kiệm để thêm tiền mới trong hạn mức ngày.');
    if(counted===state.balance){dialog.close();showToast('Số tiền đếm được khớp với quỹ.');return;}
    await game.reconcile(counted,undefined,Number($('#reconcile-form').dataset.balance));dialog.close();showToast('Đã điều chỉnh số dư và ghi vào nhật ký.');
  });
  if(e.target.id==='goal-form')perform(async()=>{await game.setGoal($('#goal-name').value,parseAmount($('#goal-amount').value));dialog.close();showToast('Đã lưu mục tiêu tiết kiệm.');});
});
dialog.addEventListener('cancel',e=>{if(studio&&backInRoom())e.preventDefault();});
let backdropPressed=false;
function onBackdrop(e){
  const rect=dialog.getBoundingClientRect();
  return e.target===dialog&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom);
}
dialog.addEventListener('pointerdown',e=>{backdropPressed=onBackdrop(e);});
dialog.addEventListener('pointercancel',()=>{backdropPressed=false;});
dialog.addEventListener('click',e=>{
  // Tapping an object can open the sheet on pointerup, before its click arrives.
  const dismiss=backdropPressed&&onBackdrop(e);
  backdropPressed=false;
  if(dismiss&&!backInRoom())dialog.close();
});
dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  backdropPressed=false;
  viewer?.dispose();viewer=null;modalKind='';recoveryJson=null;
  toolBuyReturn=null;tankToolSource='';
  neighborhoodSale='';neighborhoodItem='';counterKind='';
  previewSound=null;syncWaterSound();
  document.body.classList.remove('has-dialog');aquarium?.setPaused(weatherLocked||document.hidden||studio&&route!=='ho-ca');
  syncRoomPresentation();
  if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&immersive&&!dialog.open){e.preventDefault();toggleExpand();}});
document.addEventListener('visibilitychange',()=>{aquarium?.setPaused(weatherLocked||document.hidden||dialog.open||studio&&route!=='ho-ca');viewer?.setPaused?.(document.hidden);syncWaterSound();});
let startingEcology=false;
function beginEcology(s) {
  if(!s.needsEcologyStart||startingEcology)return;
  startingEcology=true;
  game.startEcology().catch(error=>showToast(error.message,true)).finally(()=>{startingEcology=false;});
}
async function openGame() {
  if(gameOpened)return;
  gameOpened=true;
  let snapshot,warning;
  try {
    await prepareGame();snapshot=game.getState();
  }catch(error) {
    warning=error.message;
    try{snapshot=game.getState();}
    catch{
      $('#app').innerHTML=`<main class="boot-note" role="alert"><p>${esc(warning)}</p><button type="button" class="small-button" id="retry-open">Thử mở lại</button></main>`;
      $('#retry-open').addEventListener('click',()=>location.reload());
      return;
    }
  }
  renderPage(snapshot);
  if(studio&&history.state?.thuyCanhRoom&&route==='ho-ca')setVisit(true,false);
  window.addEventListener('hashchange',()=>{if(!weatherLocked)renderPage();});
  game.subscribe(s=>{refresh(s);beginEcology(s);});
  if(warning)showToast(warning,true);
}
if(studio){
  $('.location-brand').innerHTML=icon('Fish',25);
  $('#required-location').addEventListener('click',()=>{
    if(localWeather.view().canRefresh)void localWeather.refresh(true);
    else void localWeather.locate();
  });
  const tick=()=>{
    if(document.hidden)return;
    void localWeather.checkPermission();
    const view=localWeather.view();
    refreshRoomWeather(view,false);
    if(modalKind==='studio-weather'){
      const date=$('.weather-readings dd',dialog);
      if(date)date.textContent=view.date;
    }
    void localWeather.refresh();
  };
  refreshRoomWeather();
  void localWeather.start();
  document.addEventListener('visibilitychange',tick);
  window.addEventListener('online',()=>localWeather.refresh(true));
  setInterval(tick,30_000);
}else void openGame();
