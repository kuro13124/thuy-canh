import {itemsById} from './catalog.js';
import {approaches,climateBands,mediaTypes,pipeParts,pipeDiameters,workshopView} from './aquarium-workshop.js';
import {activeRoomWeather} from './room-climate.js';

function select(label,name,choices,current){
  return `<label class="setup-field">${label}<select name="${name}">${Object.entries(choices).map(([id,name])=>
    `<option value="${id}" ${String(current)===id?'selected':''}>${name}</option>`).join('')}</select></label>`;
}
const options=values=>Object.fromEntries(values.map(n=>[n,n]));
const button=(label,action,value='',disabled=false)=>`<button type="button" class="small-button" data-act="studio-workshop-action" data-id="${action}" data-value="${value}" ${disabled?'disabled':''}>${label}</button>`;
const supply=(label,id,state)=>`<button class="small-button" data-act="${state.inventory[id]?'studio-setup':'buy'}" data-id="${id}">${state.inventory[id]?'Dùng ':'Mua '}${label}</button>`;
const form=(action,fields,label)=>`<form class="workshop-form" data-workshop="${action}">${fields}<button class="small-button" type="submit">${label}</button></form>`;
export function workshopPanel(state,tank){
  const view=workshopView(tank,tank.environment.cursor),eco=tank.ecology;
  const liveClimate=activeRoomWeather(tank.roomWeather,tank.environment.cursor);
  const hint={
    fish:'Để đáy trống nếu muốn hút cặn dễ, tăng lưu lượng và chọn lọc theo tải cá.',
    plants:'Dùng nền hoặc phân nền cho cây ăn rễ. Có thể để hồ không cá và bổ sung CO₂ theo đèn.',
    mixed:'Chừa chỗ bơi, đo oxy khi tắt đèn và cân đối cây với đàn cá.',
  };
  const style=view.approach??'mixed';
  const warnings=view.warnings.filter(w=>w.bad||w.oxygen||w.stress);
  const plants=tank.garden.patches.filter(p=>['rotala','ludwigia','bacopa'].includes(p.id));
  const filter=itemsById[tank.filterId],slots=filter?filter.mediaSlots-(tank.filters[tank.filterId]||0):0;
  const pipe=view.filter?.pipe,pump=view.filter?.pump,media=view.filter?.media||[];
  const temperatureOptions={off:'Tắt',...Object.fromEntries([18,19,20,21,22,23,24,25,26].map(n=>[n,n+' °C']))};
  return `<div class="workshop">
    <section class="panel"><h2>Hệ chơi</h2>
      <div class="life-actions">${Object.entries(approaches).map(([id,name])=>button(name,'setApproach',id,id===style)).join('')}</div>
      <p>${hint[style]}</p>
    </section>
    <section class="panel"><h2>Nhiệt độ và oxy</h2>
      <p>Nước <strong>${eco.upkeep.temperature} °C</strong> · Oxy ${eco.water.oxygen}/100</p>
      ${liveClimate?'<p>Phòng đang theo thời tiết · mục tiêu '+liveClimate.target.toLocaleString('vi-VN')+' °C.</p>':''}
      <button type="button" class="small-button" data-act="studio-weather">Thời tiết và mùa</button>
      ${form('setRoomClimate',select(liveClimate?'Nhiệt độ dự phòng':'Nhiệt độ phòng','value',{winter:'Mùa lạnh · 17 °C',indoor:'Trong nhà · 22 °C',summer:'Mùa nóng · 31 °C'},view.climate??'indoor'),liveClimate?'Lưu mức dự phòng':'Đổi nhiệt độ phòng')}
      <div class="life-actions">${view.hasChiller?form('setChiller',select('Chiller','value',temperatureOptions,view.chillerTarget??'off'),'Chỉnh chiller'):supply('chiller','supply_chiller',state)}
      ${eco.upkeep.hasHeater?form('setHeater',select('Máy sưởi','value',{off:'Tắt',...options([22,23,24,25,26,27,28,29,30])},eco.upkeep.heaterTarget??'off'),'Chỉnh sưởi'):supply('máy sưởi','supply_heater',state)}</div>
      ${warnings.length?`<ul>${warnings.map(w=>`<li>${itemsById[w.id].name} · ${w.min}–${w.max} °C${w.stress?' · stress nhiệt '+w.stress+'/100':''}${w.oxygen?' · oxy thấp':''}</li>`).join('')}</ul>`:''}
    </section>
    <section class="panel"><h2>Bơm, đường ống và vi sinh</h2>
      ${filter?`<p>${filter.name} · ${eco.water.turnover} vòng/giờ · Vi sinh ${eco.water.maturity}%</p>
        <div class="life-actions">${button(view.power===false?'Cấp điện lại':'Giả lập mất điện','switchSupplyPower',view.power===false)}
        ${supply('men vi sinh','supply_bacteria',state)}${view.seeded?'<span>Men đang hỗ trợ lọc</span>':''}</div>
        ${form('setPumpSpec',select('Kiểu bơm','type',{AC:'AC · lưu lượng cố định',DC:'DC · chỉnh lưu lượng'},pump?.type??'AC')+
          select('Công suất · vòng hồ/giờ','turnover',options([2,3,4,5,6,7,8]),pump?.turnover??4)+
          select('Tốc độ bơm DC · %','speed',options([25,50,75,100]),pump?.speed??100),'Lắp bơm')}
        ${['sump','canister','overhead'].includes(filter.id)?form('setPipePart',select('Đường kính · mm','mm',options(pipeDiameters),pipe?.mm??27)+
          select('Phụ kiện trên đường trả','part',pipeParts,pipe?.part??'straight')+
          select('Độ mở van · %','open',options([0,25,50,75,100]),pipe?.open??100),'Lắp đường ống'):''}
        ${slots?form('setMediaPack',Array.from({length:slots},(_,i)=>select('Ngăn '+(i+1),'media',{none:'Để trống',
          ...Object.fromEntries(Object.entries(mediaTypes).map(([id,m])=>[id,m.name]))},media[i]??'none')).join(''),'Lưu ngăn lọc'):''}
        <p>Matrix đã có ${tank.filters[tank.filterId]} phần. Gốm lỗ nhỏ và Matrix có thể giảm nitrat khi lọc đã ổn định.</p>`:'<p>Lắp lọc từ kho để chỉnh bơm, ống và ngăn vật liệu.</p>'}
    </section>
    <section class="panel"><h2>Cây và nền</h2>
      <p>${view.soilDays?'Phân nền còn hiệu lực '+view.soilDays+' ngày. ':''}Mức hấp thu của cây ${view.uptake.toFixed(1)}. Ráy bám giá thể, cây có rễ khỏe hưởng lợi từ phân nền, cây cắt cắm hút thêm chất từ nước.</p>
      <div class="life-actions">${supply('phân nền','supply_soil',state)}
      ${view.hasCo2?button(view.co2?'Tắt CO₂':'Bật CO₂','setCo2',!view.co2):supply('bộ CO₂','supply_co2',state)}</div>
      ${plants.map(p=>`<div class="life-actions"><span>${itemsById[p.id].name}</span>${button(p.bed?.placement==='emergent'?'Trồng ngập':'Đưa ngọn lên mặt nước','setEmergent',p.key)}</div>`).join('')}
    </section>
  </div>`;
}
