import {coordinatesForForecast,daylightFromClock,indoorHumidity,indoorTarget,roomSeason,seasonNames,weatherLifetime} from './room-climate.js';
import {exteriorNames,readExterior,saveExterior} from './room-exterior.js';

const key='thuy-canh.location-weather.v1';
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
function readStorage(platform){
  try{
    const data=JSON.parse(platform.localStorage.getItem(key));
    if(!data?.place)return {};
    const {latitude,longitude}=coordinatesForForecast(data.place.latitude,data.place.longitude);
    const cached=data.forecast;
    const forecast=cached&&['outside','cloud','code','ambient','humidity','fetched'].every(field=>Number.isFinite(cached[field]))?
      {...cached,timezone:recognizedTimezone(cached.timezone)}:null;
    return {place:{latitude,longitude},forecast};
  }catch{return {};}
}

export function createRoomWeather({apply,changed,platform=globalThis,now=Date.now}){
  let {place,forecast}=readStorage(platform);
  let allowed=false,applied=false,pending='',status='',request=null,nextRefresh=0,permission=null,lastPermission;
  let exterior=readExterior();
  const fresh=(at=now())=>forecast&&at>=forecast.fetched&&at-forecast.fetched<weatherLifetime;
  const announce=()=>changed(view());
  const canLocate=()=>!!(platform.isSecureContext&&platform.navigator?.geolocation);
  function store(){
    try{
      if(place)platform.localStorage.setItem(key,JSON.stringify({place,forecast}));
      else platform.localStorage.removeItem(key);
    }catch{}
  }
  function view(at=now()){
    const report=allowed&&applied&&fresh(at)?forecast:null;
    const timezone=report?.timezone??'';
    const zone=timezone?{timeZone:timezone}:{};
    const date=new Intl.DateTimeFormat('vi-VN',{...zone,dateStyle:'short',timeStyle:'short'}).format(at);
    const month=Number(new Intl.DateTimeFormat('en',{month:'numeric',...zone}).format(at));
    const season=roomSeason(month,place?.latitude??10.8,place?.longitude??106.7);
    const light=daylightFromClock(at,report,timezone);
    const condition=report?weatherName(report.code):'';
    return {report,season,date,light,cloud:report?report.cloud/100:.2,condition,at,exterior,
      ready:!!report,canLocate:canLocate(),canRefresh:allowed&&!!place,pending:!!pending,
      rainy:condition==='Mưa'||condition==='Dông',
      status:status||(allowed&&forecast&&!fresh(at)?'Bản tin đã hết hạn. Hãy kết nối mạng để cập nhật thời tiết.':'')};
  }
  function begin(step,message){
    pending=step;status=message;request=new AbortController();
    announce();
    return request;
  }
  function end(token,message=''){
    if(request!==token)return;
    request=null;pending='';status=message;announce();
  }
  function revoke(clear=false){
    request?.abort();request=null;pending='';allowed=false;applied=false;
    if(clear){place=null;forecast=null;store();}
    status='Hãy bật quyền vị trí cho Thủy Cảnh trong cài đặt thiết bị hoặc trình duyệt rồi thử lại.';
    announce();
  }
  async function restore(){
    allowed=true;
    if(!fresh())return refresh(true);
    const token=begin('restore','Đang mở bản tin đã lưu…');
    try{
      await apply(forecast);
      if(request===token)applied=true;
      end(token);
    }catch{
      end(token,'Chưa áp dụng được thời tiết. Hãy thử cập nhật lại.');
    }
  }
  async function refresh(force=false){
    const at=now();
    if(!allowed||!place||pending||!force&&(at<nextRefresh||fresh(at)&&at-forecast.fetched<interval))return;
    const controller=begin('forecast','Đang lấy thời tiết…');
    nextRefresh=at+interval;
    const location=place,timer=setTimeout(()=>controller.abort(),12_000);
    try{
      const params=new URLSearchParams({
        latitude:String(location.latitude),longitude:String(location.longitude),
        current:'temperature_2m,relative_humidity_2m,cloud_cover,weather_code',daily:'sunrise,sunset',
        timeformat:'unixtime',timezone:'auto',forecast_days:'2',
      });
      const response=await platform.fetch(forecastUrl+'?'+params,{signal:controller.signal,credentials:'omit',cache:'no-store'});
      if(!response.ok)throw new Error('Forecast unavailable');
      const data=await response.json(),reading=data.current;
      if(!Number.isFinite(reading?.temperature_2m)||!Number.isFinite(reading?.cloud_cover)||!Number.isInteger(reading?.weather_code)||
         !Number.isFinite(reading?.relative_humidity_2m))
        throw new Error('Incomplete forecast');
      const fetched=now(),timezone=recognizedTimezone(data.timezone);
      const zone=timezone?{timeZone:timezone}:{};
      const month=Number(new Intl.DateTimeFormat('en',{month:'numeric',...zone}).format(fetched));
      const season=roomSeason(month,location.latitude,location.longitude);
      const days=data.daily;
      const updated={outside:reading.temperature_2m,cloud:Math.max(0,Math.min(100,reading.cloud_cover)),code:reading.weather_code,
        sunrise:Number(days?.sunrise?.[0])*1000||0,sunset:Number(days?.sunset?.[0])*1000||0,
        ambient:indoorTarget(reading.temperature_2m,season),humidity:indoorHumidity(reading.relative_humidity_2m),fetched,timezone};
      if(request!==controller)return;
      await apply(updated);
      if(request!==controller)return;
      forecast=updated;applied=true;store();end(controller);
    }catch{
      end(controller,view().ready?'Chưa cập nhật được. Game đang dùng bản tin gần nhất.':
        'Chưa lấy được thời tiết. Hãy kiểm tra kết nối mạng rồi thử lại.');
    }finally{
      clearTimeout(timer);
    }
  }
  async function locate(){
    if(pending)return;
    if(!canLocate()){
      status='Hãy mở game trong ứng dụng Android hoặc trên trang HTTPS để cấp vị trí.';announce();return;
    }
    const token=begin('location','Đang chờ vị trí từ thiết bị…');
    try{
      const {coords}=await new Promise((resolve,reject)=>platform.navigator.geolocation.getCurrentPosition(resolve,reject,
        {enableHighAccuracy:false,timeout:15_000,maximumAge:5*60_000}));
      if(token!==request)return;
      const next=coordinatesForForecast(coords.latitude,coords.longitude);
      if(!place||place.latitude!==next.latitude||place.longitude!==next.longitude){
        place=next;forecast=null;applied=false;store();
      }
      request=null;pending='';status='';
      if(!allowed||!applied)return restore();
      return refresh(true);
    }catch(error){
      if(token!==request)return;
      if(error?.code===1){revoke(true);return;}
      end(token,'Chưa đọc được vị trí. Hãy bật định vị trên thiết bị rồi thử lại.');
    }
  }
  function checkPermission(){
    let state=permission?.state;
    if(platform.AquaSaveAndroid?.locationAccess){
      state=platform.AquaSaveAndroid.locationAccess()?'granted':'prompt';
    }
    const before=lastPermission;lastPermission=state;
    if(state==='denied'){if(before!==state||allowed||place)revoke(true);return;}
    if(state==='prompt'&&before==='granted'&&allowed){revoke();return;}
    if(state==='granted'&&canLocate()&&place&&!allowed&&!pending)return restore();
  }
  async function start(){
    try{
      permission=await platform.navigator?.permissions?.query({name:'geolocation'});
      permission?.addEventListener?.('change',checkPermission);
    }catch{}
    return checkPermission();
  }
  return {view,refresh,locate,start,checkPermission,chooseExterior(id){
    if(id===exterior||!saveExterior(id))return;
    exterior=id;announce();
  }};
}

