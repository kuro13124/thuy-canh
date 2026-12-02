import {itemsById} from './catalog.js';
import {carePrice,equipmentNames} from './advanced-care.js';
import {speciesProfile,temperatureIssue,swimLength} from './fish-life.js';
import {mineralPanel} from './mineral-panel.js';
import {welfarePanel} from './welfare-panel.js';
import {plantingPanel} from './planting-panel.js';
import {samplePanel} from './field-notes.js';
import {communityAdvice} from './community-plan.js';
const sections={water:'Mực nước & thiết bị',plants:'Cây & ốc',food:'Hũ thức ăn',fish:'Tập tính & cá lớn'};
const newSections={minerals:'Nguồn nước & khoáng',samples:'Nhật ký thử nước',planting:'Trồng cây & chăm gốc',welfare:'Cách ly & tầng ăn'};
const corners={frontLeft:'góc trước trái',frontRight:'góc trước phải',backRight:'góc sau phải'};
const stages={eggs:'Trứng',larvae:'Cá mới nở',fry:'Cá bột bơi tự do',young:'Cá non',ready:'Đủ lớn nhập đàn'};
const number=new Intl.NumberFormat('vi-VN');
const timeLabel=t=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',timeStyle:'short',dateStyle:'short'});
const attrs=(text)=>String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');

function button(action,label,value,disabled=false,extra='') {
  const price=carePrice(action,value);
  return `<button type="button" class="small-button" data-act="habitat" data-action="${action}" ${value===undefined?'':`data-choice="${attrs(JSON.stringify(value))}"`} ${disabled?'disabled':''} ${extra}>${label}${price?' · '+number.format(price)+' ₫':''}</button>`;
}
const row=(title,value)=>`<div><dt>${title}</dt><dd>${value}</dd></div>`;
const group=(copy,actions)=>`<div class="habitat-group"><p>${copy}</p><div class="water-actions">${actions}</div></div>`;
function waterPanel(u,minerals){
  const heater=u.hasHeater?'<label>Nhiệt độ máy sưởi <select data-habitat-setting="setHeater"><option value="null">Tắt</option>'+Array.from({length:9},(_,i)=>22+i).map(t=>`<option value="${t}" ${u.heaterTarget===t?'selected':''}>${t} °C</option>`).join('')+'</select></label>':button('fitHeater','Lắp máy sưởi');
  return `<dl class="habitat-readings">${row('Mực nước',u.levelPercent+'%')}${row('Váng mặt',u.filmPercent+'%')}${row('Ánh sáng qua nắp',u.lightTransmission+'%')}${row('Nhiệt kế',u.temperature+' °C')}</dl>`+
    group('Châm bù phần nước bay hơi. Muốn lấy bớt nitrat ra khỏi hồ, hãy thay 25% nước.',button('topOff',minerals?'Châm nước RO':'Châm nước',undefined,u.levelPercent>=100)+button('wipeCover','Lau cặn nắp kính',undefined,!u.coverScalePercent))+
    group('Váng dày cản trao đổi khí ở mặt hồ.',button('skimFilm','Vớt váng',undefined,!u.filmPercent)+(u.hasSkimmer?button('switchSkimmer',u.skimmerOn?'Tắt hút mặt':'Bật hút mặt',!u.skimmerOn):button('fitSkimmer','Lắp đầu hút mặt')))+
    group(u.hasAirPump?`Đá sủi bít ${u.stoneClogPercent}%. Bọt đang ở mức ${u.bubblePercent}%.`:'Máy khí đẩy bọt qua đá sủi để hỗ trợ oxy.',u.hasAirPump?button('switchAirPump',u.airPumpOn?'Tắt sủi':'Bật sủi',!u.airPumpOn)+button('replaceStone','Thay đá sủi',undefined,!u.stoneClogPercent):button('fitAirPump','Lắp bộ sủi khí'))+
    group('Nhiệt độ thay đổi dần khi máy sưởi hoạt động.',heater);
}
function plantsPanel(g){
  const patches=g.patches.map(p=>`<li>${itemsById[p.id].name}${p.corner?' · '+corners[p.corner]:''} · độ rậm ${p.growth}% · lá gốc ${p.lowerLeaves}% ${p.canTrim?button('trimPlant','Tỉa bụi',p.key):''}</li>`).join('');
  return (patches?`<ul class="habitat-stock">${patches}</ul>`:'<p>Hồ đang trống cây. Chọn cây trong cửa hàng để trồng.</p>')+
    group(`Tán cây che ${g.shade}%. Có ${g.cuttings} ngọn vảy ốc để cắm lại.`,g.cuttings?g.freeCorners.map(c=>button('plantCutting','Cắm ở '+corners[c],c)).join(''):'')+
    group(`${g.snails} ốc · ${g.eggs} trứng. Lá mục và thức ăn dư giúp đàn ốc tăng nhanh.`,button('pickSnails','Bắt bớt ốc',undefined,!g.snails)+button('removeEggs','Gỡ trứng trên lá',undefined,!g.eggs));
}
function foodPanel(g){
  const f=g.food;
  return `<dl class="habitat-readings">${row('Mở nắp',f.openedAt==null?'Chưa mở':timeLabel(f.openedAt))}${row('Lượng còn',f.remaining+' muỗng')}${row('Độ tươi',f.spoiled?'Đã hỏng':f.freshness+'%')}${row('Nơi cất',f.storage==='cool'?'Mát và khô':'Nóng ẩm')}</dl>`+
    group('Phần ít dùng 1 muỗng, phần vừa 2 và phần nhiều 3. Thức ăn đã mở để nơi nóng ẩm xuống chất lượng nhanh hơn.',button('storeFood',f.storage==='cool'?'Để ở nơi nóng ẩm':'Cất nơi mát và khô',f.storage==='cool'?'warm':'cool'))+
    group('Thay hũ khi hết hoặc hỏng.',button('buyFood','Gói nhỏ · 12 muỗng','small',!f.canBuy)+button('buyFood','Hũ lớn · 36 muỗng','large',!f.canBuy));
}
function fishPanel(l,u){
  const list=l.fish.map(f=>`<li><b>${itemsById[f.id].name}</b> · ${f.lengthCm}/${f.adultCm} cm${f.sex?' · '+(f.sex==='male'?'trống':'mái'):''}${f.tooLarge?' · cần hồ dài hơn':''}${f.nipped?' · đang tránh cá tứ vân':''}${f.stress?' · đang hồi phục sau khi thả':''}${f.temperatureIssue?' · '+f.temperatureIssue:''}${f.bagUntil?`<p>Túi cá tự mở lúc ${timeLabel(f.bagUntil)}. ${button('releaseBag','Thả cá ngay',f.index,false,'data-bag-start="'+(f.bagUntil-30*60000)+'"')}</p>`:''}</li>`).join('');
  const brood=l.brood;
  return `<p>Chiều dài bơi của hồ: ${l.swimLengthCm} cm. Lọc hỗ trợ xử lý chất thải khi đàn lớn.</p>`+
    (list?`<ul class="habitat-stock">${list}</ul>`:'<p>Hồ đang chờ đàn cá đầu tiên.</p>')+
    (l.fish.some(f=>f.bagUntil)?group('Cá mới làm quen nước trong túi 30 phút. Thả sớm khi nước chênh nhiệt có thể làm cá bị stress.',button('dimBag','Giảm đèn 30 phút',undefined,u.dimmed)):'')+
    (l.nipping.length?`<p class="water-alert">Cá tứ vân đang rượt cá vây dài. Đàn hiện có ${l.barbCount} tứ vân. Có thể chuyển cá sang hồ khác.</p>`:'')+
    group(u.cave?'Đã đặt hang đá dưới nền hồ.':'Hang đá cho cá hoàng kim bụng tím một chỗ đẻ và canh trứng.',u.cave?'':button('fitCave','Đặt hang đá'))+
    (brood?group(`${itemsById[brood.speciesId].name} · ${stages[brood.stage]} · ${brood.count} trứng hoặc cá con. ${brood.feedingParent!=null?'Đàn con đang ăn dịch nhầy trên da '+(brood.feedingParent===brood.mother?'cá mẹ.':'cá bố.'):''} ${brood.nextAt?'Mốc tiếp theo '+timeLabel(brood.nextAt)+'.':''}`,brood.stage==='ready'?button('recruitEggs','Cho cá non nhập đàn'):''):
    l.eggOptions.map(o=>group(o.issue||(o.id==='discus'?'Giữ cả bố lẫn mẹ để nuôi đàn cá đĩa bột.':'Cá mái chăm trứng trong hang, cá trống canh ngoài cửa.'),button('pairEggs','Ghép '+itemsById[o.id].name.toLowerCase(),o.id,!!o.issue))).join(''));
}

