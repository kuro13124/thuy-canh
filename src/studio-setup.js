import './studio-setup.css';
import {icon} from './icons.js';
import {studioItem,canPositionItem,maxStudioQuantity,placementIssue,repositionIssue} from './studio-inventory.js';
import {hardscapeInstance,availableSandPortions,maxSandPortions} from './studio-hardscape.js';
import {sandPourDraft} from './sand-pour-draft.js';
import {roomRecoveryIssue,roomSuggestedPoint,standSupportsTank,tankOnStand} from './studio-room-layout.js';
import {mountStudioRoom} from './studio-world.js';
import {bindRoomGestures} from './studio-world-gestures.js';
import {zoomControl} from './studio-controls.js';

const centre={x:.5,z:.5};
const numbers=new Intl.NumberFormat('vi-VN');
const cornerNames={frontLeft:'trước trái',frontRight:'trước phải',backRight:'sau phải'};
const kindIcons={stand:'Layers',tank:'Box',plant:'Sprout',lamp:'Sun',filter:'Waves',media:'Layers',fish:'Fish',rock:'Shell',substrate:'Layers'};
const symbol=item=>item.icon||kindIcons[item.kind];
const isFurniture=item=>item?.kind==='tank'||item?.kind==='stand';
const fixedFixtures=new Set(['supply_heater','supply_skimmer','supply_airpump','supply_cave']);
const spatial=item=>canPositionItem(item.id)||item.kind==='filter'||item.kind==='media'||fixedFixtures.has(item.id);
const stockKinds={tank:'Hồ cá',stand:'Kệ đỡ',fish:'Cá nước ngọt',plant:'Cây thủy sinh',filter:'Máy lọc',media:'Vật liệu lọc',lamp:'Đèn',rock:'Đá trang trí',substrate:'Nền cát',supply:'Vật tư'};
export function itemType(item,state){
  const partial=state?.sandRemainders?.[item.id];
  if(item.kind==='substrate'&&partial)return 'Bịch đang mở còn '+Math.round(partial/maxSandPortions*100)+'%';
  return item.action==='buyFood'?'Thức ăn':stockKinds[item.kind]||'Vật phẩm';
}
const clamp=n=>Math.min(1,Math.max(0,n));
const thumb=(item,img)=>item.kind==='supply'&&(item.action!=='buyFood'||item.diet)?'<span class="setup-supply-icon">'+icon(symbol(item),26)+'</span>':'<img src="'+img(item.id)+'" alt="">';

export function installedItems(state,room){
  const rows=[];
  const add=(id,info,move=false,recover=false,key=id)=>{
    const item=studioItem(id);
    if(item)rows.push({item,key,info,move,recover});
  };
  for(const [id] of Object.entries(state.stands||{})){
    const resting=Object.values(state.tanks).find(t=>t.standId===id);
    add(id,resting?'Đang đỡ '+studioItem(resting.id).name:'Mặt kệ còn trống',true,true);
  }
  for(const tank of Object.values(state.tanks)){
    add(tank.id,tank.standId?'Trên '+studioItem(tank.standId).name:'Trên sàn phòng',true,true);
  }
  if(!room)return rows;
  if(room.substrate)add(room.substrate,'Nền phủ toàn bộ đáy',false,true);
  for(const [pieces,label] of [[room.sandPatches,'Mảng cát'],[room.rocks,'Viên đá']]){
    for(const [index,part] of (pieces||[]).entries())add(part.id,(part.points?'Cát rải tay':label)+' '+(index+1),true,true,part.key);
  }
  for(const id of room.plants)add(id,'Cây trong hồ',true,true);
  for(const [id,matrix] of Object.entries(room.filters)){
    const active=room.filterId===id;
    add(id,(active?'Đang lắp':'Đã tháo khỏi vị trí chạy')+' · '+matrix+' Matrix',active&&canPositionItem(id),true);
  }
  for(const id of Object.keys(room.lighting?.owned||{})){
    const active=room.lighting.active===id;
    add(id,active?'Đang gắn trên hồ':'Đèn dự phòng của hồ',active,true);
  }
  const upkeep=room.ecology?.upkeep;
  for(const [id,installed] of [['supply_cave',upkeep?.cave],['supply_airpump',upkeep?.hasAirPump],['supply_heater',upkeep?.hasHeater],['supply_skimmer',upkeep?.hasSkimmer],['supply_quarantine',room.ecology?.welfare?.hasQuarantine]]){
    if(installed)add(id,'Đã lắp trong hồ');
  }
  const counts=new Map();
  for(const fish of room.fish)counts.set(fish,(counts.get(fish)||0)+1);
  for(const [id,count] of counts)add(id,numbers.format(count)+' con trong hồ');
  return rows;
}

