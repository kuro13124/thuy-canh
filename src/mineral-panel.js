import {itemsById} from './catalog.js';
import {waterSources} from './mineral-water.js';

const number=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});

export function mineralPanel(eco,{row,button,group,id,demo}) {
  const m=eco.minerals;
  if(!m)return '';
  const n=value=>number.format(value);
  const full=eco.upkeep.levelPercent>=100;
  const source=waterSources[m.source];
  const replacement=id?`<button type="button" class="small-button" data-act="${demo?'demo-water':'water-care'}" data-tank="${id}" data-value="water-change">Thay 25% bằng nguồn đã chọn</button>`:'';
  const options=Object.entries(waterSources).map(([key,r])=>`<option value="&quot;${key}&quot;" ${key===m.source?'selected':''}>${r.name} · GH ${n(r.gh)} / KH ${n(r.kh)}</option>`).join('');
  const choose=`<label>Nguồn nước đã khử clo<select data-habitat-setting="setWaterSource">${options}</select></label>`;
  const ranges=m.hardnessIssues.map(h=>`${itemsById[h.id].name} hợp khoảng GH ${h.min}–${h.max} °dGH.`).join(' ');
  let warning='';
  if(m.bufferEmpty)warning='Kiềm dự trữ đã cạn. Vi sinh xử lý amoniac chậm hơn. Thay một phần nước có KH để bổ sung kiềm.';
  else if(m.bufferLow)warning='Kiềm dự trữ đang thấp. Theo dõi pH và kiểm tra KH của nước thay.';
  return `<dl class="habitat-readings">${row('Độ cứng GH',n(m.gh)+' °dGH')}${row('Độ kiềm KH',n(m.kh)+' °dKH')}${row('pH',n(m.pH))}${row('CO₂ hòa tan',n(m.co2)+' mg/L')}${row('NH₃ trong tổng amoniac',n(m.freeAmmoniaPercent)+'%')}${row('Nguy cơ do NH₃',m.ammoniaRisk+'/100')}</dl>`+
    (warning?`<p class="water-alert">${warning}</p>`:'')+(ranges?`<p>${ranges}</p>`:'')+
    group('Cây hút CO₂ khi có ánh sáng. Ban đêm CO₂ có thể tăng và pH giảm. Ở cùng lượng amoniac, nước ấm hơn hoặc pH cao hơn làm tăng tỷ lệ NH₃ độc.','')+
    choose+group(`Mỗi lần thay 25%, nước mới hòa với nước còn trong hồ. Nguồn đang chọn có GH ${n(source.gh)} và KH ${n(source.kh)}.`,replacement)+
    group('Nước bay hơi để lại khoáng. Nước RO bù phần nước đã mất. Châm bằng nguồn có khoáng nhiều lần có thể làm GH tăng dần và cặn bám nắp kính nhanh hơn.',
      button('topOff','Châm nước RO',undefined,full)+button('topOffSource','Châm bằng nước nguồn',undefined,full));
}
