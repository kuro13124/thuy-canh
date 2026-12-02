// A larger exposed bed of organic material supports more simultaneous decay.
// Integrate only to the next change in exposed area so reopening the game
// halfway through an interval does not change how much food decomposes.
export function foodDecayBand(scraps,studio){
  if(scraps<=1e-7)return {rate:0,hours:Infinity};
  if(studio&&scraps>250+1e-7)return {rate:16,hours:(scraps-250)/16};
  if(studio&&scraps>50+1e-7)return {rate:8,hours:(scraps-50)/8};
  return {rate:4,hours:scraps/4};
}

export function decomposedFood(scraps,hours,studio){
  let remaining=scraps,elapsed=0;
  while(remaining>1e-7&&elapsed<hours){
    const band=foodDecayBand(remaining,studio),step=Math.min(band.hours,hours-elapsed);
    remaining=Math.max(0,remaining-step*band.rate);elapsed+=step;
  }
  return scraps-remaining;
}