export function habitatPanel(id,eco,prefs,demo=false,destinations=[]){
  if(!eco.upkeep||!eco.garden||!eco.fishLife)return '';
  const tab=prefs.habitatTab||'water';
  const helpers={row,button,group,id,demo};
  const options=eco.minerals?{...sections,...newSections}:sections;
  const pages={water:()=>waterPanel(eco.upkeep,eco.minerals),plants:()=>plantsPanel(eco.garden),food:()=>foodPanel(eco.garden),
    fish:()=>fishPanel(eco.fishLife,eco.upkeep)+(eco.community?'<p>'+communityAdvice(eco.community)+'</p>':''),
    minerals:()=>mineralPanel(eco,helpers),samples:()=>samplePanel(eco.waterSamples,button),
    planting:()=>plantingPanel(eco,helpers),welfare:()=>welfarePanel(eco,helpers,demo)+destinations.map(({target,issue})=>group(issue||'Cá đã sẵn sàng về '+itemsById[target].name+'.',
      button('releaseQuarantineTo','Nhập '+itemsById[target].name,{to:target,token:eco.welfare.quarantine.token},!!issue))).join('')};
  const content=pages[Object.hasOwn(options,tab)?tab:'water']();
  return `<details class="habitat-panel water-readings" data-room="${id}" data-demo="${demo}" ${prefs.habitatOpen?'open':''}><summary>Chăm hồ chuyên sâu</summary><label>Mục chăm sóc <select data-habitat-tab>${Object.entries(options).map(([k,v])=>`<option value="${k}" ${k===tab?'selected':''}>${v}</option>`).join('')}</select></label>${content}</details>`;
}
export function shopFishInfo(id,tankId,temp) {
  const p=speciesProfile(id);if(!p)return '';
  const warnings=[tankId&&p.needsLengthCm>swimLength(tankId)?'Khi lớn cần hồ dài hơn.':'',tankId?temperatureIssue(id,temp):''].filter(Boolean).join(' ');
  return `<p class="care-hint">Khi trưởng thành khoảng ${p.adultCm} cm trong game · nhiệt độ ${p.minTemp}–${p.maxTemp} °C. ${warnings}</p>`;
}
