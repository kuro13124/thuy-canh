import {BoxGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial,Shape,ExtrudeGeometry,Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const finishes={
  M_WhiteOak:[0xe5d7bd,.52,0],M_Walnut:[0xd3bba4,.53,0],M_Teak:[0xe7c9a6,.53,0],
  ivory:[0xe4e3dc,.67,0],shadow:[0x262726,.79,0],steel:[0x303637,.6,.22],
  aluminum:[0x8b9494,.43,.49],hardware:[0x4b514f,.37,.55],cane:[0xae8453,.84,0]
};

export function modelStand(design){
  const {style,finish}=design;
  const w=design.width/100,d=design.depth/100,h=design.height/100;
  const bow=design.bow/100,shelf=design.shelfHeight/100;
  const group=new Group(),batches=new Map();
  const marker=(name,y)=>{const m=new Group();m.name=name;m.position.y=y;group.add(m);};
  marker('TankSeat',h);marker('ServiceShelf',shelf);

  function part(material,geometry){
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material).push(geometry.index?geometry.toNonIndexed():geometry);
    if(geometry.index)geometry.dispose();
  }
  function board(material,x,y,z,width,height,depth,radius=.003){
    const shape=radius?new RoundedBoxGeometry(width,height,depth,2,radius):new BoxGeometry(width,height,depth);
    part(material,shape.translate(x,y,z));
  }
  function cylinder(material,x,y,z,radius,height,top=radius){
    part(material,new CylinderGeometry(top,radius,height,16).translate(x,y,z));
  }
  function rod(material,a,b,thickness){
    const start=new Vector3(...a),end=new Vector3(...b),dir=end.clone().sub(start);
    const geo=new BoxGeometry(thickness,dir.length(),thickness);
    geo.rotateZ(-Math.atan2(dir.x,dir.y));
    part(material,geo.translate(...start.lerp(end,.5).toArray()));
  }
  function curved(material,outline,top,thickness){
    const profile=new Shape();
    outline.forEach(([x,z],i)=>i?profile.lineTo(x,z):profile.moveTo(x,z));
    profile.closePath();
    const geo=new ExtrudeGeometry(profile,{depth:thickness,bevelEnabled:false}).rotateX(Math.PI/2).translate(0,top,0);
    const {normal,position,uv}=geo.attributes;
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,position.getX(i)/w+.5,Math.abs(normal.getY(i))>.5?(position.getZ(i)/d+.5):1-position.getY(i)/h);
    geo.clearGroups();
    part(material,geo);
  }
  function top(){board(finish,0,h-.014,0,w,.028,d,.003);}
  function cabinet({body=finish,recess=.016,base=.042}={}){
    const bw=w-recess*2,bd=d-recess*2,topY=h-.029,thick=.017;
    board('shadow',0,base/2,0,bw-.045,base,bd-.055,.004);
    board(body,0,shelf-.009,0,bw,.018,bd);
    for(const side of [-1,1])
      board(body,side*(bw-thick)/2,(topY+base)/2,-.006,thick,topY-base,bd-.012);
    // Split back panel leaves a vertical chase for hoses and cables.
    for(const side of [-1,1])
      board(body,side*(bw+.064)/4,(topY+shelf)/2,-bd/2+thick/2,(bw-.064)/2,topY-shelf,thick);
    return {width:bw-.005,z:bd/2-.006,bottom:shelf+.006,top:topY-.009};
  }
  function doors(area,kind){
    const count=w>1.15?3:kind==='cane'?1:2,gap=.005;
    const width=(area.width-gap*(count-1))/count,height=area.top-area.bottom;
    const y=area.bottom+height/2,z=area.z;
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*(width+gap),pullX=x+(i===0?1:-1)*(width/2-.034);
      if(kind==='cabinet'){
        board(finish,x,y-.006,z,width,height-.012,.019);
        board('shadow',x,area.top-.006,z-.008,width-.006,.009,.012);
        continue;
      }
      const border=.027;
      board('shadow',x,y,z-.009,width,height,.014);
      for(const side of [-1,1]){
        board(finish,x+side*(width-border)/2,y,z,border,height,.021);
        board(finish,x,y+side*(height-border)/2,z,width-2*border,border,.021);
      }
      if(kind==='slat'){
        const inner=width-2*border,num=Math.floor(inner/.018),step=inner/num;
        for(let j=0;j<num;j++)board(finish,x+(j-(num-1)/2)*step,y,z,step*.72,height-2*border,.016,.0015);
      }else{
        const pitch=.008,iw=width-2*border,ih=height-2*border;
        const nx=Math.floor(iw/pitch),ny=Math.floor(ih/pitch);
        for(let j=0;j<nx;j++)board('cane',x+(j-(nx-1)/2)*pitch,y,z+.001,.0024,ih,.0024,0);
        for(let j=0;j<ny;j++)board('cane',x,y+(j-(ny-1)/2)*pitch,z+.003,iw,.0024,.0022,0);
      }
      board('hardware',pullX,area.top-height*.32,z+.013,.011,.068,.014,.0025);
    }
  }

  if(style==='bow'){
    const outline=(width,depth,curve)=>{
      const face=Array.from({length:33},(_,i)=>{
        const u=i/16-1;return [u*width/2,depth/2+curve*(1-u*u)];
      });
      return [[-width/2,-depth/2],[width/2,-depth/2],...face.reverse()];
    };
    curved(finish,outline(w,d,bow),h,.030);
    curved('shadow',outline(w-.090,d-.084,bow-.016),.066,.066);
    curved(finish,outline(w-.048,d-.052,bow-.012),shelf,.024);
    // Separate bowed doors left and right leave a narrow centre reveal.
    const panelW=w-.037,panelD=d-.041,panelBow=bow-.012;
    for(const side of [-1,1]){
      board(finish,side*(panelW-.018)/2,(h+shelf)/2,-.009,.018,h-shelf-.032,panelD-.014);
      board(finish,side*(panelW+.060)/4,(h+shelf)/2,-panelD/2,(panelW-.060)/2,h-shelf-.033,.016);
      const front=Array.from({length:17},(_,i)=>{
        const x=side*(.003+(panelW/2-.003)*i/16);return [x,panelD/2+panelBow*(1-(2*x/panelW)**2)];
      });
      curved(finish,[...front,...front.map(([x,z])=>[x,z-.022]).reverse()],h-.044,h-shelf-.049);
      board('hardware',side*.045,h-.179,panelD/2+panelBow+.005,.010,.10,.016);
    }
    curved('hardware',outline(w-.005,d-.005,bow),h-.031,.004);
  }else if(style==='pedestal'){
    top();
    board('shadow',0,.018,0,w-.064,.036,d-.064,.008);
    board(finish,0,shelf-.018,0,w-.026,.036,d-.026,.005);
    const rise=h-shelf-.028,y=shelf+rise/2;
    for(const side of [-1,1])board(finish,side*(w*.32-.009),y,0,.018,rise,d*.65,.005);
    board(finish,0,y-.009,d*.315,w*.64-.002,rise-.018,.016,.005);
  }else if(style==='steel'||style==='braced'||style==='alloy'){
    top();
    const alloy=style==='alloy',metal=alloy?'aluminum':'steel',t=alloy?.047:.032,foot=alloy?.027:.016;
    const x=w/2-t/2-.008,z=d/2-t/2-.008,span=2*z+t;
    const beamY=h-.028-t/2;
    for(const side of [-1,1]){
      board(metal,0,beamY,side*z,2*x+t,t,t);
      board(metal,side*x,beamY,0,t,t,span-2*t);
      board(metal,0,shelf-.018-t/2,side*z,2*x+t,t,t);
    }
    for(const sx of alloy?[-1,0,1]:[-1,1])for(const sz of [-1,1]){
      const cx=sx*x,cz=sz*z;
      board(metal,cx,(h-.028+foot)/2,cz,t,h-.028-foot,t);
      cylinder('shadow',cx,foot/3,cz,t*.55,foot*2/3);
      cylinder('hardware',cx,foot*.75,cz,t*.27,foot*.5);
      if(alloy){
        const grooveH=h-.028-foot-.010;
        for(const edge of [-1,1])board('hardware',cx+edge*.011,(h-.028+foot)/2,cz+t/2+.0005,.0034,grooveH,.0014,0);
      }
      board('hardware',cx,beamY,cz+sz*(t/2+.001),t*.48,.012,.003);
    }
    board(finish,0,shelf-.010,0,2*x-t-.004,.020,span-2*t-.002);
    if(style==='braced'){
      for(const side of [-1,1])rod(metal,[side*x,shelf,-z],[-side*x,beamY,-z],.014);
    }
  }else{
    top();const area=cabinet();doors(area,style);
  }

  for(const [name,geometries] of batches){
    const [color,roughness,metalness]=finishes[name];
    const material=new MeshStandardMaterial({name,color,roughness,metalness});
    group.add(new Mesh(geometries.length===1?geometries[0]:mergeGeometries(geometries),material));
    if(geometries.length>1)for(const geo of geometries)geo.dispose();
  }
  return group;
}