export function setupPage(state,picker,img,section){
  const stored=section==='stored',room=state.tanks[state.activeTankId];
  const inventory=Object.entries(state.inventory||{}).filter(([id,n])=>n>0&&studioItem(id));
  const placed=installedItems(state,room);
  const rows=stored?inventory.map(([id,n])=>{
    const item=studioItem(id);
    return '<button type="button" class="studio-species setup-stock-item" data-act="studio-setup" data-id="'+id+'"><i class="setup-thumb">'+thumb(item,img)+'</i><span><b>'+item.name+'</b><small>'+itemType(item,state)+'</small></span><span class="stock-quantity" aria-label="Số lượng '+n+'">×'+numbers.format(n)+'</span>'+icon('ChevronRight',15)+'</button>';
  }):placed.map(({item,key,info,move,recover})=>{
    const attrs=' data-id="'+item.id+'" data-key="'+key+'"';
    const recoveryIssue=isFurniture(item)?roomRecoveryIssue(state,item.id):'';
    const actions=(move?'<button data-act="studio-move"'+attrs+' aria-label="Di chuyển '+item.name+' · '+info+'">'+icon('MousePointer2',17)+'</button>':'')+
      (recover?'<button data-act="studio-recover"'+(recoveryIssue?' disabled title="'+recoveryIssue+'"':'')+attrs+' aria-label="Thu về kho '+item.name+' · '+info+'">'+icon('ShoppingBag',17)+'</button>':'');
    return '<article class="studio-species setup-row"><i class="setup-thumb">'+thumb(item,img)+'</i><span><b>'+item.name+'</b><small>'+info+'</small></span><div class="setup-row-actions">'+actions+'</div></article>';
  });
  const storeLink='<a class="small-button" href="#cua-hang">'+icon('ShoppingBag',17)+' Mở cửa hàng</a>';
  const emptyAction=!stored&&inventory.length?'<button class="small-button" data-act="studio-inventory-tab" data-id="stored">'+icon('Layers',17)+' Chọn từ kho</button>':storeLink;
  return '<section class="setup-inventory"><div class="studio-title"><h1>Bố trí</h1>'+picker+'</div>'+
    '<div class="studio-segments setup-tabs" role="group" aria-label="Vị trí vật phẩm"><button data-act="studio-inventory-tab" data-id="stored" aria-pressed="'+stored+'">Trong kho</button><button data-act="studio-inventory-tab" data-id="placed" aria-pressed="'+!stored+'">Đã bố trí</button></div>'+
    (rows.length?'<div class="studio-inventory-list">'+rows.join('')+'</div>':'<div class="studio-empty setup-empty"><span class="setup-empty-icon">'+icon('Layers',29)+'</span><h2>'+(stored?'Kho đang trống':'Chưa đặt vật phẩm')+'</h2><p>'+(stored?'Mua kệ, hồ và đồ trang trí để bắt đầu.':'Chọn một món trong kho để đặt vào phòng.')+'</p>'+emptyAction+'</div>')+'</section>';
}

