import {tankVariantsById} from './tank-variants.js';
export const standsByTank=Object.freeze({tank:'stand_cube',tank_long:'stand_long',tank_bow:'stand_bow'});
export const tankSetImage=id=>`fresh/sets/${id}.webp`;

// Deck width, straight-sided depth and height are in cm. Bow is the additional
// depth at the centre of a curved front. Load ratings are gameplay values.
const designs=[
  ['stand_nano_post','Đôn gỗ nano 34',135000,'Dáng trụ gọn, mặt gỗ sồi và đế thu vào.',34,34,67,65,'pedestal','M_WhiteOak',7],
  ['stand_cube_cane','Tủ mây vuông 41',245000,'Cánh mây thoáng, viền gỗ ấm và khoang lọc phía sau.',41,41,71,95,'cane','M_Teak',9],
  ['stand_low_forge','Kệ sắt hai tầng 49',210000,'Khung thép sơn đen, tầng dưới thoáng để đặt thiết bị.',49,32,59,90,'steel','M_Walnut',17],
  ['stand_clear_oak','Tủ sồi 64',355000,'Hai cánh gỗ phẳng, khe mở tay âm và khoang kỹ thuật.',64,36,72,140,'cabinet','M_WhiteOak',10],
  ['stand_stream_steel','Kệ thép giằng chéo 82',395000,'Mặt gỗ tối, khung thép và giằng chéo sau lưng.',82,36,70,185,'braced','M_Walnut',16],
  ['stand_bow_walnut','Tủ cong óc chó 89',565000,'Mặt kệ và chân đế uốn theo kính cong, viền kim loại xước.',89,44,73,265,'bow','M_Walnut',9,10],
  ['stand_matte94','Tủ trắng mờ 94',535000,'Tủ hai cánh trắng mờ, đế đen và lỗ luồn ống phía sau.',94,49,74,285,'cabinet','ivory',10],
  ['stand_slat96','Tủ nan gỗ 96',640000,'Cánh nan gỗ với khe thoáng và tay nắm kim loại sẫm.',96,51,76,310,'slat','M_Teak',11],
  ['stand_alloy124','Kệ nhôm định hình 124',745000,'Khung nhôm có rãnh, sáu chân tăng chỉnh và tầng kỹ thuật thấp.',124,54,79,445,'alloy','M_Walnut',16],
  ['stand_walnut126','Tủ gỗ ba cánh 126',890000,'Ba cánh vân óc chó, mặt đỡ liền và đế chìm.',126,56,77,470,'cabinet','M_Walnut',10]
];
export const standDesigns=Object.freeze(Object.fromEntries(designs.map(([id,, , ,width,depth,height,maxLoad,style,finish,shelfHeight,bow=0])=>
  [id,Object.freeze({width,depth,height,maxLoad,style,finish,shelfHeight,bow})])));

export const studioStands=Object.freeze([
  ['stand_cube','Kệ hồ lập phương',120000,'Kệ gọn có ngăn dưới, vừa đáy hồ kính lập phương.'],
  ['stand_long','Kệ hồ suối dài',195000,'Kệ dài có ngăn kỹ thuật bên dưới mặt đỡ hồ suối.'],
  ['stand_bow','Kệ hồ kính cong',285000,'Kệ mặt cong theo đường kính trước của hồ lớn.'],
  ...designs
].map(([id,name,price,description])=>Object.freeze({id,name,price,description,kind:'stand',color:'slate',icon:'Layers'})));
export const studioStandsById=Object.freeze(Object.fromEntries(studioStands.map(s=>[s.id,s])));

// All bottom mesh vertices must lie inside the deck perimeter at TankSeat.
// Usable centre-aligned decks measure 394.6 × 394.6 mm, 776.6 × 326.6 mm,
// and 851.6 × 421.6 mm plus the bowed front. A long shelf is too shallow for the cube.
const legacyTanks=Object.freeze({
  tank:{width:38,depth:38,height:38},
  tank_long:{width:76.2,depth:31.2,height:32},
  tank_bow:{width:83.5,depth:40.5,height:48.1,bow:9}
});
const legacyDecks=Object.freeze({
  stand_cube:{width:39.46,depth:39.46,shelfHeight:5.5},
  stand_long:{width:77.66,depth:32.66,shelfHeight:5.6},
  stand_bow:{width:85.16,depth:42.16,bow:9,shelfHeight:6.4}
});
export const standDeck=id=>Object.hasOwn(standDesigns,id)?standDesigns[id]:Object.hasOwn(legacyDecks,id)?legacyDecks[id]:null;
export const tankBase=id=>Object.hasOwn(legacyTanks,id)?legacyTanks[id]:Object.hasOwn(tankVariantsById,id)?tankVariantsById[id]:null;

// Full water volume plus allowances for glass and hardscape, independent
// of the current fill level, so a valid setup can always be filled later.
function filledMass({width,depth,height,bow=0}){
  const area=width*(depth+bow*2/3);
  const glassArea=area+2*height*(width+depth+bow);
  const glassThickness=Math.min(1.2,.5+width*.005);
  return area*height/1000+glassArea*glassThickness*.0025+area*.002;
}

export function standSupportsTank(standId,tankId){
  const tank=tankBase(tankId),deck=standDeck(standId);
  if(!tank||!deck||tank.width>deck.width||tank.depth>deck.depth)return false;
  // Both fronts use a parabolic profile. A narrower tank's front is tested
  // across its entire width on the larger deck, including the midpoint.
  if(tank.depth/2+(tank.bow??0)>deck.depth/2+(deck.bow??0))return false;
  return deck.maxLoad===undefined ? tank.litres===undefined||tank.litres<100 : filledMass(tank)<=deck.maxLoad;
}
