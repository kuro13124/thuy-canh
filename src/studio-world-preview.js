import {studioItem} from './studio-inventory.js';
import {nextHardscapeKey,moveSandPatch,sandPourCenter} from './studio-hardscape.js';

export function furnitureLayout(state,editing,preview){
  const fixtures=new Map();
  for(const stand of Object.values(state.stands||{})){
    fixtures.set(stand.id,{id:stand.id,position:stand.roomPosition,rotation:stand.roomRotation||0,height:0,standId:null});
  }
  for(const tank of Object.values(state.tanks||{})){
    fixtures.set(tank.id,{id:tank.id,position:tank.roomPosition,rotation:tank.roomRotation||0,height:0,standId:tank.standId??null});
  }
  const item=editing&&studioItem(editing.itemId);
  if(preview?.position&&(item?.kind==='tank'||item?.kind==='stand')){
    fixtures.set(item.id,{id:item.id,position:preview.position,rotation:preview.rotation??0,height:0,standId:item.kind==='tank'?(preview.supportId??null):null});
  }
  return fixtures;
}

export function tankVisualData(tank,editing,preview){
  const src=tank.ecology;
  const data={tankId:tank.id,fish:tank.fish,plants:tank.plants,filterId:tank.filterId,positions:tank.positions||{},matrixCount:tank.filters?.[tank.filterId]||0,ecology:src,flowPercent:src?.water?.flowPercent||0,blackFilm:tank.blackFilm??0};
  if(!preview||tank.id!==editing?.tankId)return data;
  const item=studioItem(editing.itemId);
  if(!item||item.kind==='tank'||item.kind==='stand')return data;
  const pos=preview.position||{x:.5,z:.5},key=editing.key||item.id;
  data.positions={...data.positions,[key]:pos};
  data.ecology={...src,layout:{...src.layout,positions:data.positions}};
  const layout=data.ecology.layout;
  const addPart=field=>{
    const parts=layout[field]||[];
    layout[field]=editing.moving?parts.map(p=>p.key===key?{...p,...pos}:p):[...parts,{id:item.id,key:nextHardscapeKey(tank,item.kind),...pos}];
  };
  if(item.kind==='rock')addPart('rocks');
  if(item.kind==='substrate'){
    if(editing.moving)layout.sandPatches=(layout.sandPatches||[]).map(p=>p.key===key?moveSandPatch(p,pos):p);
    else if(preview.coverage==='pour'){
      const points=preview.points;
      if(points?.length)layout.sandPatches=[...(layout.sandPatches||[]),{
        id:item.id,key:nextHardscapeKey(tank,item.kind),...sandPourCenter(points),points
      }];
    }else if(preview.coverage==='full')layout.substrate=item.id;
    else addPart('sandPatches');
  }
  if(item.kind==='plant'&&!editing.moving){
    data.plants=[...tank.plants,item.id];
    const patch={id:item.id,key,growth:70,lowerLeaves:100,placement:['anubias','java_fern','moss'].includes(item.id)?'hardscape':'substrate'};
    data.ecology.garden={...src.garden,patches:[...(src.garden?.patches||[]),patch]};
  }
  if(item.kind==='filter'){
    data.filterId=item.id;data.matrixCount=tank.filters?.[item.id]||0;
  }
  if(item.kind==='media')data.matrixCount=Math.min(studioItem(data.filterId)?.mediaSlots??0,data.matrixCount+1);
  if(item.kind==='lamp'){
    data.ecology.lighting={...src.lighting,active:item.id,builtIn:false,tint:item.tint};
  }
  if(item.kind==='fish'&&!editing.moving)data.fish=[...tank.fish,item.id];
  const fixture={supply_heater:'hasHeater',supply_skimmer:'hasSkimmer',supply_airpump:'hasAirPump',supply_cave:'cave'}[item.id];
  if(fixture)data.ecology.upkeep={...src.upkeep,[fixture]:true};
  return data;
}
