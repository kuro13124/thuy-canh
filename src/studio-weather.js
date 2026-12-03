import {coordinatesForForecast,daylightFromClock,indoorTarget,roomSeason,seasonNames,weatherLifetime} from './room-climate.js';
import {exteriorNames,readExterior,saveExterior} from './room-exterior.js';

export const weatherCities={
  hanoi:{name:'Hà Nội',latitude:21,longitude:105.8},
  danang:{name:'Đà Nẵng',latitude:16.1,longitude:108.2},
  hcm:{name:'TP. Hồ Chí Minh',latitude:10.8,longitude:106.7},
};
const key='thuy-canh.local-weather';
const interval=30*60_000;
const forecastUrl='https://api.open-meteo.com/v1/forecast';
const number=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
const temperature=n=>number.format(n)+' °C';

function weatherName(code){
  if(code===0)return 'Trời quang';
  if(code<=3)return 'Có mây';
  if(code<=48)return 'Sương mù';
  if(code>=95)return 'Dông';
  if((code>=71&&code<=77)||code===85||code===86)return 'Tuyết';
  return 'Mưa';
}
function recognizedTimezone(timeZone){
  if(typeof timeZone!=='string'||!timeZone)return '';
  try{return new Intl.DateTimeFormat('en',{timeZone}).resolvedOptions().timeZone;}catch{return '';}
}
function readStorage(){
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(!data?.place)return {};
    const {latitude,longitude}=coordinatesForForecast(data.place.latitude,data.place.longitude);
    const city=Object.hasOwn(weatherCities,data.place.city)?data.place.city:'';
    const cached=data.forecast;
    const forecast=cached&&['outside','cloud','code','ambient','fetched'].every(field=>Number.isFinite(cached[field]))?
      {...cached,timezone:recognizedTimezone(cached.timezone)}:null;
    return {place:{latitude,longitude,city},forecast};
  }catch{return {};}
}

export function createRoomWeather({apply,changed}){
  let {place,forecast}=readStorage(),pending=false,status='',request=null,nextRefresh=0;
  let exterior=readExterior();
  function store(){
    try{if(place)localStorage.setItem(key,JSON.stringify({place,forecast}));else localStorage.removeItem(key);}catch{}
  }
  function view(now=Date.now()){
    const stale=forecast&&now-forecast.fetched>=weatherLifetime;
    const report=!stale?forecast:null;
    const timezone=forecast?.timezone||(place?.city?'Asia/Ho_Chi_Minh':'');
    const zone=timezone?{timeZone:timezone}:{};
    const date=new Intl.DateTimeFormat('vi-VN',{...zone,dateStyle:'short',timeStyle:'short'}).format(now);
    const month=Number(new Intl.DateTimeFormat('en',{month:'numeric',...zone}).format(now));
    const season=roomSeason(month,place?.latitude??10.8,place?.longitude??106.7);
    const light=daylightFromClock(now,report,timezone);
    const condition=report?weatherName(report.code):'';
    return {place,report,season,date,light,cloud:report?report.cloud/100:.2,condition,at:now,exterior,
      rainy:condition==='Mưa'||condition==='Dông',
      status:status||(stale?'Bản tin đã quá 6 giờ. Nhiệt độ dùng chế độ thủ công.':''),pending};
  }
  async function refresh(force=false){
    const now=Date.now();
    if(!place||pending||!force&&(now<nextRefresh||forecast&&now-forecast.fetched<interval))return;
    pending=true;status='Đang lấy thời tiết…';nextRefresh=now+interval;
    const controller=request=new AbortController();
    const location=place,timer=setTimeout(()=>controller.abort(),12_000);
    changed();
    try{
      const params=new URLSearchParams({
        latitude:String(location.latitude),longitude:String(location.longitude),
        current:'temperature_2m,cloud_cover,weather_code',daily:'sunrise,sunset',
        timeformat:'unixtime',timezone:'auto',forecast_days:'2',
      });
      const response=await fetch(forecastUrl+'?'+params,{signal:controller.signal,credentials:'omit',cache:'no-store'});
      if(!response.ok)throw new Error('Forecast unavailable');
      const data=await response.json(),reading=data.current;
      if(!Number.isFinite(reading?.temperature_2m)||!Number.isFinite(reading?.cloud_cover)||!Number.isInteger(reading?.weather_code))
        throw new Error('Incomplete forecast');
      const fetched=Date.now(),timezone=recognizedTimezone(data.timezone);
      const zone=timezone?{timeZone:timezone}:{};
      const month=Number(new Intl.DateTimeFormat('en',{month:'numeric',...zone}).format(fetched));
      const season=roomSeason(month,location.latitude,location.longitude);
      const days=data.daily;
      const updated={outside:reading.temperature_2m,cloud:Math.max(0,Math.min(100,reading.cloud_cover)),code:reading.weather_code,
        sunrise:Number(days?.sunrise?.[0])*1000||0,sunset:Number(days?.sunset?.[0])*1000||0,
        ambient:indoorTarget(reading.temperature_2m,season),fetched,timezone};
      if(request!==controller)return;
      await apply(updated.ambient);
      if(request!==controller)return;
      forecast=updated;store();status='';
    }catch{
      if(request===controller)status=forecast&&Date.now()-forecast.fetched<weatherLifetime?
        'Mạng chưa cập nhật được. Đang dùng bản tin gần nhất.':'Chưa lấy được thời tiết. Nhiệt độ dùng chế độ thủ công.';
    }finally{
      clearTimeout(timer);
      if(request===controller){request=null;pending=false;changed();}
    }
  }
  async function use(location){
    const next={...coordinatesForForecast(location.latitude,location.longitude),city:location.city??''};
    if(!place||place.latitude!==next.latitude||place.longitude!==next.longitude){
      request?.abort();request=null;pending=false;forecast=null;
      place=next;store();
      await apply(null);
      if(place!==next)return;
    }else{place=next;store();}
    return refresh(true);
  }
  function locate(){
    if(pending)return;
    if(!globalThis.isSecureContext||!navigator.geolocation){
      status='Vị trí tự động cần ứng dụng hoặc trang HTTPS. Bạn có thể chọn khu vực bên dưới.';changed();return;
    }
    pending=true;status='Đang chờ vị trí…';changed();
    const token=request=new AbortController();
    navigator.geolocation.getCurrentPosition(point=>{
      if(token!==request)return;
      pending=false;request=null;
      void use(point.coords).catch(()=>{status='Chưa lưu được khu vực.';changed();});
    },()=>{
      if(token!==request)return;
      pending=false;request=null;status='Chưa có vị trí. Bạn có thể chọn khu vực bên dưới.';changed();
    },{enableHighAccuracy:false,timeout:12_000,maximumAge:30*60_000});
  }
  async function disable(){
    request?.abort();request=null;pending=false;place=null;forecast=null;store();
    await apply(null);status='';changed();
  }
  return {view,refresh,use,locate,disable,chooseExterior(id){
    if(id===exterior||!saveExterior(id))return;
    exterior=id;changed();
  }};
}

