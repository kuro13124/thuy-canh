export const weatherLifetime=6*3_600_000;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));

export function activeRoomWeather(sample,time){
  return sample&&time<sample.until?sample:null;
}

export function indoorTarget(outside,season){
  const seasonal={winter:-.8,spring:0,summer:.8,autumn:0,wet:-.35,dry:.45};
  return Math.round(clamp(23+(outside-23)*.68+(seasonal[season]??0),12,35)*10)/10;
}

export function indoorHumidity(outside){
  return Math.round(clamp(52+(outside-52)*.55,32,77));
}

export function humidityEvaporation(humidity=52){
  return 1+(.52-humidity/100)*1.2;
}

export function coordinatesForForecast(latitude,longitude){
  if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180)
    throw new Error('Không đọc được vị trí từ thiết bị.');
  return {latitude:Math.round(latitude*10)/10,longitude:Math.round(longitude*10)/10};
}

export function roomSeason(month,latitude,longitude){
  // Southern Viet Nam is represented by rainy and dry seasons.
  if(latitude>=8&&latitude<16&&longitude>=102&&longitude<=110)return month>=5&&month<=11?'wet':'dry';
  if(Math.abs(latitude)<23.5&&!(latitude>=18&&longitude>=102&&longitude<=110))return 'tropical';
  const adjusted=latitude<0?(month+5)%12+1:month;
  return adjusted===12||adjusted<3?'winter':adjusted<6?'spring':adjusted<9?'summer':'autumn';
}

export const seasonNames={winter:'Mùa đông',spring:'Mùa xuân',summer:'Mùa hè',autumn:'Mùa thu',wet:'Mùa mưa',dry:'Mùa khô',tropical:'Vùng nhiệt đới'};

export function daylightFromClock(now,snapshot,timezone){
  if(snapshot?.sunrise>0&&snapshot?.sunset>snapshot.sunrise&&now>=snapshot.sunrise-9*3_600_000&&now<=snapshot.sunset+11*3_600_000){
    const edge=Math.min(now-snapshot.sunrise,snapshot.sunset-now);
    return clamp(.5+edge/(70*60_000),0,1);
  }
  const time=new Date(now);
  const parts=timezone?new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(time):null;
  const hour=parts?Number(parts.find(p=>p.type==='hour').value)+Number(parts.find(p=>p.type==='minute').value)/60:
    time.getHours()+time.getMinutes()/60;
  return clamp(Math.min(hour-5.5,18.5-hour),0,1);
}
