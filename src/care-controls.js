import {itemsById} from './catalog.js';
import {lamps} from './lighting.js';

const tabs=[['food','Bữa ăn'],['light','Đèn hồ'],['brood','Cá con']];
const portions=[['small','Ít'],['normal','Vừa'],['large','Nhiều']];
const timeLabel=time=>new Date(time).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'});
const dateLabel=time=>new Date(time).toLocaleDateString('vi-VN',{day:'numeric',month:'numeric',timeZone:'Asia/Ho_Chi_Minh'});

function choice(label,key,value,selected) {
  return `<button type="button" class="life-choice" data-act="life" data-value="${key}" data-option="${value}" aria-pressed="${selected}">${label}</button>`;
}
function button(label,action,enabled=true,option='') {
  return `<button type="button" class="small-button" data-act="life" data-value="${action}" data-option="${option}" ${enabled?'':'disabled'}>${label}</button>`;
}
function meals(w,selected,canFeed,nextMeal,hasFish,foodIssue) {
  const excess=w.leftovers>0&&w.leftovers<1?'&lt;1':Math.round(w.leftovers);
  return `<div class="life-facts"><span>Độ no <b>${hasFish?w.satiety+'%':'Chưa có cá'}</b></span><span>Thức ăn thừa <b>${excess}/100</b></span></div>
    ${hasFish?`<div class="life-options"><span>Khẩu phần</span><div role="group" aria-label="Khẩu phần">${portions.map(([v,label])=>choice(label,'portion',v,v===selected)).join('')}</div></div>`:''}
    <p>${w.canSkim?'Hạt còn nằm trên nền. Vớt sớm để chúng không phân hủy trong nước.':w.limitedAppetite?'Đàn đang ăn ít. Xem cá còn trong túi, cá bột phụ thuộc bố mẹ và kiểm tra chất lượng nước trước khi rải.':hasFish?'Nhìn độ no trước khi rải. Cá đã no có thể bỏ lại thức ăn ngay cả khi đến lượt cho ăn.':'Khi thả cá vào hồ, bạn có thể chọn khẩu phần cho đàn.'}</p>
    <div class="life-actions">${hasFish?button(foodIssue||(canFeed?'Rải thức ăn':`Bữa sau lúc ${timeLabel(nextMeal)}`),'serve',canFeed&&!foodIssue):''}${button('Vớt thức ăn thừa','skim',w.canSkim)}</div>`;
}
function lampChoice(label,setting,value,selected) {
  return `<button type="button" class="life-choice" data-act="lamp-control" data-setting="${setting}" data-option="${value}" aria-pressed="${selected}">${label}</button>`;
}
function lighting(w,now,light,demo) {
  const active=light?.active||'',fixture=itemsById[active];
  const mode=light?.mode??'timer';
  const choices=demo?lamps:lamps.filter(l=>light?.owned.includes(l.id));
  const emptyLabel=light?.builtIn===false?'Chưa lắp đèn':'Đèn cơ bản của hồ';
  if(light?.builtIn===false&&!active&&!choices.length)
    return '<p>Hồ đang nhận ánh sáng trong phòng. Lắp đèn từ kho để bật, tắt hoặc hẹn giờ.</p><button class="inline-action" data-act="shop-lamps">Xem đèn trong cửa hàng</button>';
  const equipment=`<div class="lamp-controls" data-mounted="${active}">
    ${choices.length?`<label>Đèn đang lắp<select data-lamp-equip><option value="">${emptyLabel}</option>${choices.map(l=>`<option value="${l.id}" ${active===l.id?'selected':''}>${l.name}</option>`).join('')}</select></label>`:'<span>'+emptyLabel+'</span>'}
    ${fixture?`<div class="life-options"><span>Công tắc</span><div role="group" aria-label="Công tắc đèn">${lampChoice('Bật ngay','mode','on',mode==='on')}${lampChoice('Tắt đèn','mode','off',mode==='off')}${lampChoice('Hẹn giờ','mode','timer',mode==='timer')}</div></div>
      ${fixture.levels.length>1?`<div class="life-options"><span>Mức sáng</span><div role="group" aria-label="Mức sáng">${fixture.levels.map(v=>lampChoice(v+'%','level',v,light.level===v)).join('')}</div></div>`:''}`:''}
    ${demo?'':'<button class="inline-action" data-act="shop-lamps">Xem đèn trong cửa hàng</button>'}</div>`;
  const schedule=mode==='timer'?`
    <div class="dayline" aria-hidden="true"><i style="left:${100*w.lightStart/24}%;width:${100*w.lightHours/24}%"></i><b style="left:${100*w.localHour/24}%"></b></div>
    <p>Lịch sáng từ ${String(w.lightStart).padStart(2,'0')}:00 đến ${String(w.lightEnd).padStart(2,'0')}:00.</p>
    <div class="life-options"><span>Chiếu sáng mỗi ngày</span><div role="group" aria-label="Số giờ sáng mỗi ngày">${[8,10,14].map(h=>choice(h+' giờ','light',h,w.lightHours===h)).join('')}</div></div>`:
    fixture?`<p>${mode==='on'?'Đèn sáng liên tục đến khi bạn tắt hoặc chọn hẹn giờ.':'Đèn sẽ sáng lại khi bạn bật hoặc chọn hẹn giờ.'}</p>`:'';
  return `<div class="life-facts"><span>Đèn ${w.lightOn?'đang sáng':'đang tắt'} <b>${timeLabel(now)}</b></span><span>Giờ Việt Nam</span></div>
    ${equipment}${schedule}${light?.lit&&light.dimmed?'<p>Đèn đang hạ sáng để cá làm quen với hồ.</p>':''}`;
}
function breeding(b,demo,now,sparse) {
  const species=itemsById[b.speciesId]?.name||'';
  const parents=b.adults.map(a=>`${itemsById[a.speciesId].name} · ${a.male} trống, ${a.female} mái`).join('<br>');
  let facts='',actions='';
  if(b.stage==='idle'){
    facts=parents||'Bảy màu, đuôi kiếm, cá mún và bình tích là những loài đẻ con trong game.';
    actions=b.eligible.map(id=>button('Ghép '+itemsById[id].name.toLocaleLowerCase('vi'),'pair',!b.pairWaterWarning,id)).join('');
    if(b.pairWaterWarning)facts+='<br>'+b.pairWaterWarning;
    if(b.waitingInBag)facts+='<br>Đợi cá bố mẹ ra khỏi túi thuần nước trước khi ghép.';
    else if(!b.eligible.length)facts+='<br>Cần một cá trống và một cá mái trưởng thành cùng loài trong hồ để ghép.';
    if(b.lastEvent?.kind==='release')facts+='<br>Lứa vừa nuôi đã nhập đàn trong hồ.';
  }else if(b.stage==='pregnant'){
    facts=`${species} mái đang mang thai. Dự kiến sinh ngày ${dateLabel(b.dueAt)}. Lưới có ngăn riêng cho cá bột khi mới đẻ.`;
  }else{
    facts=`${species} · ${b.count} cá con còn trong lứa${b.losses?` · ${b.losses} con đã bị ăn`:''}. `;
    facts+=b.stage==='ready'?'Cá con đã lớn. Mỗi con cần một chỗ trống để nhập đàn.':`Dự kiến đủ lớn ngày ${dateLabel(b.readyAt)}. Cá lớn có thể ăn cá bột. Bụi cây giúp cá bột trốn, lưới ngăn cá lớn tiếp cận.`;
    actions+=button('Ngắm cá con trong hồ','see');
    if(b.stage==='ready'&&!b.canRelease)facts+=' Chuyển bớt cá lớn sang hồ khác để có chỗ.';
    if(b.stage==='ready')actions+=button('Cho cá con nhập đàn','release',b.canRelease);
  }
  if(b.stage==='idle'&&b.lastEvent?.kind==='loss')facts+='<br>Đàn cá lớn đã ăn hết lứa con trước.';
  if(b.stage==='idle'&&b.lastEvent?.kind==='mother-lost')facts+='<br>Lứa trước dừng lại khi cá mái bị săn.';
  if(b.stage==='idle'&&b.lastEvent?.kind==='moved')facts+='<br>Cá mái đã chuyển hồ. Lứa đang được theo dõi ở hồ nhận.';
  const target=b.stage==='pregnant'?b.dueAt:b.stage==='fry'?b.readyAt:null;
  return `<div class="life-facts"><span>${({idle:'Đàn bố mẹ',pregnant:'Cá mái mang thai',fry:'Cá bột',ready:'Cá con đã lớn'})[b.stage]}</span><b>${b.net?'Đã gắn lưới':'Chưa gắn lưới'}</b></div>
    <p>${facts}</p><div class="life-actions">${actions}${typeof sparse==='boolean'?button(sparse?'Trồng lại bụi cây mẫu':'Thử hồ mẫu ít cây','cover'):''}${button(b.net?'Tháo lưới dưỡng':'Gắn lưới dưỡng cá con','net',true,b.net?'off':'on')}${demo&&target&&target>now?button(b.stage==='pregnant'?'Đến ngày sinh':'Đến ngày cá lớn','jump'):''}</div>`;
}
export function lifePanel({tankId,ecology,tab='food',portion='normal',demo=false,now,canFeed,nextMeal,hasFish,sparse,foodIssue='',freeFeeding=false}) {
  const w=ecology?.husbandry,b=ecology?.breeding;
  if(!w||!b)return '';
  const food=ecology.garden?.food;
  const freeMeal=freeFeeding?`<div class="life-facts"><span>Hũ thức ăn <b>${food?.spoiled?'Đã hỏng':(food?.remaining??0).toLocaleString('vi-VN')+' muỗng'}</b></span><span>Độ no <b>${hasFish?w.satiety+'%':'Chưa có cá'}</b></span></div>
    ${w.lastSpoons===undefined?'':`<p>Lần rải gần nhất · ${w.lastSpoons.toLocaleString('vi-VN')} muỗng. Cá ăn khoảng ${w.eatenSpoons.toLocaleString('vi-VN',{maximumFractionDigits:2})} muỗng, dư ${w.uneatenSpoons.toLocaleString('vi-VN',{maximumFractionDigits:2})} muỗng.</p>`}
    <p>${w.canSkim?'Có hạt dư trên đáy. Bạn có thể vớt trước khi chúng phân hủy.':'Bạn chọn số muỗng cho mỗi lần rải. Cá ăn theo độ đói và phần còn lại chìm xuống nền.'}</p>
    <div class="life-actions"><button class="small-button" data-act="studio-feed">Rải thức ăn</button><button class="small-button" data-act="studio-food-shop">Mua thức ăn</button>${button('Vớt thức ăn thừa','skim',w.canSkim)}</div>`:'';
  return `<section class="life-panel" data-life-tank="${tankId}" data-life-demo="${demo}">
    <div class="life-tabs" role="group" aria-label="Chăm sóc theo chủ đề">${tabs.map(([v,label])=>choice(label,'tab',v,tab===v)).join('')}</div>
    <div class="life-body">${tab==='food'?freeMeal||meals(w,portion,canFeed,nextMeal,hasFish,foodIssue):tab==='light'?lighting(w,now,ecology.lighting,demo):breeding(b,demo,now,sparse)}</div></section>`;
}
