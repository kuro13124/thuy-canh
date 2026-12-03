// Conditioned, temperature-matched freshwater recipes used by the game.
export const waterSources=Object.freeze({
  soft:{name:'Nước mềm',gh:3,kh:1.5},
  standard:{name:'Nước trung bình',gh:8,kh:5},
  hard:{name:'Nước cứng',gh:16,kh:10}
});
const sourceCO2=4;
const volume=tank=>tank.upkeep.level/100;
const round1=n=>Math.round(n*10)/10;
const round2=n=>Math.round(n*100)/100;
const eps=1e-9;

export function startMineralWater(tank) {
  if(!tank?.environment?.water||tank.upkeep?.level==null||tank.minerals)return;
  // An upgraded tank starts at the standard concentration at its actual level.
  const v=volume(tank),{gh,kh}=waterSources.standard;
  tank.minerals={source:'standard',ghMass:gh*v,khMass:kh*v,co2:sourceCO2};
}

export function setWaterSource(tank,id) {
  if(!tank?.minerals||typeof id!=='string'||!Object.hasOwn(waterSources,id))
    throw new Error('Chọn một nguồn nước đã xử lý cho hồ.');
  tank.minerals.source=id;
}

export function topOffMinerals(tank,withSource) {
  const m=tank.minerals;
  if(!m)return;
  const v=volume(tank),added=1-v;
  if(withSource){
    const recipe=waterSources[m.source];
    m.ghMass+=recipe.gh*added;
    m.khMass+=recipe.kh*added;
  }
  m.co2=m.co2*v+sourceCO2*added;
}

export function mixPouredMinerals(tank,withSource,retained,added) {
  const m=tank.minerals;
  if(!m)return;
  const recipe=waterSources[m.source];
  m.ghMass=m.ghMass*retained+(withSource?recipe.gh*added:0);
  m.khMass=m.khMass*retained+(withSource?recipe.kh*added:0);
  m.co2=(m.co2*volume(tank)*retained+sourceCO2*added)/(volume(tank)*retained+added);
}

export function replaceMinerals(tank,fraction) {
  const m=tank.minerals;
  if(!m)return;
  const recipe=waterSources[m.source],added=volume(tank)*fraction;
  m.ghMass=m.ghMass*(1-fraction)+recipe.gh*added;
  m.khMass=m.khMass*(1-fraction)+recipe.kh*added;
  m.co2=m.co2*(1-fraction)+sourceCO2*fraction;
}

// These two reserve bands are calibrated in degrees times the nominal tank
// volume. Both edges depend on actual ammonia oxidation, never elapsed time alone.
export function bufferSupport(tank) {
  const m=tank.minerals;
  if(!m||m.khMass>1+eps)return 1;
  return m.khMass>eps?.45:.1;
}

export function bufferInterval(m,oxidationRate) {
  const draw=.018*oxidationRate;
  if(!m||!draw||m.khMass<=eps)return Infinity;
  return (m.khMass-(m.khMass>1+eps?1:0))/draw;
}

export function useBuffer(m,oxidized) {
  m.khMass=Math.max(0,m.khMass-.018*oxidized);
  if(m.khMass<eps)m.khMass=0;
}

const ghRanges={guppy:[8,18],molly:[8,18],discus:[4,12],platy:[4,12],swordtail:[4,12]};

export function mineralWaterView(tank) {
  const m=tank?.minerals;
  if(!m)return null;
  const v=volume(tank),gh=m.ghMass/v,kh=m.khMass/v;
  // Carbonate-only game water: pH follows both alkalinity and dissolved CO2.
  // The small background alkalinity bounds the extrapolation near exhaustion.
  const pH=Math.min(9,Math.max(5.5,7+Math.log10(3*Math.max(.08,kh)/m.co2)));
  const pKa=.09018+2729.92/(273.2+tank.upkeep.temperature);
  const fraction=1/(1+10**(pKa-pH));
  const total=tank.environment.water.ammonia/v;
  // Ammonia in this game is an index; the equilibrium fraction has units of %,
  // while the risk score is a gameplay scale and is never shown as mg/L.
  const ammoniaRisk=Math.min(100,Math.round(total*fraction*100));
  const ranges=[];
  for(const id of new Set(tank.fish)){
    const range=ghRanges[id];
    if(range&&(gh<range[0]-.05||gh>range[1]+.05))ranges.push({id,min:range[0],max:range[1]});
  }
  const source=waterSources[m.source];
  return {source:m.source,sourceGh:source.gh,sourceKh:source.kh,gh:round1(gh),kh:round1(kh),pH:round2(pH),co2:round1(m.co2),
    freeAmmoniaPercent:round2(100*fraction),ammoniaRisk,bufferLow:bufferSupport(tank)<1,bufferEmpty:m.khMass<=eps,hardnessIssues:ranges};
}
