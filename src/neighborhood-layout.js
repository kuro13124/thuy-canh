import {ROOM_WIDTH,ROOM_DEPTH} from './studio-room-layout.js';

const door=ROOM_WIDTH*.21,front=ROOM_DEPTH/2;
export const townStart={x:door,y:1.62,z:3.15,yaw:Math.PI-.10,pitch:-.035};
export const shopFront=12.4, bayWidth=2.58, shopHalfWidth=5.4;
export const counter={x:-3.15,width:2.75,depth:.77,backOffset:1.20};
export const sectionColors={fish:'#386f87',plant:'#9a4949',hardware:'#896830',supplies:'#ad6438',checkout:'#6c527d'};
export const bayShelfBase=.425;
export const shelfStep=bay=>bay.rows===3?.52:.70;
export const shelfSpan=bay=>bay.width-.12;
export const shelfCell=bay=>shelfSpan(bay)/bay.columns;
export const fishTankDisplay=Object.freeze({gap:.14,base:.029,height:.49,depth:.48,back:-.12,fill:.90});
export function shelfSlot(bay,index){
  const col=index%bay.columns,row=Math.floor(index/bay.columns);
  return {col,row,x:(col-(bay.columns-1)/2)*shelfCell(bay),y:(bay.rows-1-row)*shelfStep(bay)};
}
const shopSections={
  fish:'Cá nước ngọt',plant:'Cây thủy sinh',hardware:'Bộ lọc & đèn',supplies:'Thức ăn · Cát · Vật liệu lọc'
};
export function shopLayout(items){
  const bays=[];
  const furniture=items.filter(i=>i.kind==='tank'||i.kind==='stand');
  const fish=items.filter(i=>i.kind==='fish'),plants=items.filter(i=>i.kind==='plant');
  const islandCount=Math.floor(fish.length/3),wallCount=fish.length-islandCount*2;
  const behindFish=Math.max(2.71+Math.ceil(wallCount/6)*bayWidth,4+Math.ceil(islandCount/6)*bayWidth);
  const back=shopFront+Math.max(13.2,behindFish+2.4);
  const hardware=items.filter(i=>i.kind==='filter'||i.kind==='lamp');
  const shown=new Set([...furniture,...fish,...plants,...hardware]);
  const dry=items.filter(i=>!shown.has(i));
  const dryKinds=['media','substrate','rock','supply'];
  dry.sort((a,b)=>Number(b.action==='buyFood')-Number(a.action==='buyFood')||
    dryKinds.indexOf(a.kind)-dryKinds.indexOf(b.kind));
  function row(section,stock,{x,z,angle,columns=3,rows=2,spacing=bayWidth,width=bayWidth}){
    const count=columns*rows;
    for(let index=0;index<stock.length;index+=count){
      const offset=index/count*spacing;
      const horizontal=Math.abs(Math.sin(angle))>.5;
      bays.push({section,name:shopSections[section],x:x+(!horizontal?offset:0),
        z:z+(horizontal?offset:0),angle,columns,rows,width,items:stock.slice(index,index+count)});
    }
  }
  const halfTurn=Math.PI/2;
  row('hardware',hardware,{x:3.28,z:shopFront+.61,angle:0,columns:4,width:3.3});
  row('plant',plants,{x:4.85,z:shopFront+3.25,angle:-halfTurn});
  row('fish',fish.slice(0,wallCount),{x:-4.85,z:shopFront+2.71,angle:halfTurn});
  row('fish',fish.slice(wallCount,wallCount+islandCount),{x:-1.88,z:shopFront+4.0,angle:-halfTurn});
  row('fish',fish.slice(wallCount+islandCount),{x:-1.02,z:shopFront+4.0,angle:halfTurn});
  row('supplies',dry,{x:1.13,z:back-.55,angle:Math.PI,columns:5,rows:3,width:2.76,spacing:2.76});
  return {bays,back,furniture,counterZ:back-counter.backOffset};
}
export function bayPoint(bay,along,forward){
  const cos=Math.cos(bay.angle),sin=Math.sin(bay.angle);
  return {x:bay.x+along*cos+forward*sin,z:bay.z-along*sin+forward*cos};
}
function blocks(bay,x,z){
  const dx=x-bay.x,dz=z-bay.z,cos=Math.cos(bay.angle),sin=Math.sin(bay.angle);
  return Math.abs(dx*cos-dz*sin)<bay.width/2+.11&&Math.abs(dx*sin+dz*cos)<.50;
}
export function townZone(x,z){
  if(Math.abs(x)<=ROOM_WIDTH/2&&z<=front)return 'home';
  if(z>=shopFront&&Math.abs(x)<shopHalfWidth)return 'shop';
  return z<5.7?'yard':'street';
}
export function townWalkable(x,z,layout){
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
  if(z<shopFront+.96&&x<-1.18&&x>-3.29)return false;
  // The customer stays in front of the register and can walk around the island.
  if(z>layout.counterZ-counter.depth/2-.11&&Math.abs(x-counter.x)<counter.width/2+.11)return false;
  return Math.abs(x)<shopHalfWidth-.23&&z<layout.back-.28&&!layout.bays.some(bay=>blocks(bay,x,z));
}
