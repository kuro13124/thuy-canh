import {itemsById} from './catalog.js';

const layers={surface:'Tầng mặt',middle:'Tầng giữa',bottom:'Tầng đáy'};
const modes={floating:'Rải nổi',sinking:'Viên chìm',split:'Chia nổi và chìm'};
const timeLabel=t=>new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});

export function welfarePanel(eco,{row,button,group},demo=false) {
  const w=eco.welfare;if(!w)return '';
  const choices=Object.entries(modes).map(([key,label])=>button('setFeedMode',label,key,key===w.feedMode)).join('');
  const fish=w.groups.map(g=>row(layers[g.layer]+' · '+g.count+' cá',g.reach+'%')).join('');
  const last=w.lastMeal?.groups.length?w.lastMeal.groups.map(g=>layers[g.layer].toLowerCase()+' '+g.share+'%').join(' · '):'';
  const food='<h3>Tầng kiếm ăn</h3>'+group('Chọn cách phân bố cùng một khẩu phần. Betta đón mồi trên mặt, còn cá chuột và chạch tìm thức ăn dưới đáy.',choices)+
    (fish?`<p>Khả năng tiếp cận thức ăn nếu cho ăn lúc này</p><dl class="habitat-readings">${fish}</dl>`:'<p>Khi có cá bơi tự do, bạn sẽ thấy phần thức ăn có thể tới từng nhóm.</p>')+
    (w.exposed?'<p>Cá chạch culi còn rụt rè khi hồ sáng và trống chỗ ẩn. Thêm cây, đặt hang hoặc rải viên chìm lúc đèn tắt.</p>':'')+
    (last?`<p>Bữa gần nhất lúc ${timeLabel(w.lastMeal.at)} · ${modes[w.lastMeal.mode]}. Lượng ăn so với phần dự kiến của từng nhóm là ${last}.</p>`:'');
  let station='<h3>Bể cách ly cá mới</h3>';
  if(!w.hasQuarantine)return food+station+group('Bộ bể có lọc đã ổn định, nước và vợt riêng. Mỗi lần theo dõi một cá mới trong 28 ngày của game.',button('fitQuarantine','Lắp bể cách ly'));
  const q=w.quarantine;
  if(!q){
    const bags=w.bagCandidates.map(f=>button('isolateBag','Cách ly '+itemsById[f.id].name.toLocaleLowerCase('vi'),f.index,false,`data-bag-start="${f.bagStart}"`)).join('');
    return food+station+group(bags?'Đưa cá sang bể riêng khi túi vận chuyển vẫn còn đóng.':'Bể đang trống. Chọn cách ly khi mua cá mới hoặc đưa túi cá chưa mở sang bể riêng.',bags);
  }
  const contents=`<dl class="habitat-readings">${row('Cá theo dõi',itemsById[q.id].name+' · '+q.lengthCm+' cm')}${row('Thời gian',Math.min(28,q.days)+' / 28 ngày')}${row('Nhật ký quan sát',q.observations+' ngày')}${row('Bữa gần nhất',q.lastFedAt===null?'Chưa cho ăn':timeLabel(q.lastFedAt))}${row('Lần thay nước',timeLabel(q.waterAt))}</dl>`;
  const foodIssue=eco.garden?.food?.spoiled||eco.garden?.food?.remaining<1;
  const care=button('feedQuarantine','Cho cá cách ly ăn · 1 muỗng',q.token,!q.canFeed||foodIssue)+
    button('waterQuarantine','Thay 25% nước bể cách ly',q.token,!q.canChangeWater)+
    button('observeQuarantine','Ghi quan sát',q.token,!q.canObserve);
  const note=q.lastNote?`<p>${timeLabel(q.lastObservedAt)} · ${q.lastNote}</p>`:'';
  station+=contents+note+group(foodIssue?'Hãy bổ sung thức ăn ở mục Hũ thức ăn.':q.waterDue?'Bể riêng đã đến lịch thay nước.':'Theo dõi dáng bơi, phản ứng lúc ăn và ghi lại vào các ngày khác nhau.',care)+
    group(q.releaseIssue||'Đã có thể chuyển cá sang hồ chính trong túi làm quen nước.',button('releaseQuarantine','Chuyển cá vào hồ chính',q.token,!!q.releaseIssue));
  if(demo&&q.days<28)station+='<p>Dùng nút Qua 7 ngày của hồ mẫu để thử các mốc theo dõi.</p>';
  return food+station;
}
