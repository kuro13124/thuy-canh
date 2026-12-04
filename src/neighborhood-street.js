import * as T from 'three';
import facadeAtlas from './assets/town/facades.webp';
import mangoBranch from './assets/town/mango.webp';
import fascia from './assets/town/fascia.webp';
import homeFront from './assets/town/home.webp';
import packingWall from './assets/town/packing-wall.webp';
import aquariumBacks from './assets/town/aquarium-backs.webp';
import {architecturalFinishes} from './neighborhood-finishes.js';
import {shopFront,bayWidth,shopHalfWidth,bayPoint,bayShelfBase,shelfStep,shelfCell,shelfSlot,fishTankDisplay,counter,sectionColors} from './neighborhood-layout.js';
import {shopOwner} from './neighborhood-owner.js';

// Architecture and planting share geometry. The stone grain is projected in
// metres so the aggregate stays the same size on a curb and on the roadway.
export function streetArchitecture(root,layout){
  const finishes=architecturalFinishes();
  const grain=document.createElement('canvas');grain.width=grain.height=128;
  const ctx=grain.getContext('2d'),pixels=ctx.createImageData(128,128);
  let seed=933;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<pixels.data.length;i+=4){
    const value=188+Math.floor(random()*67);
    pixels.data.set([value,value,value,255],i);
  }
  ctx.putImageData(pixels,0,0);
  const noise=new T.CanvasTexture(grain);noise.wrapS=noise.wrapT=T.RepeatWrapping;
  const surface=new T.MeshStandardMaterial({roughness:.88,map:noise});
  surface.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 townPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'townPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader='varying vec3 townPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb*=texture2D(map,(townPoint.xz+vec2(.31,.83)*townPoint.y)*2.1).rgb;');
  };
  const metal=new T.MeshStandardMaterial({roughness:.42,metalness:.47});
  const glow=new T.MeshBasicMaterial();
  const water=new T.MeshStandardMaterial({color:0x9bc9c0,transparent:true,opacity:.29,roughness:.18,depthWrite:false});
  const porchBulb=new T.PointLight(0xffc897,0,5),awningBulb=new T.PointLight(0xd7f6ee,0,7);
  const streetBulb=new T.PointLight(0xffc99b,0,11);
  porchBulb.position.set(1.5,2.13,2.49);awningBulb.position.set(.20,2.52,shopFront-.59);
  streetBulb.position.set(-3,4.43,10.98);root.add(porchBulb,awningBulb,streetBulb);
  const triangle=new T.Shape();triangle.moveTo(-.5,0);triangle.lineTo(.5,0);triangle.lineTo(0,1);triangle.closePath();
  const loader=new T.TextureLoader();
  function photo(url){
    const tex=loader.load(url);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  const branch=new T.MeshStandardMaterial({map:photo(mangoBranch),alphaTest:.40,side:T.DoubleSide,roughness:.82,envMapIntensity:.35});
  const facadeMaterial=new T.MeshStandardMaterial({map:photo(facadeAtlas),roughness:.86,envMapIntensity:.36});
  function panel(material,x,y,z,w,h,angle,uvRect=[0,0,1,1]){
    const geometry=new T.PlaneGeometry(w,h),uv=geometry.attributes.uv;
    const [u0,v0,u1,v1]=uvRect;
    for(let i=0;i<uv.count;i++)uv.setXY(i,u0+(u1-u0)*uv.getX(i),v0+(v1-v0)*uv.getY(i));
    const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.y=angle;
    mesh.receiveShadow=true;root.add(mesh);return mesh;
  }
  const shapes={box:new T.BoxGeometry(),gable:new T.ExtrudeGeometry(triangle,{depth:1,bevelEnabled:false}),round:new T.CylinderGeometry(.5,.5,1,12),pot:new T.CylinderGeometry(.50,.36,1,14),
    spray:new T.PlaneGeometry(1,1),leaf:new T.IcosahedronGeometry(.5,1)};
  const batches=new Map(),part=new T.Object3D();
  function add(shape,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,material=surface){
    const key=shape+material.uuid;
    if(!batches.has(key))batches.set(key,{geo:shapes[shape],material,entries:[]});
    part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(rx,ry,rz);
    part.updateMatrix();batches.get(key).entries.push([part.matrix.clone(),new T.Color(color)]);
  }
  const box=(...args)=>add('box',...args);
  const clad=(finish,x,y,z,w,h,d,tint=0xffffff,rx=0,ry=0,rz=0)=>box(x,y,z,w,h,d,tint,rx,ry,rz,finish);
  const enamel=0xe7dfce,teal=0x305e55,iron=0x384342,paving=0xc2b8a7,wood=0x977556;
  function sign(text,x,y,z,w,h,angle,background='#254b44',ink='#fff3cf'){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.max(104,Math.round(1024*h/w));
    const c=canvas.getContext('2d');c.fillStyle=background;c.fillRect(0,0,canvas.width,canvas.height);
    c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(10,10,1004,canvas.height-20);
    c.font='600 '+Math.round(canvas.height*.49)+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
    c.fillText(text,512,canvas.height*.53,948);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    label.rotation.y=angle;label.position.set(x,y,z);root.add(label);
  }
  function roof(x,z,w,d,eave,color){
    const rise=w*.18,run=w/2+.23,a=Math.atan2(rise,run),s=Math.hypot(rise,run);
    add('gable',x,eave-.035,z-d/2,w,rise,d,0xc5b7a2);
    for(const side of [-1,1]){
      clad(finishes.roof,x+side*run/2,eave+rise/2,z,s,.13,d+.48,0xffd9ba,0,0,-side*a);
      for(let i=1;i<8;i++){
        const f=i/8;box(x+side*run*f,eave+rise*(1-f)+.08,z,.034,.033,d+.50,0x795143,0,0,-side*a);
      }
    }
    box(x,eave+rise+.08,z,.16,.14,d+.54,0xa1664d);
  }
  function tree(x,z,h){
    add('round',x,h*.32,z,h*.053,h*.64,h*.052,0x8c7760,0,0,.025,finishes.oak);
    for(let j=0;j<14;j++){
      const angle=j*2.39996,dist=h*(.09+random()*.17);
      const px=x+Math.cos(angle)*dist,pz=z+Math.sin(angle)*dist,py=h*(.57+j*.025);
      add('round',(x+px)/2,py-.24,(z+pz)/2,.04,h*.28,.044,0x7b6952,Math.sin(angle)*.50,0,-Math.cos(angle)*.50,finishes.oak);
      for(let k=0;k<3;k++){
        const span=h*(.25+random()*.11);
        add('spray',px,py+(k-1)*.13,pz,span,span,1,
          [0x849981,0xa4b794,0xb9c5a5][(j+k)%3],(random()-.45)*.85,angle+k*1.05,(random()-.50)*1.1,branch);
      }
    }
  }
  function planter(x,z,scale){
    add('pot',x,.20*scale,z,.55*scale,.40*scale,.55*scale,0xab7050);
    add('round',x,.405*scale,z,.47*scale,.014,.47*scale,0x534535);
    for(let i=0;i<7;i++){
      const a=i*2.4,r=.11*scale;
      add('spray',x+Math.sin(a)*r,.68*scale,z+Math.cos(a)*r,.55*scale,.64*scale,1,
        i%2?0xb7cda6:0xa6bc99,.06,a,Math.sin(a)*.55,branch);
    }
  }
  function facade(x,z,w,h,dir,color){
    clad(finishes.stucco,x,h/2,z,w,h,4.2,color);
    const tall=(dir<0&&x<0)||(dir>0&&x%2===0);
    if(tall){
      clad(finishes.stucco,x,h+1.08,z,w,2.16,4.2,color);
      box(x,h+.02,z+dir*2.33,w+.18,.16,.73,enamel);
      box(x,h+.74,z+dir*2.65,w,.047,.042,iron);
      for(let i=0;i<15;i++)box(x-w*.48+i*w*.069,h+.39,z+dir*2.65,.035,.68,.04,iron);
      for(const side of [-1,1]){
        box(x+side*w*.24,h+.93,z+dir*2.13,.90,1.62,.05,0x58716b);
        for(let i=0;i<6;i++)box(x+side*w*.24-.34+i*.14,h+.93,z+dir*2.17,.026,1.60,.029,enamel);
      }
    }
    roof(x,z,w,4.2,h+(tall?2.16:0),0xa36852);
    const face=z+dir*2.13;
    const index=(Math.abs(Math.round(x/7))+(dir>0?0:1)+(x<0?2:0))%4;
    const u=(index%2)*.5,v=index<2?.5:0;
    panel(facadeMaterial,x,h*.50,face,w,h,dir<0?Math.PI:0,[u+.001,v+.003,u+.499,v+.497]);
    clad(finishes.pavers,x,.045,face+dir*.17,w+.09,.09,.39);
    if(index===0||index===2){
      clad(finishes.metal,x,2.85,face+dir*.37,w*.72,.062,.85,0xb3c9c2,-dir*.13);
      for(const side of [-1,1])box(x+side*w*.30,2.73,face+dir*.22,.035,.038,.56,iron,-dir*.43);
    }
    if(tall){
      const acX=x+w*.30;box(acX,h+1.50,face+dir*.15,.61,.43,.26,0xc4c6bd);
      for(let i=0;i<8;i++)box(acX-.23+i*.064,h+1.50,face+dir*.291,.025,.30,.012,0x676f68);
      add('round',acX+.36,h*.70,face+dir*.018,.036,h*1.39,.036,0xc4bb9d);
    }
  }
  // The asphalt sits below the pavement. Separate curb stones, drain slots,
  // expansion joints and worn road markings give walking distances a scale.
  box(0,-.35,12,95,.31,80,0x887e69);
  clad(finishes.asphalt,0,-.18,8.75,84,.23,3.86,0xc5c2be);
  for(const z of [6.28,11.55]){
    clad(finishes.pavers,0,-.086,z,84,.15,1.80,0xfff2da);
    const edge=z<8?6.91:10.65;
    for(let x=-25;x<25;x+=1.2)box(x,.002,edge,1.185,.10,.16,0xb1aca4);

    for(let x=-14;x<=14;x+=7){
      const drain=edge+(z<8?.18:-.18);box(x,-.054,drain,.62,.025,.28,iron);
      for(let j=0;j<8;j++)box(x-.25+j*.072,-.036,drain,.032,.01,.24,0x787a71);
    }
  }
  for(let x=-40;x<41;x+=3.9)box(x,-.058,8.8,1.27,.004,.052,0xd1b071);
  for(let i=0;i<6;i++)box(.84,-.056,7.23+i*.57,1.57,.005,.24,0xd4cec0);
  for(const x of [-35,-28,-21,-14,-7,7,14,21,28,35]){
    facade(x,2.95,4.9,3.0+random()*.65,1,x%2?0xc5bda4:0xc5a692);
    facade(x+Math.sign(x)*1.08,15.05,4.75,3.05+random()*.62,-1,x%2?0xabc0af:0xd6c4af);
    tree(x+2.35,5.87,3.7+random()*.9);tree(x-2.45,11.98,3.55);
  }
  for(const x of [-18,-9,0,9,18]){
    box(x-3,.0,12.1,.46,.06,.47,0xaba49b);
    add('round',x-3,2.62,12.1,.14,5.24,.14,0x9d9a89);
    box(x-3,4.92,12.1,.18,.12,1.15,iron);
    box(x-3,4.59,11.52,.051,.055,1.14,iron,.09);
    box(x-3,4.60,10.96,.19,.076,.41,0x636760);
    box(x-3,4.56,10.96,.151,.014,.34,0xf6e4bf,0,0,0,glow);
    if(x<18)for(let j=0;j<3;j++)for(let k=0;k<8;k++){
      const a=k/8,b=(k+1)/8,level=t=>4.95-.45*Math.sin(Math.PI*t);
      box(x-3+(a+b)*4.5,(level(a)+level(b))/2,11.72+j*.35,1.15,.020,.021,iron,0,0,Math.atan2(level(b)-level(a),1.125));
    }
  }
  // Home garden, rain awning and a clear route from the gate to the door.
  roof(0,0,4.4,3.5,2.79,0xaa6651);
  clad(finishes.soil,0,-.096,3.85,6.2,.15,4.05);
  clad(finishes.pavers,0,-.035,2.86,4.5,.065,2.25,0xffebd5);
  for(let i=0;i<6;i++)clad(finishes.pavers,.93,-.014,3.80+i*.37,1.38,.037,.347,i%2?0xf3ecdd:0xddd5bf);
  for(const x of [-2.02,2.02]){
    box(x,1.17,3.95,.115,2.34,.115,teal);box(x,.12,3.95,.25,.24,.24,enamel);
    box(x,2.40,2.9,.09,.14,2.42,teal,-.092);
  }
  const homeMat=new T.MeshStandardMaterial({map:photo(homeFront),roughness:.92,envMapIntensity:.30});
  // Preserve the opening in the original house mesh, including its view into
  // the aquarium room. Stretch the jambs to the measured, walkable doorway.
  const wallLeft=-2.2,doorLeft=.474,doorRight=1.374,wallRight=2.2;
  panel(homeMat,(wallLeft+doorLeft)/2,1.4,1.754,doorLeft-wallLeft,2.8,0,[0,0,.600,1]);
  panel(homeMat,(wallRight+doorRight)/2,1.4,1.754,wallRight-doorRight,2.8,0,[.806,0,1,1]);
  panel(homeMat,(doorLeft+doorRight)/2,2.45,1.754,.90,.70,0,[.600,.739,.806,1]);
  clad(finishes.stucco,-.96,.79,1.795,1.22,.063,.15,0xecdfbc);
  add('round',2.09,1.13,3.88,.064,2.26,.064,teal);
  box(1.64,1.93,1.84,.19,.23,.13,iron);
  box(1.64,1.94,1.914,.12,.13,.023,0xeedec1);
  box(0,2.35,4.03,4.54,.15,.13,teal);
  clad(finishes.metal,0,2.52,2.88,4.55,.075,2.54,0xaacebd,.092);
  for(let x=-2.2;x<=2.23;x+=.14)box(x,2.568,2.88,.021,.035,2.54,0x8fa395,.092);
  for(const x of [-2.94,2.94]){
    clad(finishes.stucco,x,.34,3.73,.14,.68,4.18,0xe9dfcb);
    for(let z=1.9;z<5.8;z+=.36)box(x,.81,z,.055,.30,.055,teal);
    box(x,.93,3.73,.07,.055,4.18,teal);
  }
  for(const [x,w] of [[-1.36,3.13],[2.32,1.22]]){
    clad(finishes.stucco,x,.25,5.72,w,.50,.19,0xe9dfcb);
    box(x,.52,5.72,w+.04,.07,.23,enamel);
    for(let i=0;i<Math.ceil(w/.22);i++)box(x-w/2+i*.22+.08,.72,5.72,.033,.39,.036,teal);
    box(x,.9,5.72,w,.055,.05,teal);
  }
  tree(-1.7,4.80,2.75);planter(1.78,2.22,1.18);planter(-1.62,2.10,.90);
  for(let i=0;i<16;i++){
    const x=i<11?-2.78+(i%6)*.50:1.9+(i%3)*.34,z=4.45+(i%2)*.53;
    add('spray',x,.23,z,.54,.49,1,0xa2bd8c,.08,i*.81,.09,branch);
    for(let j=0;j<3;j++)add('leaf',x+(random()-.5)*.29,.38+random()*.10,z+(random()-.5)*.28,.068,.053,.06,i%2?0xd49c81:0xe4c97c);
  }
  sign('12',1.64,1.51,1.775,.29,.23,0,'#284e6a','#fff4df');
  sign('NHÀ SỐ 12',-.71,.32,5.824,1.06,.23,0);

  const depth=layout.back-shopFront,mid=shopFront+depth/2;
  clad(finishes.terrazzo,0,-.091,mid,shopHalfWidth*2,.18,depth);
  for(const x of [-shopHalfWidth,shopHalfWidth])clad(finishes.stucco,x,1.56,mid,.17,3.12,depth,0xe5ded2);
  box(0,1.56,layout.back,shopHalfWidth*2+.17,3.12,.15,0xc9c5b4);
  box(0,3.17,mid,shopHalfWidth*2+.19,.17,depth+.24,0xb0b6a8);


  for(const side of [-1,1]){
    clad(finishes.stucco,side*4.32,1.54,shopFront,2.12,3.08,.19,0xcbd0bb);
    box(side*4.33,.53,shopFront-.11,2.12,1.06,.09,teal);
    box(side*2.32,.39,shopFront,1.96,.78,.14,teal);
    for(const x of [1.35,2.32,3.28])box(side*x,1.72,shopFront,.075,2.84,.104,teal);
    box(side*2.32,2.85,shopFront,2.0,.11,.13,teal);
    box(side*2.32,.84,shopFront,2.0,.09,.17,enamel);
    const glass=new T.Mesh(new T.BoxGeometry(1.86,1.92,.022),new T.MeshStandardMaterial({color:0x9fc9ca,roughness:.16,transparent:true,opacity:.20,depthWrite:false}));
    glass.position.set(side*2.32,1.83,shopFront);root.add(glass);
    planter(side*2.89,shopFront-.43,1.22);
  }
  // A display tank faces the pavement through the front window. Its brass
  // light, timber cabinet, sloping gravel and driftwood read from the street.
  const fx=-2.23,fz=shopFront+.49;
  clad(finishes.oak,fx,.48,fz,1.81,.95,.68,0xae886a);
  for(const s of [-1,1])clad(finishes.oak,fx+s*.445,.49,fz-.35,.855,.84,.027,0xc5a37e);
  box(fx,1.0,fz,1.84,.065,.72,0x39473e);
  box(fx,1.082,fz,1.76,.104,.64,0xb5a180,.04);
  box(fx,1.37,fz+.319,1.78,.62,.018,0x456766);
  panel(new T.MeshBasicMaterial({map:photo(aquariumBacks)}),fx,1.38,fz+.305,1.76,.56,Math.PI,[.501,.002,.999,.498]);
  box(fx,1.37,fz-.32,1.80,.63,.015,0x97c4c0,0,0,0,water);
  box(fx,1.67,fz,1.79,.012,.64,0xb9dfda,0,0,0,water);
  for(const s of [-1,1]){
    box(fx+s*.897,1.36,fz,.018,.64,.65,0xaecdc2,0,0,0,water);
    box(fx+s*.76,1.83,fz,.024,.29,.024,iron);
  }
  box(fx,1.975,fz,1.65,.052,.18,0x655d4b);
  box(fx,1.945,fz,1.54,.012,.13,0xf0ffdd,0,0,0,glow);
  for(let i=0;i<11;i++){
    const x=fx-.77+(i%6)*.27,z=fz+(i<6?.16:-.12);
    add('leaf',x,1.12,z,.23,.13,.15,0x726952,.22,i,.14);
  }
  for(let i=0;i<4;i++)add('round',fx-.19+i*.10,1.29+i*.025,fz,.047-i*.005,.45-i*.045,.047-i*.005,0x68503d,.1,0,-.8+i*.23);
  box(0,3.12,shopFront-.12,6.85,.64,.26,teal);
  box(0,3.73,shopFront-.095,6.84,1.23,.26,0x394e48);
  panel(new T.MeshStandardMaterial({map:photo(fascia),roughness:.59,metalness:.12,envMapIntensity:.45}),
    0,3.73,shopFront-.236,6.82,1.22,Math.PI);
  sign('CÁ KIỂNG NƯỚC NGỌT   •   THỦY SINH   •   PHỤ KIỆN',0,3.025,shopFront-.264,6.55,.25,Math.PI,'#e6dcc0','#234951');
  box(0,2.72,shopFront-.64,6.89,.095,1.30,0xb09e7d,-.092);
  for(let i=0;i<28;i++){
    const x=-3.35+i*.248,color=i%2?0x5b8176:0xe6d7b7;
    box(x,2.77,shopFront-.65,.249,.037,1.30,color,-.092);box(x,2.63,shopFront-1.28,.249,.15,.045,color);
  }
  sign('LỐI RA   ·   NHÀ SỐ 12',0,2.53,shopFront+.08,2.36,.28,0);
  const benchWall=new T.MeshStandardMaterial({map:photo(packingWall),roughness:.82,envMapIntensity:.45});
  panel(benchWall,counter.x,1.32,layout.back-.092,3.68,2.56,Math.PI);
  sign('TÍNH TIỀN · HỒ & KỆ',counter.x,2.78,layout.back-.10,2.42,.27,Math.PI,sectionColors.checkout,'#fff4df');
  // Rolled shutter, folding pavement sign and a parked step-through scooter.
  add('round',0,2.80,shopFront+.11,.18,6.36,.18,0x909895,0,0,Math.PI/2,metal);
  for(const x of [-3.16,3.16])box(x,1.35,shopFront-.07,.043,2.7,.061,iron);
  const boardX=1.87,boardZ=11.62;
  box(boardX,.49,boardZ,.61,.89,.056,wood,-.09);
  box(boardX,.44,boardZ+.22,.61,.87,.045,wood,.28);
  sign('CÁ KIỂNG',boardX,.62,boardZ-.075,.51,.24,Math.PI,'#25483d','#fff1cc');
  sign('CÂY • CÁM • LỌC',boardX,.38,boardZ-.055,.51,.16,Math.PI,'#25483d','#e9e9ca');
  const bikeX=4.25,bikeZ=11.54;
  for(const dx of [-.55,.55]){
    add('round',bikeX+dx,.25,bikeZ,.47,.11,.47,0x303331,Math.PI/2,0,0);
    add('round',bikeX+dx,.25,bikeZ-.065,.31,.031,.31,0x9b9b91,Math.PI/2,0,0,metal);
    add('round',bikeX+dx,.25,bikeZ-.089,.18,.018,.18,0x515b58,Math.PI/2,0,0,metal);
  }
  add('leaf',bikeX-.35,.53,bikeZ,.94,.32,.34,0x566c6b);
  add('leaf',bikeX-.30,.71,bikeZ,.82,.14,.34,0x343938);
  box(bikeX+.13,.32,bikeZ,.55,.07,.27,0x3b4140);
  box(bikeX+.45,.55,bikeZ,.16,.60,.22,0x6e8380,0,0,.27);
  box(bikeX+.57,.31,bikeZ,.045,.26,.065,0xb4b4a6,0,0,.24,metal);
  add('leaf',bikeX+.39,.87,bikeZ,.26,.20,.36,0x697976);
  box(bikeX+.50,.89,bikeZ,.036,.084,.17,0xeedcc0,0,0,0,glow);
  box(bikeX+.34,.87,bikeZ,.045,.045,.52,iron);
  box(bikeX+.34,.99,bikeZ-.18,.02,.25,.021,iron,0,0,-.23);
  add('leaf',bikeX+.36,1.12,bikeZ-.18,.12,.083,.04,0xb1beb6);
  box(bikeX-.69,.53,bikeZ,.06,.08,.18,0x995649);
  for(let z=shopFront+1.6;z<layout.back;z+=bayWidth){
    for(const aisle of [-2.72,2.18]){
      box(aisle,3.04,z,1.0,.07,.23,iron);
      box(aisle,2.99,z,.92,.027,.19,0xfff6d9,0,0,0,glow);
    }
  }
  for(const bay of layout.bays){
    const {width,rows,columns,section}=bay,wet=section==='fish'||section==='plant';
    const spacing=shelfStep(bay);
    function rackBox(along,y,forward,w,h,d,color,material=surface){
      const p=bayPoint(bay,along,forward);
      box(p.x,y,p.z,w,h,d,color,0,bay.angle,0,material);
    }
    const top=bayShelfBase+spacing*rows;
    for(let row=0;row<=rows;row++)
      rackBox(0,bayShelfBase-.035+row*spacing,0,width-.05,.068,.80,wet?0x3e4644:wood);
    for(const end of [-1,1])for(const face of [-1,1]){
      rackBox(end*(width/2-.06),(top+.17)/2,face*.36,.044,top-.07,.046,iron);
      rackBox(end*(width/2-.08),1.04,0,.028,1.24,.66,wet?0x4c5a58:0x766b5b);
    }
    rackBox(0,(bayShelfBase+top)/2,-.36,width-.12,rows*spacing,.055,0x3a4845);
    if(wet){
      rackBox(0,.21,0,width-.10,.37,.76,0x3b4140);
      const cell=shelfCell(bay);
      for(let col=0;col<columns;col++){
        const along=(col-(columns-1)/2)*cell;
        rackBox(along,.20,.39,cell-.03,.31,.026,0x4c5350);
        rackBox(along,.28,.409,.13,.018,.022,0xa7a597);
        if(section==='fish')continue;
        for(let row=0;row<rows;row++){
          const y=bayShelfBase+.065+row*spacing;
          rackBox(along,y+.41,0,cell-.05,.006,.44,0x9bc4bd,water);
          rackBox(along-.385,y+.22,.234,.014,.43,.016,0xacccc6);
          rackBox(along,y+.42,.23,cell-.05,.014,.019,0xcbe6dd);
          rackBox(along,y+.54,.12,cell-.10,.021,.05,0xe1f8ec,glow);
        }
      }
    }
    if(section==='fish'){
      const {gap,base,height,depth,back,fill}=fishTankDisplay;
      const w=shelfCell(bay)-gap,front=back+depth,center=back+depth/2;
      for(let i=0;i<bay.items.length;i++){
        const {x,y}=shelfSlot(bay,i),bottom=bayShelfBase+y+base,top=bottom+height;
        rackBox(x,bottom-.014,center,w+.016,.029,depth+.016,0x292e2b);
        rackBox(x,bottom+.019,center,w-.024,.038,depth-.024,0x918473);
        rackBox(x,bottom+height*fill,center,w-.016,.006,depth-.016,0x9bc4bd,water);
        for(const end of [-1,1]){
          const edge=x+end*(w/2-.004);
          rackBox(edge,bottom+height/2,front-.003,.010,height,.011,0x8eaca5);
          rackBox(edge,bottom+height/2,back+.003,.010,height,.011,0x6e9087);
          rackBox(edge,top,center,.010,.012,depth,0xa4bdb2);
        }
        rackBox(x,top,front,w,.012,.012,0xa4bdb2);
        rackBox(x,top,back,w,.012,.012,0x6e9087);
        rackBox(x,top+.065,center,w-.15,.024,.12,iron);
        rackBox(x,top+.052,center,w-.20,.008,.065,0xe1f8ec,glow);
        rackBox(x-w*.33,bottom+.215,back+.066,.025,.38,.024,0x829f98);
        const filter=bayPoint(bay,x-w*.33,back+.066);
        add('round',filter.x,bottom+.091,filter.z,.10,.105,.10,0x303534);
      }
    }
    const signPosition=bayPoint(bay,0,.418);
    sign(bay.name,signPosition.x,top+.105,signPosition.z,width-.23,.17,bay.angle,sectionColors[section]);
  }
  const island=layout.bays.find(bay=>bay.section==='fish'&&bay.angle<0);
  if(island){
    const front=layout.bays.find(bay=>bay.section==='fish'&&bay.z===island.z&&bay.x>island.x);
    if(front){
      const x=(island.x+front.x)/2,z=island.z-island.width/2;
      clad(finishes.oak,x,.82,z,.86,1.62,.048,0x9b8b77);
      sign('CÁ NƯỚC NGỌT',x,1.47,z-.028,.76,.17,Math.PI,sectionColors.fish);
    }
  }
  // Countertop, card terminal and packing supplies in front of the owner.
  const registerZ=layout.counterZ;
  clad(finishes.oak,counter.x,.47,registerZ,counter.width-.10,.90,counter.depth,0xaa8c74);
  clad(finishes.oak,counter.x,.94,registerZ,counter.width,.075,counter.depth+.06,0xc5aa87);
  box(counter.x,.46,registerZ-.391,counter.width-.19,.62,.028,0x564961);
  sign('QUẦY TÍNH TIỀN',counter.x,.58,registerZ-.409,1.61,.255,Math.PI,sectionColors.checkout,'#fff4df');
  box(counter.x-.79,1.012,registerZ-.08,.41,.060,.29,iron);
  box(counter.x-.79,1.147,registerZ-.08,.35,.224,.068,0x384346,.16);
  box(counter.x-.79,1.150,registerZ-.123,.29,.174,.014,0x76a6a7,.16);
  box(counter.x+.72,1.021,registerZ+.08,.34,.083,.27,0x8b9c91);
  add('round',counter.x+.71,1.10,registerZ+.08,.13,.09,.13,0xe6d5ad);
  const animateOwner=shopOwner(root,counter.x,registerZ+.67);
  for(const edge of [-1,1]){
    for(const z of [4,11,18])facade(edge*42,z,5.9,3.6,1,0xd7cbb7);
  }
  for(const {geo,material,entries} of batches.values()){
    const mesh=new T.InstancedMesh(geo,material,entries.length);
    entries.forEach(([matrix,color],index)=>{mesh.setMatrixAt(index,matrix);mesh.setColorAt(index,color);});
    mesh.receiveShadow=true;mesh.castShadow=material!==glow&&material!==water;root.add(mesh);
  }
  return {animateOwner,setClimate(view){
    const wet=view.rainy?1:0;
    finishes.asphalt.roughness=.91-wet*.48;finishes.pavers.roughness=.85-wet*.33;
    finishes.asphalt.color.setScalar(1-wet*.32);finishes.pavers.color.setScalar(1-wet*.18);
    porchBulb.intensity=(1-view.light)*12;awningBulb.intensity=3+(1-view.light)*22;
    streetBulb.intensity=(1-view.light)*37;
  }};
}
