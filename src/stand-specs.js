import {tankVariantsById} from './tank-variants.js';
export const standsByTank=Object.freeze({tank:'stand_cube',tank_long:'stand_long',tank_bow:'stand_bow'});
export const tankSetImage=id=>`fresh/sets/${id}.webp`;

export const studioStands=Object.freeze([
  ['stand_cube','Kệ hồ lập phương',120000,'Kệ gọn có ngăn dưới, vừa đáy hồ kính lập phương.'],
  ['stand_long','Kệ hồ suối dài',195000,'Kệ dài có ngăn kỹ thuật bên dưới mặt đỡ hồ suối.'],
  ['stand_bow','Kệ hồ kính cong',285000,'Kệ mặt cong theo đường kính trước của hồ lớn.']
].map(([id,name,price,description])=>Object.freeze({id,name,price,description,kind:'stand',color:'slate',icon:'Layers'})));
export const studioStandsById=Object.freeze(Object.fromEntries(studioStands.map(s=>[s.id,s])));

// All bottom mesh vertices must lie inside the deck perimeter at TankSeat.
// Usable centre-aligned decks measure 394.6 × 394.6 mm, 776.6 × 326.6 mm,
// and 851.6 × 421.6 mm plus the bowed front. A long shelf is too shallow for the cube.
const supportedTanks=Object.freeze({
  stand_cube:['tank'],
  stand_long:['tank_long'],
  stand_bow:['tank','tank_long','tank_bow']
});
const decks={stand_cube:[39.46,39.46],stand_long:[77.66,32.66],stand_bow:[85.16,42.16]};
export function standSupportsTank(standId,tankId){
  const tank=tankVariantsById[tankId],deck=decks[standId];
  if(tank&&deck)return tank.width<=deck[0]&&tank.depth<=deck[1]&&tank.litres<100;
  return Object.hasOwn(supportedTanks,standId)&&supportedTanks[standId].includes(tankId);
}
