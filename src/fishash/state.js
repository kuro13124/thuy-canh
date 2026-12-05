
export const catalog = Object.freeze([
  {id:'cube', name:'Cube 38', detail:'Kính phẳng · Dáng lập phương', model:'tank', width:38, depth:38, height:38, price:200000},
  {id:'shallow', name:'Shallow 45', detail:'Kính phẳng · Hồ thấp', model:'tank_long', width:45, depth:27, height:20, price:245000},
  {id:'stream', name:'Stream 76', detail:'Kính phẳng · Toàn cảnh ngang', model:'tank_long', width:76, depth:31, height:32, price:360000},
  {id:'curve', name:'Curve 83', detail:'Kính cong · Mặt trước uốn', model:'tank_bow', width:83, depth:49, height:48, price:520000},
  {id:'panorama', name:'Panorama 120', detail:'Kính phẳng · Khổ rộng', model:'tank_long', width:120, depth:50, height:50, price:1150000}
].map(Object.freeze));

export const stock = Object.fromEntries(catalog.map(item => [item.id, item]));
export const origin = Object.freeze({x:0,y:0,z:0,w:0});
export const startCredit = 5000000;
export const money = value => new Intl.NumberFormat('vi-VN').format(value) + ' ₫';
export const storageKey = 'fishash.space.1';
const axes = ['x','y','z','w'];
const coordinateLimit = Number.MAX_SAFE_INTEGER / 1000;

export function point(value) {
  if (!value || !axes.every(axis => Number.isFinite(value[axis]) && Math.abs(value[axis]) <= coordinateLimit)) return null;
  return Object.fromEntries(axes.map(axis => [axis, Math.round(value[axis]*1000)/1000 || 0]));
}

export function restore(raw) {
  const empty = {credit:startCredit, tanks:[], focus:{...origin}, next:1};
  try {
    const saved=JSON.parse(raw);
    if (!saved || !Number.isSafeInteger(saved.credit) || saved.credit<0 || saved.credit>startCredit || !Array.isArray(saved.tanks)) return empty;
    const ids=new Set(),tanks=[];
    for (const entry of saved.tanks) {
      if (!Number.isSafeInteger(entry?.id) || entry.id<1 || ids.has(entry.id) || !Object.hasOwn(stock,entry.kind)) continue;
      const location=point(entry.location);
      if (entry.location && !location) continue;
      ids.add(entry.id);
      tanks.push({id:entry.id,kind:entry.kind,location});
    }
    return {credit:saved.credit,tanks,focus:point(saved.focus)??{...origin},next:tanks.reduce((next,tank)=>Math.max(next,tank.id+1),1)};
  } catch { return empty; }
}

export function purchase(state, kind) {
  const item=Object.hasOwn(stock,kind)?stock[kind]:null;
  if (!item || item.price>state.credit) return null;
  const tank={id:state.next++,kind,location:null};
  state.credit-=item.price;state.tanks.push(tank);
  return tank;
}

export function placementIssue(state, tank, location) {
  const next=point(location);
  if (!next) return 'Nhập đủ bốn tọa độ hợp lệ.';
  const size=stock[tank.kind];
  for (const other of state.tanks) {
    const at=other.location;
    if (other.id===tank.id || !at || at.w!==next.w) continue;
    const adjacent=stock[other.kind];
    if (Math.abs(at.x-next.x)<(size.width+adjacent.width)/200 &&
        Math.abs(at.y-next.y)<(size.height+adjacent.height)/200 &&
        Math.abs(at.z-next.z)<(size.depth+adjacent.depth)/200) return 'Hai hồ đang chồng lên nhau tại lát W này.';
  }
  return '';
}
