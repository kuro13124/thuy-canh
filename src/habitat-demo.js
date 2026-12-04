import {startTankEcology} from './ecology.js';
import {applyAdvancedCare} from './advanced-care.js';
import {addLifeFish} from './fish-life.js';
import {appendAdultSex} from './breeding.js';
import {plantArrived} from './garden-life.js';

export const habitatDemos={
  original:'Đàn cá mẫu ban đầu',
  waterlab:'Thử nước mềm và nước cứng',
  isolation:'Cá mới trong bể cách ly',
  feeding:'Cho cá mặt và cá đáy ăn',
  planting:'Trồng ráy, tiêu thảo và cỏ lươn',
  community:'Thử ghép đàn khác nhiệt độ',
  arrival:'Túi cá mới & nhiệt độ',
  schooling:'Tứ vân rỉa vây',
  ground:'Cá đáy & cát mịn',
  cave:'Cặp cá đẻ trong hang',
  discus:'Cá đĩa nuôi con',
  garden:'Vảy ốc & trứng ốc',
  growth:'Cá chạch hề lớn lên'
};

export const studioHabitatDemos=Object.fromEntries(Object.entries(habitatDemos).filter(([key])=>key!=='cave'));

export function scenarioTank(id,scenario,now,studio=false){
  const loach=studio?'shimadojou':'kuhli';
  const fish={arrival:[],schooling:['tiger_barb','angelfish'],ground:[loach,'cory_panda','cory_panda'],cave:['kribensis','kribensis'],discus:['discus','discus'],garden:['platy','platy'],growth:[],
    waterlab:['guppy','guppy'],isolation:['neon','neon'],feeding:['zebra','zebra','cory_panda',loach],
    planting:['platy'],community:[studio?'oranda':'goldfish','discus']}[scenario];
  if(!fish||(studio&&!Object.hasOwn(studioHabitatDemos,scenario)))throw new Error('Hồ mẫu không tồn tại.');
  const plants=scenario==='garden'?[]:scenario==='planting'?['anubias','vallisneria']:['java_fern','anubias'];
  const tank={id,fish,plants,filters:{hangon:2},filterId:'hangon',lastFedAt:null};
  startTankEcology(tank,now,true,5);
  applyAdvancedCare(tank,'fitHeater',undefined,now);
  const temp=scenario==='discus'?28:scenario==='cave'?26:24;
  applyAdvancedCare(tank,'setHeater',temp,now);
  tank.upkeep.temperature=temp;
  if(scenario==='isolation'){
    applyAdvancedCare(tank,'fitQuarantine',undefined,now);
    tank.fish.push('guppy');appendAdultSex(tank,'guppy');addLifeFish(tank,'guppy',now,true);
    applyAdvancedCare(tank,'isolateBag',tank.fish.length-1,now);
  }
  if(scenario==='waterlab')applyAdvancedCare(tank,'takeWaterSample',undefined,now);
  if(scenario==='planting'){
    tank.plants.push('cryptocoryne');plantArrived(tank,'cryptocoryne',now);
  }
  if(scenario==='cave')applyAdvancedCare(tank,'fitCave',undefined,now);
  if(scenario==='arrival'||scenario==='growth'){
    const species=scenario==='arrival'?'discus':'clown_loach';
    tank.fish.push(species);appendAdultSex(tank,species);
    addLifeFish(tank,species,now,scenario==='arrival',scenario==='arrival'?29:null);
  }
  if(scenario==='garden'){
    for(const plant of ['rotala','java_moss','bacopa','vallisneria','anubias']){
      tank.plants.push(plant);plantArrived(tank,plant,now);
    }
    if(!tank.garden.clutches.length)tank.garden.clutches.push({count:3,hatchesAt:now+5*86_400_000,host:'rotala'});
  }
  return tank;
}
