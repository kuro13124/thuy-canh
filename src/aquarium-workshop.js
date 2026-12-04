import {nachatStockById} from './nachat-stock.js';

const DAY=86_400_000;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const approaches={fish:'Chơi cá',plants:'Chơi cây',mixed:'Thủy sinh'};
export const mediaTypes={
  wool:{name:'Bông lọc',role:'mechanical',bio:.06,denit:0,screen:.85},
  sponge_coarse:{name:'Mút lọc thô',role:'mechanical',bio:.13,denit:0,screen:.42},
  sponge_fine:{name:'Mút lọc mịn',role:'mechanical',bio:.10,denit:0,screen:.68},
  ceramic_prefilter:{name:'Vòng gốm lọc thô',role:'mechanical',bio:.11,denit:0,screen:.27},
  lava:{name:'Nham thạch',role:'biological',bio:.26,denit:0,screen:.05},
  jmat:{name:'Tấm J-Mat',role:'biological',bio:.21,denit:0,screen:.18},
  ceramic:{name:'Gốm vi sinh lỗ nhỏ',role:'biological',bio:.25,denit:.022,screen:0},
  bio_balls:{name:'Bóng vi sinh',role:'biological',bio:.19,denit:0,screen:.02},
  sintered_glass:{name:'Hạt thủy tinh nung xốp',role:'biological',bio:.31,denit:0,screen:.03},
  ceramic_block:{name:'Khối gốm xốp',role:'biological',bio:.34,denit:0,screen:.09},
};
export const diets={
  fine:{name:'Cám nổi 0,5 mm',mode:'floating',mm:.5,nutrition:1,price:10000},
  sinking:{name:'Cám chìm 2 mm',mode:'sinking',mm:2,nutrition:1,price:13000},
  color:{name:'Cám màu 1 mm',mode:'split',mm:1,nutrition:1.1,price:21000},
  growth:{name:'Cám tăng trưởng 10 mm',mode:'floating',mm:10,nutrition:1.25,price:27000},
  prey:{name:'Cá mồi',mode:'floating',predator:true,nutrition:1.12,price:16000},
  shrimp:{name:'Tép hoặc thịt cắt nhỏ',mode:'sinking',predator:true,nutrition:1.15,price:19000},
};
export const pipeParts={straight:'Ống thẳng',elbow:'Cút vuông',tee:'Co T',cap:'Nắp bít',coupler:'Nối thẳng',reducer:'Nối lớn nhỏ',valve:'Van'};
export const pipeDiameters=[21,27,34];
export const workshopCosts={fitChiller:170000,fitCo2:95000,addSoil:32000,seedBiofilter:15000};
export const workshopNames={fitChiller:'Chiller',fitCo2:'Bộ CO₂',addSoil:'Phân nền',seedBiofilter:'Men vi sinh'};
export const workshops=new Set(['setApproach','setRoomClimate','setChiller','setCo2','setPipePart','setMediaPack','setDiet','setEmergent','setPumpSpec','switchSupplyPower','prepareMeat',...Object.keys(workshopCosts)]);
const cool=new Set(['goldfish','white_cloud','zebra','roseline','odessa_barb']);
const warm=new Set(['discus','ram','clown_loach','cardinal','datnoid']);
const lowOxygen=new Set(['betta','dwarf_gourami','honey_gourami','pearl_gourami','snakehead']);
const predators=new Set(['snakehead','oscar','datnoid','donko','oyanirami']);
const large=new Set([...predators,'goldfish','clown_loach','discus','angelfish','rainbowfish']);
const stem=new Set(['rotala','ludwigia','bacopa']);
export const climateBands={winter:17,indoor:22,summer:31};
export function temperatureBand(id){
  const stock=nachatStockById[id];
  if(stock)return [stock.minTemp,stock.maxTemp];
  if(cool.has(id))return [18,24];
  return warm.has(id)?[25,29]:[22,28];
}
export function gearSettings(tank){return tank.workshop?.filters?.[tank.filterId];}
export function filterChambers(tank,filterId,capacity){
  const setup=tank.workshop?.filters?.[filterId];
  const current=setup?.chambers??[...Array(tank.filters[filterId]||0).fill('matrix'),...(setup?.media??[])];
  return Array.from({length:capacity},(_,i)=>current[i]??null);
}
export function addMatrixToChambers(tank){
  const chambers=gearSettings(tank)?.chambers;
  const slot=chambers?.indexOf(null)??-1;
  if(slot>=0)chambers[slot]='matrix';
}
export function thermalGoal(tank,ambient){
  const room=ambient??climateBands[tank.workshop?.climate]??22;
  const heated=Math.max(room,tank.upkeep.heaterTarget??room);
  return Math.min(heated,tank.workshop?.chillerTarget??heated);
}
export function mediaProfile(tank){
  const slots=gearSettings(tank)?.media||[];
  const matrix=tank.filters?.[tank.filterId]||0;
  let bio=0,denit=.019*matrix,screen=0;
  for(const id of slots){const item=mediaTypes[id];bio+=item.bio;denit+=item.denit;screen+=item.screen;}
  return {bio,denit,screen};
}
export function ratedFlow(tank){
  const preset=gearSettings(tank);
  const pipe=preset?.pipe;
  const resistance=pipe?(pipe.mm===21?.80:pipe.mm===27?.93:1)*(pipe.part==='elbow'?.91:pipe.part==='tee'?.86:pipe.part==='reducer'?.88:1):1;
  return (preset?.pump?.turnover??4)/4*(preset?.pump?.type==='DC'?(preset.pump.speed??100)/100:1)*
    resistance*(pipe?.part==='cap'?0:pipe?.part==='valve'?pipe.open/100:1);
}
export function plantUptake(tank){
  const plants=tank.garden?.patches;
  if(!plants?.length)return 0;
  return plants.reduce((total,p)=>{
    const multiplier=p.bed?.placement==='emergent'?2:stem.has(p.id)?1.4:.95;
    return total+(p.bed?.placement==='buried'?0:multiplier);
  },0);
}
function habitat(tank){
  return tank.workshop??={approach:'mixed',climate:'indoor',filters:{},co2:false,chillerTarget:null,power:true,thermalLoad:{}};
}
function selectFood(tank,id,time){
  const setup=habitat(tank),active=setup.diet??'basic';
  if(active===id)return;
  const bins=setup.foodBins??={};
  bins[active]={jar:tank.garden.food,at:time};
  const stored=bins[id];
  if(stored?.jar.openedAt!=null)stored.jar.openAgeMs+=(time-stored.at)*(stored.jar.storage==='warm'?3:1);
  tank.garden.food=stored?.jar??{size:'small',remaining:0,openedAt:null,openAgeMs:0,storage:'cool'};
  delete bins[id];
  setup.diet=id;
}
export function openDiet(tank,id,time){
  if(!Object.hasOwn(diets,id)&&id!=='basic')throw new Error('Chọn loại thức ăn đang có.');
  selectFood(tank,id,time);
}
function getFilter(tank){
  if(!tank.filterId)throw new Error('Hãy lắp một bộ lọc trước.');
  return habitat(tank).filters[tank.filterId]??={media:[],pump:null,pipe:null};
}
export function applyWorkshop(tank,action,value,time,mediaSlots){
  const setup=habitat(tank);
  switch(action){
    case 'setApproach':
      if(Object.hasOwn(approaches,value))return void(setup.approach=value);
      break;
    case 'setRoomClimate':
      if(Object.hasOwn(climateBands,value))return void(setup.climate=value);
      break;
    case 'fitChiller':
      if(!setup.hasChiller){setup.hasChiller=true;setup.chillerTarget=23;return;}
      break;
    case 'fitCo2':
      if(!setup.hasCo2){setup.hasCo2=true;setup.co2=true;return;}
      break;
    case 'addSoil':
      if(tank.substrate||tank.sandPatches?.length){setup.soilUntil=time+45*DAY;return;}
      throw new Error('Hãy trải nền trước khi bổ sung phân nền.');
    case 'seedBiofilter':
      if(tank.filterId){
        const gear=tank.environment.water.gear[tank.filterId];
        if(gear?.on===false||setup.power===false||!ratedFlow(tank))throw new Error('Hãy cho lọc chạy trước khi châm men.');
        if((setup.seedUntil??0)<=time){setup.seedUntil=time+48*3_600_000;return;}
      }
      break;
    case 'setChiller':
      if(setup.hasChiller&&(value===null||Number.isInteger(value)&&value>=18&&value<=26))return void(setup.chillerTarget=value);
      break;
    case 'setCo2':
      if(setup.hasCo2&&typeof value==='boolean')return void(setup.co2=value);
      break;
    case 'switchSupplyPower':
      if(typeof value==='boolean')return void(setup.power=value);
      break;
    case 'setPumpSpec':
      if(value&&['AC','DC'].includes(value.type)&&Number.isInteger(value.turnover)&&value.turnover>=2&&value.turnover<=8&&
        [25,50,75,100].includes(value.speed??100)){
        getFilter(tank).pump={type:value.type,turnover:value.turnover,speed:value.type==='DC'?value.speed??100:100};
        return;
      }
      break;
    case 'setPipePart':
      if(value&&pipeDiameters.includes(value.mm)&&Object.hasOwn(pipeParts,value.part)&&[0,25,50,75,100].includes(value.open)){
        if(!['overhead','sump','canister'].includes(tank.filterId))throw new Error('Chọn lọc có đường ống rời.');
        getFilter(tank).pipe={mm:value.mm,part:value.part,open:value.open};return;
      }
      break;
    case 'setMediaPack':
      if(Array.isArray(value)&&value.length<=mediaSlots-(tank.filters[tank.filterId]||0)&&value.every(id=>Object.hasOwn(mediaTypes,id))){
        const filter=getFilter(tank);
        const changed=JSON.stringify(filter.media)!==JSON.stringify(value);
        filter.media=[...value];
        delete filter.chambers;
        if(changed){const gear=tank.environment.water.gear[tank.filterId];if(gear)gear.bio*=.82;}
        return;
      }
      throw new Error('Số khay vượt quá ngăn trống. Matrix dùng chung khoang lọc.');
    case 'setDiet':
      if(Object.hasOwn(setup.foodBins??{},value))return selectFood(tank,value,time);
      break;
    case 'prepareMeat':
      if(setup.diet==='shrimp'&&typeof value==='boolean')return void(setup.preparedFood=value);
      break;
    case 'setEmergent':{
      const patch=tank.garden.patches.find(p=>p.key===value?.key&&stem.has(p.id));
      if(patch?.bed&&typeof value.enabled==='boolean'){
        patch.bed.placement=value.enabled?'emergent':'substrate';return;
      }
      break;
    }
  }
  throw new Error('Thiết bị, thông số hoặc thao tác chưa phù hợp với hồ.');
}
export function foodSuitability(tank,id,time){
  const diet=diets[tank.workshop?.diet];
  if(!diet)return 1;
  if(id==='abeny')return diet===diets.shrimp?1:.18;
  if(diet.predator)return predators.has(id)?(diet===diets.prey?1:.86):.12;
  if(predators.has(id)&&tank.fishLife?.fish.some(f=>f.id===id&&time-f.since<3*DAY))return .38;
  return diet.mm>2&&!large.has(id)?0:diet.mm>1&&!large.has(id)?.72:1;
}
export function mealNutrition(tank){
  const diet=diets[tank.workshop?.diet];
  if(!diet)return 1;
  if(diet===diets.shrimp)return tank.workshop.preparedFood?diet.nutrition:.78;
  return diet.nutrition;
}
export function temperatureAppetite(tank,id){
  if(!tank.workshop)return 1;
  const [lo,hi]=temperatureBand(id),t=tank.upkeep.temperature;
  return clamp(1-Math.max(lo-t,t-hi,0)*.15,.06,1);
}
export function ageThermalStress(tank,hours,temperature){
  const setup=tank.workshop;
  if(!setup)return;
  for(const id of new Set(tank.fish)){
    const [min,max]=temperatureBand(id),deviation=Math.max(min-temperature,temperature-max,0);
    setup.thermalLoad[id]=clamp((setup.thermalLoad[id]||0)+hours*(deviation>0?deviation/6:-.32),0,100);
  }
}
export function workshopView(tank,time){
  const setup=tank.workshop;
  const temp=tank.upkeep.temperature,oxygen=tank.environment.water.oxygen;
  const warnings=[...new Set(tank.fish)].map(id=>{
    const [min,max]=temperatureBand(id);
    const stress=Math.round(setup?.thermalLoad[id]||0);
    return {id,min,max,stress,bad:temp<min||temp>max,
      oxygen:oxygen<(lowOxygen.has(id)?48:id==='guppy'?64:72)};
  });
  return {...setup,filter:gearSettings(tank),flow:ratedFlow(tank),media:mediaProfile(tank),temperature:temp,warnings,
    soilDays:Math.ceil(Math.max(0,(setup?.soilUntil??0)-time)/DAY),
    seeded:(setup?.seedUntil??0)>time,uptake:plantUptake(tank)};
}