const row=(title,value)=>'<div><dt>'+title+'</dt><dd>'+value+'</dd></div>';
export function weatherPanel(view){
  const {report,condition,season,date,status,pending,exterior}=view;
  const disabled=pending?' disabled':'';
  const landscapes=Object.entries(exteriorNames).map(([id,name])=>
    '<button class="small-button" data-act="studio-exterior" data-id="'+id+'" aria-pressed="'+(id===exterior)+'">'+name+'</button>').join('');
  return '<div class="window-landscapes" role="group" aria-label="Cảnh ngoài cửa sổ"><h3>Cảnh ngoài cửa sổ</h3>'+landscapes+'</div>'+
    '<dl class="weather-readings habitat-readings">'+row('Ngày giờ',date)+row('Mùa trong game',seasonNames[season])+
    (report?row('Ngoài cửa sổ',condition+' · '+temperature(report.outside))+
      row('Phòng mô phỏng',temperature(report.ambient)+' · Độ ẩm '+report.humidity+'%'):'')+
    '</dl><div class="life-actions"><button class="small-button" data-act="studio-weather-locate"'+disabled+'>Cập nhật vị trí</button>'+
    '<button class="small-button" data-act="studio-weather-refresh"'+disabled+'>Cập nhật thời tiết</button></div>'+
    '<p class="form-error" role="status">'+status+'</p><small>Dữ liệu thời tiết từ Open-Meteo · CC BY 4.0</small>';
}
