export const sandPortionsPerKg=48;
const sandSizes=[
  ['sand_pale','Cát suối sáng',false,[18000,78000,145000]],
  ['sand_dark','Cát đen',true,[24000,105000,195000]],
];
export const sandItems=Object.freeze(sandSizes.flatMap(([id,name,dark,prices])=>[1,5,10].map((kg,i)=>Object.freeze({
  id:kg===1?id:`${id}_${kg}kg`,name:kg===1?name:`${name} ${kg} kg`,kind:'substrate',price:prices[i],
  icon:'ShoppingBag',color:'slate',kg,dark,
  description:`${name} đóng bịch ${kg} kg. Cầm bịch rải trong hồ rồi cất phần còn lại vào kho.`,
}))));
const rocks=[
  ['rock_slate','Đá phiến',22000,'Khối đá phiến dẹt với các lớp vân xám.'],
  ['rock_river','Đá cuội suối',14000,'Viên cuội tròn với bề mặt nhẵn, thích hợp đặt thành từng cụm.'],
];
export const hardscapeItems=Object.freeze([...sandItems,...rocks.map(([id,name,price,description])=>
  Object.freeze({id,name,kind:'rock',price,icon:'Shell',description,color:'slate'}))]);
export const hardscapeById=Object.freeze(Object.fromEntries(hardscapeItems.map(item=>[item.id,item])));
export const sandBagCapacity=id=>(hardscapeById[id]?.kg??0)*sandPortionsPerKg;

export const sandPatchRadius=.32;
const sandKgFormat=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3});
export function sandWeightLabel(portions){
  const grams=Math.round(portions*1000/sandPortionsPerKg);
  if(grams>=1000)return sandKgFormat.format(grams/1000)+' kg';
  return grams+' g';
}
export const sandPourRadius=.13;
export function bedCoordinates(t,x,z){
  const u=(x-t.min.x)/t.size.x,front=t.max.z+t.bow*(1-(2*u-1)**2);
  return {x:u,z:(z-t.min.z)/(front-t.min.z)};
}
const portionHeight=.82*(sandPatchRadius/sandPourRadius)**2/sandPortionsPerKg;

export function availableSandPortions(state,id){
  if(!state.inventory[id])return 0;
  return state.sandRemainders?.[id]??sandBagCapacity(id);
}

// Each size and colour has its own open bag and sealed stock.
export function adjustSandPortions(state,id,change){
  const bags=state.inventory[id]||0,capacity=sandBagCapacity(id);
  const total=Math.max(0,bags-1)*capacity+availableSandPortions(state,id)+change;
  if(total>0)state.inventory[id]=Math.ceil(total/capacity);
  else delete state.inventory[id];
  if(total%capacity)state.sandRemainders[id]=total%capacity;
  else delete state.sandRemainders[id];
}

export function sandPourCenter(points){
  if(!points.length)return null;
  let x=0,z=0;
  for(const p of points){x+=p.x;z+=p.z;}
  return {x:x/points.length,z:z/points.length};
}

const sandBuckets=new WeakMap();
const sandCell=value=>Math.floor(value/sandPourRadius);
function indexSandPour(points){
  const buckets=new Map(),grains=new Map();
  for(const {x,z} of points){
    const key=`${x},${z}`,grain=grains.get(key);
    if(grain)grain.count++;
    else grains.set(key,{x,z,count:1});
  }
  for(const grain of grains.values()){
    const {x,z}=grain;
    for(let i=sandCell(x-sandPourRadius);i<=sandCell(x+sandPourRadius);i++)
      for(let j=sandCell(z-sandPourRadius);j<=sandCell(z+sandPourRadius);j++){
        const key=`${i},${j}`;
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key).push(grain);
      }
  }
  sandBuckets.set(points,buckets);
  return buckets;
}
export function sandPourLayer(points,u,v){
  // A large bag can leave hundreds of samples. Only nearby grains affect each vertex.
  const grains=points.length<=sandPortionsPerKg?points:
    (sandBuckets.get(points)??indexSandPour(points)).get(`${sandCell(u)},${sandCell(v)}`)??[];
  let layer=0;
  for(const p of grains){
    const dx=u-p.x,dz=v-p.z;
    const radialSquared=(dx*dx+dz*dz)/(sandPourRadius*sandPourRadius);
    if(radialSquared<1)layer+=portionHeight*(1-radialSquared)**2*(p.count??1);
  }
  return layer;
}

export function moveSandPatch(patch,position){
  const moved={...patch,x:position.x,z:position.z};
  if(patch.points){
    const dx=position.x-patch.x,dz=position.z-patch.z;
    // Round only floating-point residue at a glass edge. Genuine out-of-bounds
    // coordinates stay visible to validation so the player's shape is preserved.
    const atEdge=n=>Math.abs(n)<1e-10?0:Math.abs(n-1)<1e-10?1:n;
    moved.points=patch.points.map(p=>({x:atEdge(p.x+dx),z:atEdge(p.z+dz)}));
  }
  return moved;
}

const rootPlants=new Set(['amazon_sword','vallisneria','cryptocoryne','rotala','ludwigia','bacopa']);
export const needsSubstrate=id=>rootPlants.has(id);
export function sandAt(tank,point,patches=tank.sandPatches,base=tank.substrate){
  return !!base||patches.some(p=>p.points?sandPourLayer(p.points,point.x,point.z)>=.025:
    Math.hypot(p.x-point.x,p.z-point.z)<=sandPatchRadius);
}
export function leavesRootsBare(tank,patches,base){
  return tank.garden.patches.some(p=>needsSubstrate(p.id)&&p.bed?.placement!=='hardscape'&&tank.positions[p.key]&&
    !sandAt(tank,tank.positions[p.key],patches,base));
}
export function hardscapeInstance(tank,key){
  return tank.rocks.find(r=>r.key===key)??tank.sandPatches.find(s=>s.key===key);
}
export function nextHardscapeKey(tank,kind){
  return (kind==='rock'?'rock-':'sand-')+(tank.layoutSerial+1);
}
export function installHardscape(tank,item,position,{coverage,points}){
  if(item.kind==='substrate'&&coverage==='full'){tank.substrate=item.id;return;}
  const rock=item.kind==='rock',key=nextHardscapeKey(tank,item.kind);
  tank.layoutSerial++;
  const origin=coverage==='pour'?sandPourCenter(points):position;
  const part={key,id:item.id,x:origin.x,z:origin.z};
  if(coverage==='pour')part.points=points.map(({x,z})=>({x,z}));
  (rock?tank.rocks:tank.sandPatches).push(part);
}
