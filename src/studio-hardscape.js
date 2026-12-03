const products=[
  ['sand_pale','Cát suối sáng','substrate',18000,'ShoppingBag','Cát vàng nhạt đóng bịch 1 kg. Cầm bịch rải theo ý muốn rồi cất phần còn lại trong kho.'],
  ['sand_dark','Cát đen','substrate',24000,'ShoppingBag','Cát hạt tối màu đóng bịch 1 kg. Cầm bịch rải thành dải hoặc giữ tại chỗ để vun gò.'],
  ['rock_slate','Đá phiến','rock',22000,'Shell','Khối đá phiến dẹt với các lớp vân xám.'],
  ['rock_river','Đá cuội suối','rock',14000,'Shell','Viên cuội tròn với bề mặt nhẵn, thích hợp đặt thành từng cụm.']
];
export const hardscapeItems=Object.freeze(products.map(([id,name,kind,price,icon,description])=>
  Object.freeze({id,name,kind,price,icon,description,color:'slate'})));
export const hardscapeById=Object.freeze(Object.fromEntries(hardscapeItems.map(item=>[item.id,item])));

export const sandPatchRadius=.32;
export const maxSandPortions=48;
const sandBagGrams=1000;
export function sandWeightLabel(portions){
  if(portions===maxSandPortions)return '1 kg';
  return Math.round(portions*sandBagGrams/maxSandPortions)+' g';
}
export const sandPourRadius=.13;
export function bedCoordinates(t,x,z){
  const u=(x-t.min.x)/t.size.x,front=t.max.z+t.bow*(1-(2*u-1)**2);
  return {x:u,z:(z-t.min.z)/(front-t.min.z)};
}
const portionHeight=.82*(sandPatchRadius/sandPourRadius)**2/maxSandPortions;

export function availableSandPortions(state,id){
  if(!state.inventory[id])return 0;
  return state.sandRemainders?.[id]??maxSandPortions;
}

// The inventory counts the open bag together with any unopened bags of this colour.
export function adjustSandPortions(state,id,change){
  const bags=state.inventory[id]||0;
  const total=Math.max(0,bags-1)*maxSandPortions+availableSandPortions(state,id)+change;
  if(total>0)state.inventory[id]=Math.ceil(total/maxSandPortions);
  else delete state.inventory[id];
  if(total%maxSandPortions)state.sandRemainders[id]=total%maxSandPortions;
  else delete state.sandRemainders[id];
}

export function sandPourCenter(points){
  if(!points.length)return null;
  let x=0,z=0;
  for(const p of points){x+=p.x;z+=p.z;}
  return {x:x/points.length,z:z/points.length};
}

export function sandPourLayer(points,u,v){
  let layer=0;
  for(const p of points){
    const dx=u-p.x,dz=v-p.z;
    const radialSquared=(dx*dx+dz*dz)/(sandPourRadius*sandPourRadius);
    if(radialSquared<1)layer+=portionHeight*(1-radialSquared)**2;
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
