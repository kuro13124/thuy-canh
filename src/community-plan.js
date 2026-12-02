import {itemsById} from './catalog.js';
import {speciesProfile,swimLength} from './fish-life.js';

// Each species keeps its in-game adult size and temperature profile in fish-life.
// An empty interval means that no single heater setting suits the whole community.
export function communityPlan(tankId,fishIds) {
  const species=[...new Set(fishIds)].filter(id=>speciesProfile(id));
  if(!species.length)return null;
  const coldest=species.reduce((a,b)=>speciesProfile(a).maxTemp<=speciesProfile(b).maxTemp?a:b);
  const warmest=species.reduce((a,b)=>speciesProfile(a).minTemp>=speciesProfile(b).minTemp?a:b);
  const min=speciesProfile(warmest).minTemp,max=speciesProfile(coldest).maxTemp;
  return {coldest,warmest,min,max,tooLarge:species.filter(id=>speciesProfile(id).needsLengthCm>swimLength(tankId))};
}

export function communityAdvice(plan) {
  if(!plan)return '';
  const details=plan.min>plan.max
    ?[`${itemsById[plan.coldest].name} hợp nước đến ${plan.max} °C, còn ${itemsById[plan.warmest].name} cần từ ${plan.min} °C. Hãy bố trí hai hồ có nhiệt độ riêng.`]
    :[`Khoảng nhiệt chung cho đàn là ${plan.min===plan.max?plan.min:plan.min+'–'+plan.max} °C.`];
  if(plan.tooLarge.length)details.push('Khi trưởng thành, '+plan.tooLarge.map(id=>itemsById[id].name).join(', ')+' cần hồ dài hơn để bơi.');
  return details.join(' ');
}
