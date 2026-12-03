import {ROOM_WIDTH,ROOM_DEPTH} from './studio-room-layout.js';

const door=ROOM_WIDTH*.21,front=ROOM_DEPTH/2;
export const townStart={x:door,y:1.62,z:3.15,yaw:Math.PI-.10,pitch:-.035};
export const shopFront=12.4, bayWidth=2.58, shelfX=2.35;
export const departments=[
  ['Cá nước ngọt',['fish']],['Vườn thủy sinh',['plant']],['Hồ kính & chân kệ',['tank','stand']],
  ['Lọc & chiếu sáng',['filter','media','lamp']],['Nền & trang trí',['substrate','rock']],['Vật tư chăm hồ',['supply']]
];
export function shopLayout(items){
  const sections=departments.map(([name,kinds])=>({name,items:items.filter(i=>kinds.includes(i.kind))}));
  const other=items.filter(i=>!departments.some(([,kinds])=>kinds.includes(i.kind)));
  if(other.length)sections.push({name:'Phụ kiện',items:other});
  const bays=[],lengths=[0,0];
  for(const section of sections){
    for(let i=0;i<section.items.length;i+=6){
      const side=['fish','plant'].includes(section.items[i].kind)?0:1;
      bays.push({name:section.name,side:side?1:-1,z:shopFront+2.1+lengths[side]++*bayWidth,items:section.items.slice(i,i+6)});
    }
  }
  return {bays,back:shopFront+2.15+Math.max(...lengths)*bayWidth};
}
export function townZone(x,z){
  if(Math.abs(x)<=ROOM_WIDTH/2&&z<=front)return 'home';
  if(z>=shopFront&&Math.abs(x)<3.3)return 'shop';
  return z<5.7?'yard':'street';
}
export function townWalkable(x,z,back){
  if(z<=front-.10)return Math.abs(x)<ROOM_WIDTH/2-.10&&z>-front+.10;
  if(z<front+.12)return Math.abs(x-door)<.35;
  if(z<5.62){
    if(Math.abs(x)>2.94)return false;
    if(z>4.1&&((x<.22)||(x>1.65)))return false; // Raised garden beds.
    return !(Math.abs(Math.abs(x)-2.02)<.18&&Math.abs(z-3.95)<.18);
  }
  if(z<5.94)return Math.abs(x-door)<.64;
  if(z<shopFront-.13){
    if(Math.abs(x-4.25)<.90&&Math.abs(z-11.54)<.34)return false;
    if(Math.abs(x-1.87)<.42&&Math.abs(z-11.70)<.32)return false;
    if(Math.abs(Math.abs(x)-2.89)<.41&&Math.abs(z-(shopFront-.43))<.41)return false;
    for(const post of [-12,-3,6])if(Math.hypot(x-post,z-12.1)<.24)return false;
    return Math.abs(x)<14.8;
  }
  if(z<shopFront+.15)return Math.abs(x)<1.14;
  if(z<shopFront+.96&&x<-1.18)return false;
  if(z>back-1.28&&x<-0.88||z>back-.85&&x>-.12&&x<1.82)return false;
  return Math.abs(x)<shelfX-.29&&z<back-.33;
}
