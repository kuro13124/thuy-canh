import {itemsById} from './catalog.js';

const corners={frontLeft:'góc trước trái',frontRight:'góc trước phải',backRight:'góc sau phải'};
const methods={hardscape:'bám trên đá',substrate:'rễ ở trong nền',buried:'gốc vùi sâu'};
const advice={
  rhizome:'Để thân rễ ngang lộ ra. Rễ nhỏ có thể bám đá hoặc ăn xuống nền.',
  moss:'Rêu Java có thể bám đá hoặc nằm thành thảm trên nền.',
  rosette:'Vùi rễ xuống nền, giữ cổ lá ở trên mặt nền.',
  runner:'Giữ cổ lá trên nền. Cây khỏe sẽ bò ngó và mọc chồi con.',
  stem:'Cắm phần gốc của thân vào nền để cây bén rễ.'
};
function condition(p) {
  if(p.condition==='rhizome-rot')return 'Thân rễ bị lấp. Lá gốc sẽ úa và bụi teo dần.';
  if(p.condition==='crown-rot')return 'Cổ lá bị lấp. Kéo cây lên đến ngang mặt nền.';
  if(p.condition==='roots-exposed')return 'Rễ đang ở ngoài nền. Bụi mất lá dần nếu tiếp tục buộc trên đá.';
  if(p.condition==='melting')return 'Lá cũ của tiêu thảo đang rữa sau khi đổi chỗ. Giữ gốc ổn định để cây ra lá nước.';
  if(p.condition==='settling')return 'Cây đang bén rễ, còn khoảng '+p.establishDays+' ngày để ổn định.';
  if(p.condition==='light-starved')return 'Cây đã hao lá sau nhiều ngày thiếu sáng. Kiểm tra công tắc, lịch đèn và nắp kính để cây hồi phục.';
  return 'Cây đã ổn định.';
}

export function plantingPanel(eco,{group,button}) {
  const bed=eco?.plantHabitat;
  if(!bed?.patches.length)return '<p>Trồng một cụm cây thủy sinh để chọn chỗ bám hoặc chăm rễ.</p>';
  return bed.patches.map(p=>{
    const hasCrown=p.group==='rosette'||p.group==='runner',hasBed=p.group==='stem'||hasCrown;
    const label=p.group==='moss'?'Đặt rêu trên nền':p.group==='rhizome'?'Cắm rễ, chừa thân rễ':hasCrown?'Cắm rễ, hở cổ lá':'Cắm thân vào nền';
    let actions='';
    if(p.placement!=='hardscape')actions+=button('anchorPlant','Buộc lên đá',p.key);
    if(p.placement!=='substrate')actions+=button('plantInGravel',label,p.key);
    if((hasCrown||p.group==='rhizome')&&p.placement!=='buried')actions+=button('buryBase',p.group==='rhizome'?'Vùi cả thân rễ':'Vùi sâu cổ lá',p.key);
    if(p.canTab)actions+=button('insertRootTab','Nhét viên dinh dưỡng ở gốc',p.key);
    const name=itemsById[p.id].name+(p.corner?' · '+corners[p.corner]:'');
    const capsule=p.rootTabDays?' Viên dưới nền còn '+p.rootTabDays+' ngày.':hasBed&&p.placement==='substrate'?' Có thể bổ sung dinh dưỡng ngay tại gốc.':'';
    const method=p.group==='moss'&&p.placement==='substrate'?'nằm trên nền':methods[p.placement];
    const status='<strong>'+name+'</strong> · '+method+'. '+condition(p)+' '+advice[p.group]+capsule;
    let clump=group(status,actions);
    if(p.runnerPercent!==null){
      const copy=bed.runnerReady?'Chồi con đã có rễ riêng.':p.runnerPercent?'Chồi cỏ lươn đang ra rễ · '+p.runnerPercent+'%.':'Đợi bụi mẹ đủ rậm và có ánh sáng để ra ngó.';
      const places=bed.runnerReady?bed.freeCorners.map(c=>button('separateRunner','Tách chồi ra '+corners[c],c)).join(''):'';
      clump+=group(copy+(bed.runnerReady&&!bed.freeCorners.length?' Các góc tách cây đã kín.':''),places);
    }
    return clump;
  }).join('');
}
