const products=[
  ['sand_pale','Cát suối sáng','substrate',18000,'Layers','Cát mịn tông vàng nhạt, có thể đổ thành một mảng hoặc trải khắp nền.'],
  ['sand_dark','Cát đen','substrate',24000,'Layers','Cát hạt tối màu để tạo dải nền hoặc làm nền trồng cây.'],
  ['rock_slate','Đá phiến','rock',22000,'Shell','Khối đá phiến dẹt với các lớp vân xám.'],
  ['rock_river','Đá cuội suối','rock',14000,'Shell','Viên cuội tròn với bề mặt nhẵn, thích hợp đặt thành từng cụm.']
];
export const hardscapeItems=Object.freeze(products.map(([id,name,kind,price,icon,description])=>
  Object.freeze({id,name,kind,price,icon,description,color:'slate'})));
export const hardscapeById=Object.freeze(Object.fromEntries(hardscapeItems.map(item=>[item.id,item])));

export const sandPatchRadius=.32;
const rootPlants=new Set(['amazon_sword','vallisneria','cryptocoryne','rotala','ludwigia','bacopa']);
export const needsSubstrate=id=>rootPlants.has(id);
export function sandAt(tank,point,patches=tank.sandPatches,base=tank.substrate){
  return !!base||patches.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<=sandPatchRadius);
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
export function installHardscape(tank,item,position,coverage){
  if(item.kind==='substrate'&&coverage==='full'){tank.substrate=item.id;return;}
  const rock=item.kind==='rock',key=nextHardscapeKey(tank,item.kind);
  tank.layoutSerial++;
  (rock?tank.rocks:tank.sandPatches).push({key,id:item.id,x:position.x,z:position.z});
}
