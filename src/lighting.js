const HOUR=3_600_000, DAY=24*HOUR;
export const lightStartHour=8;
export const acclimationDim=.35;

export const lamps=Object.freeze([
  {id:'lamp_clip',name:'Đèn LED kẹp',price:35000,watts:5,kelvin:4500,strength:.75,tint:0xffdab9,
    levels:[100],coverage:[1,.76,.55],description:'Đèn cổ ngỗng ánh ấm, tập trung vào một góc hồ. Hợp hồ nhỏ và cây ưa sáng nhẹ.'},
  {id:'lamp_bar',name:'Đèn LED thanh',price:80000,watts:12,kelvin:6500,strength:1.15,tint:0xf4f8ff,
    levels:[50,75,100],coverage:[1,1,.82],description:'Thanh LED ánh trắng trải sáng dọc hồ. Có ba mức sáng để cân bằng cây và rêu.'},
  {id:'lamp_planted',name:'Đèn LED thủy sinh toàn phổ',price:145000,watts:22,kelvin:7000,strength:1.65,tint:0xffe6eb,
    levels:[25,50,75,100],coverage:[1,1,.96],description:'Tấm LED phổ rộng phủ tán cây, có bốn mức sáng từ 25% đến 100%. Sáng mạnh kéo dài cũng thúc đẩy rêu.'}
].map(lamp=>Object.freeze({...lamp,kind:'lamp',color:'gold',levels:Object.freeze(lamp.levels),coverage:Object.freeze(lamp.coverage)})));
export const lampsById=Object.freeze(Object.fromEntries(lamps.map(l=>[l.id,l])));
const tankWidth={tank:0,tank_long:1,tank_bow:2};

export function coverTransmissionPercent(scale) {
  return 100-.52*Math.min(100,Math.max(0,scale??0));
}

// Hours of light and their first moment over a repeating Vietnamese timer.
// Keeping time relative to the current day avoids loss of precision at large epochs.
export function lightExposure(from,duration,lightHours) {
  const offset=((from/HOUR+7-lightStartHour)%24+24)%24;
  function integrals(end) {
    const days=Math.floor(end/24),tail=Math.min(lightHours,end-days*24);
    return {hours:days*lightHours+tail,
      moment:24*lightHours*days*(days-1)/2+days*lightHours**2/2+24*days*tail+tail**2/2};
  }
  const first=integrals(offset),last=integrals(offset+duration);
  const hours=last.hours-first.hours;
  return {hours,moment:last.moment-first.moment-offset*hours};
}

export function buyLamp(tank,id) {
  if(!tank?.environment?.husbandry||typeof id!=='string'||!Object.hasOwn(lampsById,id))throw new Error('Hãy chọn hồ và mẫu đèn hợp lệ.');
  if(tank.lighting&&Object.hasOwn(tank.lighting.owned,id))throw new Error('Hồ đã sở hữu mẫu đèn này.');
  if(!tank.lighting){
    const end=tank.environment.cursor,start=tank.garden?Math.min(end,tank.garden.nextDay-DAY):end;
    // Preserve the built-in light received since the most recent garden tick.
    const legacyDose=lightExposure(start,(end-start)/HOUR,tank.environment.husbandry.lightHours).hours*coverTransmissionPercent(tank.upkeep?.coverScale)/100;
    tank.lighting={active:null,owned:{},gardenDose:legacyDose};
  }
  tank.lighting.owned[id]={level:100,on:true};
  tank.lighting.active=id;
}

export function equipLamp(tank,id) {
  const kit=tank?.lighting;
  if(!kit||(id!==null&&(typeof id!=='string'||!Object.hasOwn(kit.owned,id))))throw new Error('Hồ chưa sở hữu mẫu đèn này.');
  kit.active=id;
}

function equipped(tank) {
  const kit=tank?.lighting;
  if(!kit?.active)throw new Error('Hãy lắp đèn đã mua trước.');
  return kit.owned[kit.active];
}

export function setLampLevel(tank,level) {
  const setting=equipped(tank);
  if(!lampsById[tank.lighting.active].levels.includes(level))throw new Error('Đèn đang lắp không hỗ trợ mức sáng này.');
  setting.level=level;
}

export function setLampPower(tank,on) {
  if(typeof on!=='boolean')throw new Error('Trạng thái công tắc đèn không hợp lệ.');
  // Pre-manual-control saves use true to arm the timer.
  setLampMode(tank,on?'timer':'off');
}

export function setLampMode(tank,mode) {
  const setting=equipped(tank);
  if(!['on','off','timer'].includes(mode))throw new Error('Chế độ đèn không hợp lệ.');
  setting.on=mode!=='off';
  if(mode==='on')setting.manual=true;
  else delete setting.manual;
}

function lampMode(tank) {
  const kit=tank?.lighting;
  if(!kit?.active)return kit?.builtIn===false?'off':'timer';
  const setting=kit.owned[kit.active];
  return setting.on?(setting.manual?'on':'timer'):'off';
}

// Integrators use a repeating day starting at 08:00. A manual lamp has
// either 24 or 0 lit hours per day, including intervals spanning midnight.
export function illuminatedHours(tank) {
  const mode=lampMode(tank);
  return mode==='timer'?(tank.environment?.husbandry?.lightHours??8):mode==='on'?24:0;
}

export function lampLitAt(tank,time) {
  const sinceStart=((time/HOUR+7-lightStartHour)%24+24)%24;
  return sinceStart<illuminatedHours(tank);
}

// Nominal delivered light normalized to the built-in lamp before glass or timer.
export function fixtureOutput(tank) {
  const kit=tank.lighting,fixture=lampsById[kit?.active];
  if(!fixture)return kit?.builtIn===false?0:1;
  return fixture.strength*kit.owned[kit.active].level/100*fixture.coverage[tankWidth[tank.id]??0];
}

export function lampEnabled(tank) {
  return lampMode(tank)!=='off';
}

export function lampFactor(tank,time) {
  if(!lampEnabled(tank))return 0;
  return fixtureOutput(tank)*(time<(tank.upkeep?.dimUntil??-Infinity)?acclimationDim:1);
}

export function lightingView(tank,time=tank?.environment?.cursor) {
  const kit=tank?.lighting;
  if(!kit)return null;
  const setting=kit.owned[kit.active],fixture=lampsById[kit.active];
  const localHour=((time/HOUR+7)%24+24)%24;
  const hours=tank.environment.husbandry.lightHours;
  const scheduledOn=localHour>=lightStartHour&&localHour<lightStartHour+hours;
  const mode=lampMode(tank),on=mode!=='off',lit=lampLitAt(tank,time),output=fixtureOutput(tank);
  const dimmed=time<(tank.upkeep?.dimUntil??-Infinity);
  return {active:kit.active,owned:Object.keys(kit.owned),level:setting?.level??100,on,mode,scheduledOn,lit,
    ...(kit.builtIn===false?{builtIn:false}:{}),
    effectivePercent:lit?Math.round(lampFactor(tank,time)*coverTransmissionPercent(tank.upkeep?.coverScale)):0,
    output,tint:fixture?.tint??0xfff2d7,dimmed};
}
