import {nachatStock,nachatStockById} from './nachat-stock.js';

// Targets guide in-game husbandry. Social companions do not all swim in formation.
const profiles={};
function define(ids,style,target,label,advice){
  for(const id of ids.split(' '))profiles[id]={style,target,label,advice};
}
define('neon cardinal ember rummy harlequin zebra tiger_barb cherry_barb roseline glass_catfish rainbowfish white_cloud black_skirt black_neon odessa_barb','shoal',5,'Bơi đàn','Giữ bạn cùng loài để đàn đổi hướng cùng nhau.');
define('chili_rasbora','shoal',6,'Bơi đàn','Cá trâm ớt nhỏ, nên nuôi thành nhóm cùng loài có cây che.');
define('cory_panda bronze_cory kuhli clown_loach','bottom',5,'Nhóm tầng đáy','Tụ gần bạn cùng loài nhưng vẫn tách ra tìm mồi trên nền.');
define('guppy platy molly swordtail','loose',3,'Nhóm lỏng','Đi cùng bạn rồi tách ra kiếm ăn. Khi nuôi lẫn giới, ưu tiên nhiều cá mái hơn cá trống.');
define('discus','loose',5,'Nhóm lỏng','Cá đĩa thường sống nhóm. Một cặp sinh sản đã hình thành có thể tách ra chăm con.');
define('goldfish','social',0,'Bơi tự do theo bạn','Cá vàng tương tác với bạn cùng hồ và có thể tách ra sục nền.');
define('ram kribensis bolivian_ram angelfish','pair',0,'Có thể ghép cặp','Khi ghép cặp, cá có thể giữ một khu vực riêng, nhất là lúc sinh sản.');
define('betta','territory',0,'Giữ lãnh thổ','Mỗi hồ trong game nuôi một betta trống. Chọn chỗ yên, ít dòng xiết.');
define('dwarf_gourami honey_gourami pearl_gourami','territory',0,'Giữ khoảng riêng','Cá bơi quanh một khu vực, cá trống có thể giữ lãnh thổ.');
define('snakehead datnoid oscar','hunter',0,'Săn mồi','Kích thước con mồi và không gian quan trọng khi chọn bạn cùng hồ.');
define('bristlenose','forage',0,'Kiếm ăn tầng đáy','Để chỗ trú và chỗ kiếm ăn sát nền cho từng con.');
const modelsForSocial={shoal:'neon',bottom:'cory_panda',pair:'ram',territory:'pearl_gourami',
  loose:'discus',social:'goldfish',hunter:'oscar'};
for(const {id,social} of nachatStock)profiles[id]=profiles[modelsForSocial[social]];
export const socialProfile=id=>profiles[id]??null;
export const schoolTarget=id=>socialProfile(id)?.target??0;
export function shoalHeight(id,turn,offset,relativeLength) {
  const layer=nachatStockById[id]?.layer;
  const nearBed=layer==='bottom'||socialProfile(id)?.style==='bottom';
  const centre=nearBed?.12:layer==='surface'?.85:.66;
  return centre+(nearBed?.025:.055)*Math.sin(turn*1.4)+offset*relativeLength*(nearBed?.15:.77);
}
export function shoalMotion(id,count) {
  const p=socialProfile(id);
  if(!p||count<2||['hunter','forage','territory'].includes(p.style))return 0;
  if(p.style==='social'||p.style==='pair')return .32;
  const fit=count>=p.target?1:.37;
  return fit*(p.style==='loose'?.50:p.style==='bottom'?.75:.93);
}

// Film at the surface drifts. A sinking wafer reaches the substrate first.
export function foodFallRate(mode,index) {
  if(mode==='floating')return .012;
  if(mode==='sinking')return .24;
  if(mode==='split')return index%2===0?.012:.24;
  return .11;
}

export function territoryIssue(fishIds,fishId) {
  return fishId==='betta' && fishIds.includes('betta')
    ? 'Hồ này đã có một betta trống. Hãy chọn hồ khác cho con thứ hai.'
    : '';
}