function slideAxis(item,room){
  if(['hangon','internal'].includes(item.id))return 'rear';
  if(item.id==='lamp_clip')return room?.filterId==='overhead'?'side':'rear';
  if(item.kind==='lamp')return 'span';
  return '';
}
const walkDirections={forward:[0,1],back:[0,-1],left:[-1,0],right:[1,0]};
const walkKeys={KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right'};
function viewportMarkup(item,header,stock,fields,commitButton){
  const positioning=canPositionItem(item.id);
  return `<section class="placement-view" aria-label="Bố trí trong phòng 3D">
    <div class="placement-window"><div class="placement-canvas" id="placement-world" tabindex="0" role="group" aria-label="Phòng 3D. Dùng WASD để đi, phím mũi tên để chỉnh vị trí, Q và E để xoay kệ hoặc hồ."></div>
      <div class="placement-status" aria-live="polite"><span>Đang mở phòng 3D…</span></div>
    </div>
    <div class="placement-scene-tools">${stock}<button type="button" class="placement-focus" data-room-focus title="Nhìn về vật đang đặt" aria-label="Nhìn về vật đang đặt">${icon('Focus',19)}</button>${zoomControl()}<button type="button" class="room-edit-stock panel-switch" data-room-panel aria-controls="placement-controls" aria-expanded="true" aria-label="Thu gọn bảng chỉnh" title="Thu gọn bảng chỉnh">${icon('SlidersHorizontal',17)}<span>Bảng chỉnh</span></button></div>
    <aside class="room-edit-controls" id="placement-controls" aria-label="Điều chỉnh vật đang đặt">
      <div class="edit-panel-scroll">${header}
        <div class="placement-toolbar"><div class="placement-modes" role="group" aria-label="Thao tác trong phòng">
          ${positioning?`<button type="button" data-room-mode="place" aria-pressed="true">${icon('MousePointer2',15)} Đặt vị trí</button>`:''}
          <button type="button" data-room-mode="look" aria-pressed="${!positioning}">${icon('Orbit',16)} Nhìn quanh</button>
        </div></div>
        <div class="placement-guidance"><p class="placement-hint"></p>${isFurniture(item)?'<output class="placement-angle" aria-label="Hướng xoay">0°</output>':''}</div>
        ${fields?'<div class="setup-fields">'+fields+'</div>':''}
      </div>
      <div class="setup-footer"><p class="form-error" role="status" aria-live="polite"></p><div class="room-edit-actions">${commitButton}</div></div>
    </aside>
  </section>`;
}
function supportChoices(state,item){
  return '<option value="">Sàn phòng</option>'+Object.values(state.stands||{}).map(stand=>{
    const occupant=tankOnStand(state,stand.id);
    const reason=occupant&&occupant.id!==item.id?'đã có hồ':!standSupportsTank(stand.id,item.id)?'mặt kệ quá nhỏ':'';
    return `<option value="${stand.id}" ${reason?'disabled':''}>${studioItem(stand.id).name}${reason?' · '+reason:''}</option>`;
  }).join('');
}
function supportOptions(choices){
  return `<label class="setup-field">Đặt hồ lên<select id="setup-support">${choices}</select></label>`;
}

function quantityControl(max,label,units){
  return '<label class="setup-field">'+label+'<input id="setup-qty" type="number" inputmode="numeric" min="1" max="'+max+'" step="1" value="1"></label><p class="setup-help">Có thể chọn đến '+numbers.format(max)+' '+units+' trong lần này.</p>';
}
function optionFields(item,state,room,sexSelect){
  if(item.kind==='fish'){
    const max=Math.min(state.inventory[item.id]||0,maxStudioQuantity);
    const sexGroup=room?.ecology?.breeding?.adults?.find(g=>g.speciesId===item.id);
    const station=room?.ecology?.welfare;
    return quantityControl(max,'Số cá muốn thả','con')+sexSelect(item.id,sexGroup?.male&&!sexGroup.female?'female':'male','setup-sex')+
      '<label class="setup-field">Cách thả<select id="setup-release"><option value="bag">Nổi túi để quen nước</option><option value="release">Thả vào hồ ngay</option>'+
      (station?.hasQuarantine?'<option value="quarantine" '+(station.quarantine?'disabled':'')+'>'+(station.quarantine?'Bể cách ly đang có cá':'Cho một cá vào bể cách ly')+'</option>':'')+'</select></label><div class="setup-risk"></div>';
  }
  if(item.action==='buyFood')return quantityControl(state.inventory[item.id]||0,'Số gói muốn mở','gói');
  if(item.action==='insertRootTab'){
    const patches=room?.ecology?.plantHabitat?.patches.filter(p=>p.canTab)||[];
    return '<label class="setup-field">Cụm cây nhận viên dinh dưỡng<select id="setup-patch">'+(patches.length?patches.map(p=>'<option value="'+p.key+'">'+studioItem(p.id).name+' · '+(cornerNames[p.corner]||'cụm cây')+'</option>').join(''):'<option value="">Chưa có cụm cây phù hợp</option>')+'</select></label>';
  }
  if(item.kind==='media'){
    const filter=studioItem(room?.filterId);
    return '<label class="setup-field">Bộ lọc nhận Matrix<select id="setup-filter">'+(filter?'<option value="'+filter.id+'">'+filter.name+' · '+room.filters[filter.id]+'/'+filter.mediaSlots+' ngăn đã dùng</option>':'<option value="">Chưa lắp bộ lọc</option>')+'</select></label>';
  }
  if(item.kind==='substrate')return '<label class="setup-field">Cách trải cát<select id="setup-coverage"><option value="pour">Rải bằng tay</option><option value="patch">Đổ một mảng</option><option value="full">Phủ cả đáy</option></select></label>'+
    '<div class="sand-bag-tools" hidden><label>Bịch cát <output data-bag-level></output><progress aria-label="Cát còn trong bịch" max="'+maxSandPortions+'"></progress></label><button type="button" data-sand-undo>Hoàn tác nét rải</button></div>';
  return '';
}
function actionLabel(item,moving){
  if(moving)return 'Lưu vị trí';
  if(item.kind==='tank')return 'Đặt hồ';
  if(item.kind==='stand')return 'Đặt kệ';
  if(item.kind==='fish')return 'Xác nhận thả cá';
  if(item.kind==='plant')return 'Trồng cây';
  if(item.kind==='substrate')return 'Trải cát';
  if(item.kind==='rock')return 'Đặt đá';
  if(item.action==='buyFood')return 'Mở thức ăn vào hũ';
  if(item.action==='insertRootTab')return 'Cắm viên dinh dưỡng';
  return 'Xác nhận lắp';
}

export function createSetupController({game,getState,modal,dialog,showToast,riskBox,sexSelect,onDone,getRoomPose,setRoomPose,getRoomWorld,getZoomOptions}){
  let session=null,world=null,worldState=null,unbindGestures=null,panelSize=null,worldTicket=0;
  let frame=null,pendingPoint=null;
  const keys=new Set();
  const find=selector=>dialog.querySelector(selector);
  const isOpen=()=>session?.ui?.form?.isConnected&&dialog.open;
  const room=()=>getState().tanks[session.target];
  function editorControls(){
    return {
      form:find('[data-setup-form]'),view:find('.placement-view'),place:find('[data-room-mode="place"]'),
      modes:[...dialog.querySelectorAll('[data-room-mode]')],hint:find('.placement-hint'),angle:find('.placement-angle'),
      support:find('#setup-support'),risk:find('.setup-risk'),error:find('.form-error'),submit:find('[data-act="studio-commit"]'),
      quantity:find('#setup-qty'),sex:find('#setup-sex'),release:find('#setup-release'),filter:find('#setup-filter'),
      patch:find('#setup-patch'),coverage:find('#setup-coverage')
    };
  }
  function readOptions(){
    const result={};
    if(session.moving)return result;
    const ui=session.ui;
    if(ui.quantity)result.quantity=ui.quantity.valueAsNumber;
    if(ui.sex)result.sex=ui.sex.value;
    if(ui.release){
      const release=ui.release.value;
      result.inBag=release!=='release';
      result.quarantine=release==='quarantine';
      if(!result.quarantine)result.expectedRisks=JSON.stringify(session.risks);
    }
    if(ui.filter?.value)result.filterId=ui.filter.value;
    if(ui.patch?.value)result.patchKey=ui.patch.value;
    if(ui.coverage){
      result.coverage=ui.coverage.value;
      if(result.coverage==='pour')result.points=session.bag.points;
    }
    return result;
  }
  function placementPoint(opts){
    if(!canPositionItem(session.item.id)||opts.coverage==='full'||opts.coverage==='pour')return null;
    return session.position;
  }
  function releaseWorld(remember=true){
    ++worldTicket;
    stopPour();
    const pose=remember&&world&&isFurniture(session?.item)&&session.ready?world.getPose():null;
    unbindGestures?.();unbindGestures=null;
    panelSize?.disconnect();panelSize=null;
    if(frame!==null)cancelAnimationFrame(frame);
    frame=null;pendingPoint=null;
    world?.setWalking(0,0);world?.dispose();world=null;worldState=null;keys.clear();
    if(pose)setRoomPose?.(pose);
  }
  function dispose(){
    releaseWorld();session=null;
  }
  function rotateTo(value){
    const circle=Math.PI*2;
    return ((value%circle)+circle)%circle;
  }
  function setSupport(standId){
    const stand=getState().stands?.[standId];
    if(!stand)return;
    session.position={...stand.roomPosition,rotation:stand.roomRotation||0,standId};
  }
  function pointAt(hit){
    if(!canPositionItem(session.item.id)||session.opts.coverage==='full')return;
    const {item,position}=session;
    if(item.kind==='tank'&&hit.supportId)setSupport(hit.supportId);
    else if(isFurniture(item)){
      session.position={x:clamp(hit.x),z:clamp(hit.z),rotation:position.rotation||0};
      if(item.kind==='tank')session.position.standId=null;
    }else{
      const axis=slideAxis(item,room());
      session.position={x:axis==='span'||axis==='side'?.5:clamp(hit.x),z:axis==='rear'?0:clamp(hit.z)};
    }
    session.miss=false;
  }
  function hintText(opts){
    const {item,mode,miss}=session;
    if(opts.coverage==='full')return 'Cát sẽ phủ toàn bộ đáy hồ.';
    if(mode==='look')return 'Vuốt để nhìn quanh. Chạm sàn để đi tới.';
    if(opts.coverage==='pour')return miss?'Đưa miệng bịch vào phần đáy hồ đang nhìn thấy.':'Cầm bịch hoặc nhấn giữ trên đáy hồ để đổ. Kéo để rải thành đường, nhấc tay để ngừng.';
    if(miss)return isFurniture(item)?'Chạm vào phần sàn hoặc mặt kệ đang nhìn thấy.':'Chạm vào vị trí bên trong hồ đang chọn.';
    if(item.kind==='tank'&&session.position.standId)return 'Hồ đang nằm giữa mặt kệ. Chạm xuống sàn để dời hồ.';
    if(isFurniture(item))return (item.kind==='tank'?'Chạm sàn hoặc kệ để đặt hồ.':'Kéo trên sàn để đặt kệ.')+' Xoay bằng hai ngón.';
    const axis=slideAxis(item,room());
    if(axis==='rear')return 'Chạm hoặc kéo dọc thành sau của hồ để chọn vị trí gắn.';
    if(axis==='side')return 'Trượt dọc thành bên, cạnh máng lọc.';
    if(axis==='span')return 'Trượt đèn về phía trước hoặc sau hồ.';
    return 'Chạm hoặc kéo trong hồ để đặt '+(item.kind==='plant'?'cây':item.kind==='rock'?'đá':'mảng cát')+'.';
  }
  function updateSupport(state,item,standId){
    const select=session.ui.support,current=standId||'';
    if(!select||session.supportState===state&&session.renderedSupport===current)return;
    if(session.supportState!==state){
      const choices=supportChoices(state,item);
      if(choices!==session.supportChoices)select.innerHTML=choices;
      session.supportChoices=choices;session.supportState=state;
    }
    for(const old of select.querySelectorAll('[data-extra]'))if(old.value!==current)old.remove();
    if(current&&![...select.options].some(o=>o.value===current)){
      const extra=new Option(studioItem(current)?.name||'Kệ đã chuyển',current);extra.dataset.extra='';extra.disabled=true;select.add(extra);
    }
    if(select.value!==current)select.value=current;
    session.renderedSupport=current;
  }
  function setText(node,value){
    if(node&&node.textContent!==value)node.textContent=value;
  }
  function queueRefresh(){
    if(frame===null)frame=requestAnimationFrame(()=>{frame=null;refreshValidation();});
  }
  let pourTimer=null,gripOffset=null;
  function pouringMode(){return session?.opts?.coverage==='pour'&&session.mode==='place';}
  function pourAt(cx,cy,begin=false){
    if(!session?.ready||session.committing||!pouringMode())return;
    if(begin){
      stopPour();
      gripOffset=world.grabSandBag?.(cx,cy);
    }
    const hit=world.pickPlacement(cx+(gripOffset?.dx??0),cy+(gripOffset?.dy??0));
    session.miss=!hit;
    if(hit)pointAt(hit);
    if(begin){
      session.bag.begin(hit);
      pourTimer=setInterval(()=>{
        if(!session?.ready||!pouringMode()||session.committing){stopPour();return;}
        if(session.bag.flowing){session.bag.tick();queueRefresh();}
      },140);
    }else session.bag.move(hit);
    queueRefresh();
  }
  function stopPour(cancel=false){
    clearInterval(pourTimer);pourTimer=null;
    gripOffset=null;
    session?.bag?.end(cancel);
  }
  function refreshValidation(){
    if(!isOpen()||session.committing)return '';
    if(frame!==null){cancelAnimationFrame(frame);frame=null;}
    const state=getState(),{item,target,ui}=session;
    if(session.opts.coverage==='pour'&&session.opts.points!==session.bag.points){
      session.opts={...session.opts,points:session.bag.points};
    }
    const {opts}=session;
    if(world&&worldState!==state){world.setState(state);worldState=state;}
    if(pendingPoint){
      const hit=world?.pickPlacement(pendingPoint.x,pendingPoint.y);
      pendingPoint=null;
      if(hit)pointAt(hit);else session.miss=true;
    }
    const position=session.position,last=session.validation;
    if(!last||last.state!==state||last.position!==position||last.opts!==opts){
      const issue=session.moving?repositionIssue(state,session.key,target,position):
        placementIssue(state,item.id,target,opts,placementPoint(opts));
      session.validation={state,position,opts,issue};
    }
    const {issue}=session.validation;
    const handPour=opts.coverage==='pour',emptyPour=handPour&&!opts.points.length;
    const flowing=handPour&&session.bag.flowing;
    const portionsLeft=handPour?Math.max(0,availableSandPortions(state,item.id)-opts.points.length):undefined;
    if(ui.view){
      const previous=session.preview,supportId=position.standId||null,rotation=position.rotation||0;
      if(world&&(!previous||previous.position.x!==position.x||previous.position.z!==position.z||
        previous.supportId!==supportId||previous.rotation!==rotation||previous.coverage!==opts.coverage||
        previous.points!==opts.points||previous.portionsLeft!==portionsLeft||previous.pouring!==flowing||previous.valid!==!issue)){
        session.preview={position:{x:position.x,z:position.z},supportId,rotation,coverage:opts.coverage,valid:!issue,points:opts.points,pouring:flowing,portionsLeft};
        world.setPreview(session.preview);
      }
      const full=opts.coverage==='full';
      if(ui.place&&ui.place.disabled!==full)ui.place.disabled=full;
      if(full)session.mode='look';
      if(ui.view.dataset.mode!==session.mode){
        for(const button of ui.modes)button.setAttribute('aria-pressed',String(button.dataset.roomMode===session.mode));
        ui.view.dataset.mode=session.mode;
      }
      setText(ui.hint,hintText(opts));
      if(ui.coverage){
        const tools=ui.coverage.closest('.setup-fields').querySelector('.sand-bag-tools');
        tools.hidden=!handPour;
        if(handPour){
          tools.querySelector('progress').value=portionsLeft;
          setText(tools.querySelector('output'),Math.round(100*portionsLeft/maxSandPortions)+'%');
          tools.querySelector('button').disabled=!session.bag.canUndo;
          setText(ui.place,'Rải cát');
          setText(ui.submit,'Lưu cát đã rải');
        }else{
          setText(ui.place,'Đặt vị trí');setText(ui.submit,'Trải cát');
        }
      }
      if(ui.angle)setText(ui.angle,'Góc '+(Math.round(rotateTo(rotation)*180/Math.PI)%360)+'°');
      updateSupport(state,item,supportId);
    }
    const riskHTML=opts.quarantine?'':session.riskHTML;
    if(ui.risk&&riskHTML!==session.renderedRisk){ui.risk.innerHTML=riskHTML;session.renderedRisk=riskHTML;}
    setText(ui.error,emptyPour&&state.inventory?.[item.id]>0&&state.tanks[target]?'':issue);
    const disabled=!!issue||emptyPour||!!ui.view&&!session.ready;
    if(ui.submit.disabled!==disabled)ui.submit.disabled=disabled;
    return issue;
  }
  function startWorld(){
    const container=find('#placement-world');if(!container)return;
    releaseWorld(false);
    const ticket=worldTicket,{item,target,key,moving}=session;
    session.ready=false;session.preview=null;
    const valid=()=>ticket===worldTicket&&isOpen()&&container.isConnected;
    const onError=()=>{
      if(!valid())return;
      session.ready=false;
      const status=find('.placement-status');status.hidden=false;
      status.innerHTML='<span>Chưa mở được phòng 3D trên thiết bị này.</span><button class="small-button" type="button" data-room-retry>Thử lại</button>';
      refreshValidation();
    };
    const status=find('.placement-status');
    status.hidden=false;status.innerHTML='<span>Đang mở phòng 3D…</span>';
    try{
      worldState=getState();
      const issue=refreshValidation(),{position,opts}=session;
      session.preview={position:{x:position.x,z:position.z},supportId:position.standId||null,
        rotation:position.rotation||0,coverage:opts.coverage,valid:!issue,points:opts.points,pouring:false,
        portionsLeft:opts.coverage==='pour'?Math.max(0,availableSandPortions(worldState,item.id)-opts.points.length):undefined};
      const worldOptions={...getZoomOptions?.(),state:worldState,preview:session.preview,pose:isFurniture(item)?getRoomPose?.():undefined,
        editing:{itemId:item.id,tankId:target,key,moving},onError,
        onReady:()=>queueMicrotask(()=>{if(valid()){session.ready=true;find('.placement-status').hidden=true;refreshValidation();}})};
      world=getRoomWorld?.()?.borrowEditor?.(container,worldOptions)??mountStudioRoom(container,worldOptions);
      const view=session.ui.view,panel=view.querySelector('.room-edit-controls');
      if(panel){
        // The panel grows for tank supports, validation messages and large fonts.
        // Reserve its actual height below the stick on narrow portrait screens.
        panelSize=new ResizeObserver(()=>{
          view.style.setProperty('--edit-panel-height',panel.offsetHeight+'px');
        });
        panelSize.observe(panel);
      }
      let firstPoint=null,dragged=false;
      function undoDrag(){
        pendingPoint=null;
        if(pouringMode()){stopPour(true);queueRefresh();return;}
        if(dragged&&firstPoint){session.position=firstPoint;session.miss=false;queueRefresh();}
        dragged=false;
      }
      unbindGestures=bindRoomGestures(container,{
        mode:()=>session?.mode||'look',
        interrupt:()=>world?.walk(0,0),
        beginPlacement:(cx,cy)=>{firstPoint=session.position;dragged=false;if(pouringMode())pourAt(cx,cy,true);},
        startMulti:undoDrag,cancelPlacement:undoDrag,
        look:(dx,dy)=>world?.look(dx,dy),
        panWalk:(dx,dy)=>world?.panWalk(dx,dy),
        zoomBy:factor=>world?.zoomBy?.(factor),
        tap:(cx,cy,mode)=>{
          if(!session?.ready||session.committing)return;
          if(mode==='look')world.walkToScreen(cx,cy);
          else if(pouringMode()){stopPour();refreshValidation();}
          else {pendingPoint={x:cx,y:cy};refreshValidation();}
        },
        dragPlacement:(x,y)=>{if(session?.ready&&!session.committing){if(pouringMode()){pourAt(x,y);return;}dragged=true;pendingPoint={x,y};queueRefresh();}},
        endPlacement:(x,y,changed)=>{
          if(!session?.ready||session.committing)return;
          if(pouringMode()){if(changed)pourAt(x,y);stopPour();refreshValidation();return;}
          if(changed)pendingPoint={x,y};
          if(pendingPoint)refreshValidation();
        },
        twist:angle=>{if(session?.ready&&!session.committing)rotatePreview(angle);}
      });
    }catch{onError();}
    refreshValidation();
  }
  function open(id,moving=false,key=id){
    dispose();
    const state=getState(),item=studioItem(id);
    if(!item){showToast('Không tìm thấy vật phẩm trong phòng.',true);return;}
    const furnishing=isFurniture(item),target=furnishing?id:state.activeTankId,tank=state.tanks[target];
    const existing=item.kind==='stand'?state.stands?.[id]:tank;
    const part=moving&&tank&&!furnishing?hardscapeInstance(tank,key):null;
    let position;
    if(furnishing){
      position=moving&&existing?{...existing.roomPosition,rotation:existing.roomRotation||0}:
        {...(roomSuggestedPoint(state,id)||centre),rotation:0};
      if(item.kind==='tank')position.standId=moving&&tank?tank.standId:null;
    }else{
      const p=moving?(part||tank?.positions?.[key]):null;
      position={x:p?.x??.5,z:p?.z??.5};
    }
    const risks=item.kind==='fish'&&target?game.stockingRisks(id,target):[];
    const showWorld=spatial(item)&&(furnishing||!!tank);
    const entered=document.body.classList.contains('room-entered'),immersiveEdit=entered&&showWorld;
    session={item,target,key,moving,position,risks,entered,riskHTML:riskBox(risks),mode:canPositionItem(id)?'place':'look',ready:false,miss:false};
    if(item.kind==='substrate'&&!moving){
      session.bag=sandPourDraft(()=>availableSandPortions(getState(),id));
      session.pourId=globalThis.crypto?.randomUUID?.()??('sand-'+Date.now()+'-'+Math.random().toString(36).slice(2));
    }
    const where=furnishing?'Phòng nuôi cá':tank?studioItem(tank.id).name:'Chưa đặt hồ';
    session.supportChoices=item.kind==='tank'?supportChoices(state,item):'';
    session.supportState=state;
    const fields=(session.supportChoices?supportOptions(session.supportChoices):'')+(!moving?optionFields(item,state,tank,sexSelect):'');
    const header='<div class="modal-heading"><span class="tile mint">'+icon(symbol(item),22)+'</span><div><h2 id="dialog-title">'+item.name+'</h2><p>'+where+'</p></div></div>';
    const stock=entered?'<button type="button" class="room-edit-stock" data-act="studio-edit-stock" title="Bỏ thay đổi chưa lưu và mở kho đồ">'+icon('ShoppingBag',17)+' Kho đồ</button>':'';
    const commitButton='<button type="button" class="primary full" data-act="studio-commit">'+icon('Check',17)+' '+actionLabel(item,moving)+'</button>';
    const footer='<div class="setup-footer">'+(fields?'<div class="setup-fields">'+fields+'</div>':'')+'<p class="form-error" role="status" aria-live="polite"></p>'+commitButton+stock+'</div>';
    const presentation=showWorld?viewportMarkup(item,header,stock,fields,commitButton):header+footer;
    const classes=showWorld?'setup-dialog spatial-dialog setup-workspace'+(immersiveEdit?' room-placement-dialog':''):'setup-dialog';
    modal('studio-setup','<div data-setup-form>'+presentation+'</div>',classes);
    session.ui=editorControls();
    session.opts=readOptions();
    if(showWorld){
      const cancel=find('.modal-close');
      cancel.className='room-edit-cancel';
      cancel.textContent='Hủy';
      cancel.title=entered?'Hủy bố trí và trở về phòng':'Hủy bố trí';
      cancel.setAttribute('aria-label',cancel.title);
      find('.room-edit-actions').prepend(cancel);
      const title=find('#dialog-title');title.tabIndex=-1;title.focus({preventScroll:true});
    }
    if(showWorld)startWorld();else refreshValidation();
  }
  function walk(){
    let x=0,z=0;
    for(const dir of keys){x+=walkDirections[dir][0];z+=walkDirections[dir][1];}
    world?.setWalking(x,z);
  }
  function stop(){keys.clear();world?.setWalking(0,0);}
  function rotatePreview(angle){
    if(!isFurniture(session.item)||session.position.standId||!Number.isFinite(angle)||session.mode!=='place')return;
    session.position={...session.position,rotation:rotateTo((session.position.rotation||0)+angle)};
    queueRefresh();
  }
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();stopPour();}});
  dialog.addEventListener('click',event=>{
    if(!isOpen()||session.committing)return;
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-room-panel')){
      const panel=find('#placement-controls');
      panel.hidden=!panel.hidden;
      button.setAttribute('aria-expanded',String(!panel.hidden));
      button.title=panel.hidden?'Mở bảng chỉnh':'Thu gọn bảng chỉnh';
      button.setAttribute('aria-label',button.title);
      return;
    }
    if(button.hasAttribute('data-sand-undo')&&session.bag){stopPour();session.bag.undo();refreshValidation();return;}
    if(button.hasAttribute('data-room-retry')){startWorld();return;}
    if(!world)return;
    if(button.hasAttribute('data-room-focus'))world.focusPreview();
    if(button.dataset.roomMode){stopPour();pendingPoint=null;world.walk(0,0);session.mode=button.dataset.roomMode;session.miss=false;refreshValidation();}
  });
  dialog.addEventListener('keydown',event=>{
    if(!isOpen()||!world||!session.ready||session.committing||!event.target.closest('.placement-canvas'))return;
    if(walkKeys[event.code]){
      event.preventDefault();event.stopPropagation();
      keys.add(walkKeys[event.code]);walk();return;
    }
    if(event.code==='Space'&&pouringMode()){
      event.preventDefault();event.stopPropagation();
      if(!event.repeat){session.bag.begin(session.position);session.bag.end();refreshValidation();}
      return;
    }
    if(event.code==='KeyQ'||event.code==='KeyE'){
      event.preventDefault();event.stopPropagation();rotatePreview((event.code==='KeyQ'?-1:1)*Math.PI/12);return;
    }
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const delta=directions[event.key];
    if(!delta)return;
    event.preventDefault();event.stopPropagation();
    if(session.mode==='look')world.look(delta[0]*22,delta[1]*22);
    else{
      const step=event.shiftKey?.075:.015,p=session.position;
      if(!p.standId){pendingPoint=null;pointAt({x:p.x+delta[0]*step,z:p.z+delta[1]*step});queueRefresh();}
    }
  },true);
  window.addEventListener('keyup',event=>{if(keys.delete(walkKeys[event.code]))walk();});
  dialog.addEventListener('focusout',event=>{
    if(event.target.closest('.placement-canvas')&&!event.relatedTarget?.closest('.placement-canvas')){keys.clear();walk();}
  });
  dialog.addEventListener('change',event=>{
    if(!isOpen()||session.committing)return;
    if(event.target.id==='setup-support'){
      pendingPoint=null;
      const value=event.target.value;
      if(value)setSupport(value);
      else{
        const state=getState(),p=session.position;
        const free=roomSuggestedPoint(state,session.item.id,{x:p.x,z:p.z,rotation:p.rotation||0,standId:null});
        session.position={...(free||p),rotation:p.rotation||0,standId:null};
      }
      session.miss=false;refreshValidation();world?.focusPreview();return;
    }
    if(event.target.id==='setup-coverage'){stopPour();pendingPoint=null;session.mode=event.target.value==='full'?'look':'place';}
    if(event.target.closest('[data-setup-form]')){session.opts=readOptions();refreshValidation();}
  });
  dialog.addEventListener('input',event=>{
    if(isOpen()&&!session.committing&&event.target.matches('[data-setup-form] input')){session.opts=readOptions();refreshValidation();}
  });
  dialog.addEventListener('close',()=>{if(!dialog.open)dispose();});
  async function commit(){
    if(!isOpen()||session.committing)return;
    stopPour();
    session.opts=readOptions();
    if(refreshValidation()||session.ui.submit.disabled)return;
    const active=session,{moving,item,key,target,position,opts}=active;
    active.committing=true;active.ui.submit.disabled=true;
    try{
      if(moving)await game.repositionItem(key,target,position);
      else await game.placeFromInventory(item.id,target,placementPoint(opts),opts,opts.coverage==='pour'?active.pourId:undefined);
    }catch(error){
      if(session===active){active.committing=false;refreshValidation();}
      throw error;
    }
    if(session===active){dispose();onDone();}
    showToast(moving?'Đã lưu vị trí của '+item.name+'.':item.action==='buyFood'?'Đã thêm thức ăn vào hũ.':item.kind==='fish'?'Đã đưa '+(opts.quantity||1)+' cá vào '+(opts.quarantine?'bể cách ly.':'hồ.'):'Đã bố trí '+item.name+'.');
  }
  async function recover(key){
    const state=getState(),target=isFurniture(studioItem(key))?key:state.activeTankId,tank=state.tanks[target];
    const id=tank?(hardscapeInstance(tank,key)?.id||key):key;
    await game.recoverItem(key,target);
    onDone();showToast('Đã thu '+(studioItem(id)?.name||'vật phẩm')+' về kho.');
  }
  return {open,commit,recover,refreshValidation,dispose,setZoom(value){
    if(!world||!isOpen())return false;
    world.setZoom?.(value);return true;
  }};
}