const row=(title,value)=>'<div><dt>'+title+'</dt><dd>'+value+'</dd></div>';
export function weatherPanel(view){
  const {place,report,condition,season,date,status,pending,exterior}=view;
  const area=place?.city?weatherCities[place.city].name:'Vị trí gần đúng';
  const disabled=pending?' disabled':'';
  const cityOptions=Object.entries(weatherCities).map(([id,city])=>
    '<option value="'+id+'"'+(place?.city===id?' selected':'')+'>'+city.name+'</option>').join('');
  const landscapes=Object.entries(exteriorNames).map(([id,name])=>
    '<button class="small-button" data-act="studio-exterior" data-id="'+id+'" aria-pressed="'+(id===exterior)+'">'+name+'</button>').join('');
  return '<div class="window-landscapes" role="group" aria-label="Cảnh ngoài cửa sổ"><h3>Cảnh ngoài cửa sổ</h3>'+landscapes+'</div>'+
    '<dl class="weather-readings habitat-readings">'+row('Ngày giờ',date)+row('Mùa trong game',seasonNames[season])+
    (place?row('Khu vực',area):'')+
    (report?row('Ngoài cửa sổ',condition+' · '+temperature(report.outside))+row('Nhiệt độ phòng mục tiêu',temperature(report.ambient)):'')+
    '</dl><p class="setup-help">Chỉ gửi tọa độ làm tròn tới Open-Meteo sau khi bạn chọn dùng vị trí. Game đọc ngày giờ từ thiết bị.</p>'+
    '<div class="life-actions"><button class="small-button" data-act="studio-weather-locate"'+disabled+'>Dùng vị trí của tôi</button>'+
    (place?'<button class="small-button" data-act="studio-weather-refresh"'+disabled+'>Cập nhật thời tiết</button>'+
      '<button class="small-button" data-act="studio-weather-off">Tắt thời tiết thật</button>':'')+'</div>'+
    '<form id="studio-weather-city" class="workshop-form"><label class="setup-field">Hoặc chọn khu vực<select name="city">'+cityOptions+
    '</select></label><button class="small-button" type="submit"'+disabled+'>Dùng khu vực này</button></form>'+
    '<p class="form-error" role="status">'+status+'</p><small>Dữ liệu thời tiết từ Open-Meteo · CC BY 4.0</small>';
}
