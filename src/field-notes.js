import {waterView} from './water.js';
import {mineralWaterView} from './mineral-water.js';

export const sampleFields=[
  ['pH','pH'],['gh','GH (°dGH)'],['kh','KH (°dKH)'],['temperature','Nhiệt độ (°C)'],
  ['ammonia','Amoniac /100'],['nitrite','Nitrit /100'],['nitrate','Nitrat /100'],['oxygen','Oxy /100']
];

function currentSample(tank,time){
  const {pH,gh,kh,source}=mineralWaterView(tank);
  const {ammonia,nitrite,nitrate,oxygen}=waterView(tank);
  const temperature=Math.round(10*tank.upkeep.temperature)/10;
  return {time,source,pH,gh,kh,temperature,ammonia,nitrite,nitrate,oxygen};
}
export function takeWaterSample(tank,time){
  const sample=currentSample(tank,time),previous=tank.waterSamples[0];
  if(previous?.time===time&&sampleFields.every(([key])=>previous[key]===sample[key])&&previous.source===sample.source)
    throw new Error('Bạn vừa ghi mẫu nước này.');
  tank.waterSamples.unshift(sample);
  if(tank.waterSamples.length>8)tank.waterSamples.pop();
}
const number=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const timeLabel=value=>new Date(value).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
export function samplePanel(notes,button){
  const [last,prior]=notes;
  const head='<p>Ghi mẫu trước và sau khi thay nước hoặc chỉnh thiết bị để so sánh. Mỗi hồ lưu tám mẫu gần nhất.</p>'+button('takeWaterSample','Ghi mẫu nước');
  if(!last)return head;
  const table=`<div class="sample-table"><table><caption>Hai lần đo gần nhất</caption><thead><tr><th scope="col">Chỉ số</th>${prior?'<th scope="col">'+timeLabel(prior.time)+'</th>':''}<th scope="col">${timeLabel(last.time)}</th></tr></thead><tbody>${sampleFields.map(([key,name])=>`<tr><th scope="row">${name}</th>${prior?'<td>'+number.format(prior[key])+'</td>':''}<td>${number.format(last[key])}</td></tr>`).join('')}</tbody></table></div>`;
  const older=notes.slice(2).map(s=>`<li>${timeLabel(s.time)} · pH ${number.format(s.pH)} · KH ${number.format(s.kh)} °dKH · nitrat ${s.nitrate}/100</li>`).join('');
  return head+table+(older?`<details><summary>Các mẫu trước</summary><ul>${older}</ul></details>`:'');
}
