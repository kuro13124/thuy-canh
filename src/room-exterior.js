import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry,
  DoubleSide, Group, IcosahedronGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial,
  SphereGeometry, Vector3,TextureLoader,SRGBColorSpace,RepeatWrapping
} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const exteriorNames=Object.freeze({
  garden:'Vườn nhiệt đới',fields:'Đồng quê',city:'Phố',mountains:'Rừng núi'
});
const storageKey='thuy-canh.window-exterior';
export function readExterior(){
  try{
    const id=localStorage.getItem(storageKey);
    if(Object.hasOwn(exteriorNames,id))return id;
  }catch{}
  return 'garden';
}
export function saveExterior(id){
  if(!Object.hasOwn(exteriorNames,id))return false;
  try{localStorage.setItem(storageKey,id);}catch{}
  return true;
}

const up=new Vector3(0,1,0);
function landscapeMaterial(uniforms,kind){
  return new ShaderMaterial({
    side:DoubleSide,vertexColors:true,uniforms:{...uniforms,feature:{value:kind}},
    vertexShader:`varying vec3 land,landNormal,tint;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);land=world.xyz;
        landNormal=mat3(modelMatrix)*normal;tint=color;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`varying vec3 land,landNormal,tint;
      uniform float daylight,cloud,season,rain,elapsed,feature;
      uniform vec3 horizon;
      float hash(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 normal=normalize(landNormal)*(gl_FrontFacing?1.:-1.);
        vec3 light=normalize(vec3(-.43,.78,-.42));
        float directional=clamp(dot(normal,light),0.,1.);
        vec3 color=tint;
        float distanceFromEye=length(land-cameraPosition);
        vec2 surface=land.xz+land.y*vec2(.73,.24);
        float grain=hash(floor(surface*72.));
        float mottling=hash(floor(surface*7.));
        color*=.87+(grain*.17+mottling*.09)*exp(-distanceFromEye*.025);
        if(feature>.5&&feature<1.5){
          float warm=clamp(season,0.,1.);
          color=mix(color,color*vec3(2.4,.78,.42),warm*.55);
          color*=.75+.32*hash(floor(surface*23.));
        }
        if(feature>3.5)color*=.75+.32*hash(floor(surface*23.));
        color*=mix(.55+.62*directional,.76+.31*directional,cloud);
        color*=vec3(.20,.27,.43)+daylight*vec3(.84,.78,.59);
        color*=1.-rain*.14;
        if(feature>1.5&&feature<2.5){
          float ripple=sin(dot(land.xz,vec2(11.,26.))+elapsed*.75)*.5+.5;
          float fresnel=pow(1.-clamp(dot(normal,normalize(cameraPosition-land)),0.,1.),3.);
          color=mix(color,horizon*(.66+.13*ripple),.25+.49*fresnel);
          color+=pow(ripple,12.)*.09*daylight;
        }
        if(feature>2.5&&feature<3.5){
          float windowOn=step(.35,hash(floor(land.xy*6.)));
          color+=tint*vec3(1.,.68,.34)*(1.-daylight)*1.48*windowOn;
        }
        float fog=1.-exp(-distanceFromEye*(.017+cloud*.013+rain*.024));
        gl_FragColor=vec4(mix(color,horizon,fog),1.);
        #include <colorspace_fragment>
      }`
  });
}

function skyMaterial(uniforms){
  return new ShaderMaterial({
    side:DoubleSide,depthWrite:false,uniforms,
    userData:{unity:{mode:'sky'}},
    vertexShader:`varying vec3 ray;
      void main(){vec4 w=modelMatrix*vec4(position,1.);ray=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 ray;
      uniform float daylight,cloud,elapsed;uniform vec3 horizon;
      ${uniforms.skyPhoto?'uniform sampler2D skyPhoto;':''}
      float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);vec2 k=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),k.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),k.x),k.y);
      }
      void main(){
        vec3 d=normalize(ray);
        vec3 zenith=mix(vec3(.019,.036,.079),vec3(.20,.48,.81),daylight);
        vec3 sky=mix(horizon,zenith,smoothstep(-.06,.67,d.y));
        vec2 p=d.xz/(.19+max(0.,d.y))*2.+vec2(elapsed*.008,0.);
        float banks=.52*noise(p)+.29*noise(2.1*p)+.13*noise(p*4.);
        float wisps=smoothstep(.73-cloud*.55,.92-cloud*.55,banks)*smoothstep(-.025,.18,d.y);
        sky=mix(sky,mix(vec3(.043,.058,.092),vec3(.69,.75,.81),daylight),wisps*.83);
        ${uniforms.skyPhoto?`
          vec2 skyUV=vec2(atan(d.z,d.x)*.159155+.68,asin(clamp(d.y,-1.,1.))*.31831+.50);
          vec3 photo=texture2D(skyPhoto,skyUV).rgb;
          float luma=dot(photo,vec3(.2126,.7152,.0722));
          photo=mix(photo,vec3(luma*.94,luma,luma*1.04),cloud*.72);
          sky=mix(sky,photo*(1.-cloud*.25),smoothstep(.045,.40,daylight)*smoothstep(-.06,.11,d.y));
        `:''}
        if(daylight<.3){
          vec2 stars=floor(d.xy*560.);
          sky+=step(.997,hash(stars))*(1.-daylight)*smoothstep(.08,.35,d.y)*.13;
        }
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  });
}

function builder(seed){
  const batches=new Map(),color=new Color(),matrix=new Matrix4(),rot=new Quaternion(),axis=new Vector3(),pos=new Vector3(),scale=new Vector3();
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const needle=new BufferGeometry();
  const sprays=[];
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const t=i/5,bend=-.24-t*.28,reach=(1-t)*(.64-.08*Math.sin(i*2));
    sprays.push(t,bend,0,t+.36,bend-.17,side*reach,t+.13,bend+.11,side*reach*.78);
  }
  sprays.push(0,-.19,0,1.01,-.52,.02,.70,-.24,0);
  needle.setAttribute('position',new BufferAttribute(new Float32Array(sprays),3));needle.computeVertexNormals();
  const shapes={box:new BoxGeometry(1,1,1),crown:new IcosahedronGeometry(1,1),needle,
    pine:new ConeGeometry(1,1,9),pole:new CylinderGeometry(.68,1,1,7),stone:new IcosahedronGeometry(1,0)};
  function append(geom,hex,kind=0){
    const shape=geom.index?geom.toNonIndexed():geom;
    if(shape!==geom)geom.dispose();
    const count=shape.attributes.position.count,colors=new Float32Array(count*3);
    color.setHex(hex);
    for(let i=0;i<count;i++){
      const shade=.89+.22*random();
      colors[3*i]=color.r*shade;colors[3*i+1]=color.g*shade;colors[3*i+2]=color.b*shade;
    }
    shape.setAttribute('color',new BufferAttribute(colors,3));
    if(shape.hasAttribute('uv'))shape.deleteAttribute('uv');
    if(!batches.has(kind))batches.set(kind,[]);
    batches.get(kind).push(shape);
  }
  function shape(type,xyz,dimensions,color,yaw=0,kind=0){
    const geometry=shapes[type].clone();
    matrix.compose(pos.fromArray(xyz),rot.setFromAxisAngle(up,yaw),scale.fromArray(dimensions));
    geometry.applyMatrix4(matrix);append(geometry,color,kind);
  }
  function beam(a,b,radius,color){
    const start=new Vector3(...a),end=new Vector3(...b),direction=axis.subVectors(end,start);
    const length=direction.length();
    matrix.compose(pos.copy(start).lerp(end,.5),rot.setFromUnitVectors(up,direction.normalize()),scale.set(radius,length,radius));
    append(shapes.pole.clone().applyMatrix4(matrix),color);
  }
  function terrain(w,d,n,m,elevation,color,shift=0,kind=0){
    const g=new PlaneGeometry(w,d,n,m).rotateX(-Math.PI/2);
    const verts=g.attributes.position;
    for(let i=0;i<verts.count;i++){
      const x=verts.getX(i),z=verts.getZ(i)-d/2+shift;verts.setXYZ(i,x,elevation(x,z),z);
    }
    g.computeVertexNormals();append(g,color,kind);
  }
  function leaf(x,y,z,length,width,yaw,arc,color){
    const g=new BufferGeometry(),vertices=[],indices=[];
    for(let i=0;i<=7;i++){
      const t=i/7,spread=Math.pow(Math.sin(Math.PI*t),.8)*width*.5,tip=length*t;
      for(const flank of [-1,0,1])vertices.push(x+Math.cos(yaw)*tip-Math.sin(yaw)*spread*flank,
        y+Math.sin(t*Math.PI*.9)*arc-t*t*.22*length-Math.abs(flank)*spread*.27,
        z+Math.sin(yaw)*tip+Math.cos(yaw)*spread*flank);
      if(i<7)for(let k=0;k<2;k++){
        const a=i*3+k;indices.push(a,a+3,a+1,a+1,a+3,a+4);
      }
    }
    g.setAttribute('position',new BufferAttribute(new Float32Array(vertices),3));g.setIndex(indices);g.computeVertexNormals();
    append(g,color,1);
  }
  function roof(x,y,z,w,d,h,hex){
    for(const sign of [-1,1]){
      const slab=new BoxGeometry(w,.09,Math.hypot(d/2,h));
      slab.rotateX(sign*Math.atan2(h,d/2)).translate(x,y+h/2,z+sign*d/4);
      append(slab,hex);
    }
    const gable=new BufferGeometry(),verts=[];
    for(const end of [-1,1])verts.push(x+end*w*.485,y,z-d/2,x+end*w*.485,y,z+d/2,x+end*w*.485,y+h,z);
    gable.setAttribute('position',new BufferAttribute(new Float32Array(verts),3));gable.computeVertexNormals();
    append(gable,0xac927e);
    for(let i=0;i<16;i++){
      const at=x-w*.5+w*i/15;
      for(const sign of [-1,1])beam([at,y+h+.06,z],[at,y+.037,z+sign*d*.5],.028,hex);
    }
  }
  function finish(group,uniforms){
    for(const [kind,parts] of batches){
      const merged=mergeGeometries(parts);
      for(const part of parts)part.dispose();
      const model=new Mesh(merged,landscapeMaterial(uniforms,kind));
      model.name=['Địa hình và vật thể','Tán lá','Mặt nước','Ô cửa sáng','Tán thông'][kind];
      group.add(model);
    }
    for(const base of Object.values(shapes))base.dispose();
    batches.clear();
  }
  return {random,shape,beam,terrain,leaf,roof,finish};
}

function broadleaf(b,x,z,size,y=0){
  const shades=[0x315a35,0x466539,0x5c763b,0x3f6943,0x77894d];
  b.beam([x,y,z],[x+.08*size,y+size*.73,z],size*.037,0x664b36);
  for(let i=0;i<9;i++){
    const angle=i*2.39996,reach=(.14+.17*b.random())*size;
    const a=x+Math.cos(angle)*reach,c=z+Math.sin(angle)*reach,h=y+size*(.71+.17*b.random());
    if(i<5)b.beam([x,y+size*.43,z],[a,h,c],size*.012,0x684c36);
    b.shape('crown',[a,h,c],[size*.23,size*.18,size*.24],shades[i%5],angle,1);
    for(let j=0;j<7;j++){
      const azimuth=j*2.4+i*1.1,spread=size*(.15+.105*b.random());
      const px=a+Math.sin(azimuth)*spread,pz=c+Math.cos(azimuth)*spread,py=h+size*(b.random()-.42)*.23;
      const leafSize=size*(.05+b.random()*.05);
      b.shape('needle',[px,py,pz],[leafSize*2.1,leafSize,leafSize*1.55],shades[(j+i+2)%5],azimuth,1);
    }
  }
}
function palms(b,x,z,height){
  b.beam([x,-.13,z],[x+.17,height,z+.14],height*.029,0x84816a);
  for(let i=0;i<9;i++)b.leaf(x+.17,height-i%3*.08,z+.14,height*(.53+.13*b.random()),height*.14,i*2.39996,.42,
    [0x466838,0x5e8137,0x648d43][i%3]);
}
function evergreen(b,x,y,z,h){
  b.beam([x,y,z],[x,y+h*.65,z],h*.025,0x5b4534);
  for(let i=0;i<6;i++){
    const width=h*(.25-i*.031),height=y+h*(.34+i*.108);
    b.shape('pine',[x+.019*h*Math.sin(i),height,z],[width*.68,h*.28,width*.63],
      [0x285343,0x326551,0x366a58][i%3],i*.7,4);
    for(let j=0;j<(z>-13?7:4);j++){
      const ray=j*2.39996+i*.72,length=width*(.90+.25*b.random());
      b.shape('needle',[x,height+h*.048,z],[length,h*.21,length*.65],
        [0x264b39,0x3c6955,0x47765b][j%3],ray,4);
    }
  }
}
function house(b,x,y,z,w,d,h,brick){
  b.shape('box',[x,y+h/2,z],[w,h,d],brick);
  b.roof(x,y+h,z,w+.35,d+.38,h*.45,0x864f3e);
  for(const side of [-1,1]){
    b.shape('box',[x+side*w*.29,y+h*.58,z+d/2+.014],[w*.18,h*.33,.03],0xf2ddaa,0,3);
    b.shape('box',[x+side*w*.29,y+h*.58,z+d/2+.04],[.052,h*.34,.048],0x4b503f);
  }
  b.shape('box',[x,y+h*.35,z+d/2+.031],[w*.21,h*.68,.06],0x79584a);
}

function garden(b){
  b.terrain(48,39,32,26,(x,z)=>-.12+.055*Math.sin(x*2+z*.4),0x7c8654);
  for(let i=0;i<20;i++){
    const z=-.7-i*.49,x=-.95+Math.sin(i*.31)*.66;
    b.shape('box',[x,-.045,z],[.94,.085,.42],i%3?0xb8b7a6:0xaaa996,.05*Math.sin(i));
    for(const side of [-1,1]){
      const a=x+side*(1.11+.55*b.random());
      for(let k=0;k<3;k++)b.leaf(a,-.04,z,.24+b.random()*.42,.1,k*2.39,.2,0x587646);
      if(i%3===0)b.shape('stone',[a,-.064,z],[.25,.20,.29],0xa39c89,i);
    }
  }
  for(const [x,z,h] of [[-2.55,-3.3,3.4],[1.74,-6.2,4.5],[-4.3,-8.5,5.4],[3.9,-3.4,4.1]])palms(b,x,z,h);
  for(let i=0;i<23;i++){
    const x=(i%11-5)*2.1+b.random()*.82,z=-7-Math.floor(i/11)*4.1-b.random()*2.4;
    broadleaf(b,x,z,2+3.2*b.random(),-.12);
  }
  b.shape('box',[1.55,.13,-3.5],[1.9,.31,.93],0x766f59);
  b.shape('box',[1.55,.285,-3.5],[1.78,.03,.84],0x544c36);
  for(let i=0;i<11;i++)for(let j=0;j<5;j++)
    b.leaf(.81+i*.14,.28,-3.5+.49*(b.random()-.5),.27+b.random()*.23,.13,j*2.39,.32,0x47754d);
  for(const x of [-2.3,.38]){
    b.beam([x,-.13,-5.2],[x,2.33,-5.2],.07,0x8b694b);
    b.beam([x,-.13,-7.0],[x,2.33,-7.0],.07,0x86644a);
  }
  for(let i=0;i<9;i++)b.beam([-2.4+i*.36,2.32,-7.15],[-2.4+i*.36,2.32,-5.04],.041,0x9a7954);
}

function fields(b){
  const step=z=>z>-6?-.12:z>-12?-.40:z>-19?-.73:-1.02;
  b.terrain(63,39,26,39,(x,z)=>step(z)+.14*Math.cos(x*.19),0x7d884b);
  for(let tier=0;tier<3;tier++){
    const z=-4.8-tier*6.15,y=step(z)+.16;
    b.shape('box',[0,y,z-1],[44,.042,3.9],0x68795c,0,2);
    b.shape('box',[0,y+.09,z+1],[45,.16,.30],0x8b875a);
    for(let i=0;i<76;i++){
      const x=(i%19-9)*1.5,z0=z+.5-Math.floor(i/19)*.90;
      for(let j=0;j<4;j++)b.leaf(x+j*.23,y+.02,z0,.22,.036,j*2.25,.25,0x66863e);
    }
  }
  b.shape('box',[-1.18,-.07,-1.72],[1.35,.10,3.10],0xc0a684,.16);
  house(b,2.4,-.2,-9.3,2.8,2.2,1.65,0xd3c1a0);
  house(b,-4.4,-.35,-14.4,2.4,2.15,1.45,0xd9c8a6);
  for(let i=0;i<9;i++)broadleaf(b,(i-4)*3.8,-16-b.random()*8,3+b.random()*2,-.68);
  b.terrain(77,31,34,20,(x,z)=>1.3+Math.sin(x*.17+z*.08)*2.1+Math.cos(x*.30-z*.16)*2.6,0x698266,-22);
}

function city(b){
  b.terrain(55,50,2,2,()=>-.15,0x817f73);
  b.shape('box',[0,-.105,-7.3],[65,.055,5.6],0x5b6061);
  b.shape('box',[0,-.032,-2.30],[65,.11,2.3],0xa9a7a0);
  b.shape('box',[0,-.032,-11.2],[65,.11,1.8],0xa9a7a0);
  for(let i=0;i<22;i++){
    b.shape('box',[(i-10)*2.9,-.073,-7.35],[1.63,.008,.075],0xdccfac);
    b.shape('box',[(i-10)*2.9,.028,-2.30],[.009,.009,2.22],0x797c75);
  }
  for(let i=0;i<20;i++){
    const distant=i>=9,x=(i%(distant?11:9)-(distant?5:4))*(distant?4.2:3.3),z=distant?-19-b.random()*12:-12.4-b.random()*2.7;
    const floors=distant?5+Math.floor(b.random()*9):2+Math.floor(b.random()*5),h=floors*1.30,w=2.66+b.random()*.32,depth=2.1+b.random()*1.6;
    const face=z+depth/2+.016,finish=[0xc2afa2,0x94a9aa,0xae9183,0xddd5c0,0x829097][i%5];
    b.shape('box',[x,h/2-.10,z],[w,h,depth],finish);
    b.shape('box',[x,h+.04,z],[w+.14,.22,depth+.16],0x6b6b63);
    if(i%3===0)b.shape('box',[x+.35,h+.24,z],[w*.48,.37,depth*.47],0xb5b7af);
    for(let level=0;level<floors;level++){
      const height=.72+level*1.30;
      for(let cell=0;cell<3;cell++){
        const at=x+(cell-1)*w*.26,lit=(i+cell+level)%4===0;
        b.shape('box',[at,height,face],[w*.19,.68,.037],0x43575b);
        b.shape('box',[at,height,face+.026],[w*.15,.54,.015],lit?0xc4ad78:0x72989e,0,lit?3:0);
        if(!distant&&level>0&&cell===1)b.shape('box',[at,height-.42,face+.16],[w*.28,.08,.44],0x7e857e);
      }
    }
  }
  for(const x of [-5.1,-2.3,2.5,6.2])broadleaf(b,x,-3.72,2.1);
  for(const x of [-5.3,3.6]){
    b.beam([x,-.1,-4.44],[x,2.55,-4.44],.043,0x4c595e);
    b.shape('box',[x,2.59,-4.53],[.29,.09,.30],0xede0b1,0,3);
  }
}

function mountains(b){
  const bank=(x,z)=>-.24+Math.sin(x*.48+z*.41)*.24+Math.cos(x*.37-z*.4)*.30;
  b.terrain(54,30,64,43,bank,0x65816b);
  const ridge=(x,z)=>2+3.8*Math.cos(x*.20+z*.105)**2+3.1*Math.sin(x*.31-z*.18)**2+.64*Math.sin(z*1.7+x*1.6);
  b.terrain(82,45,64,36,ridge,0x65796f,-15);
  b.terrain(79,14,73,18,(x,z)=>ridge(x,z)+3.4+Math.cos(x*.41)*1.1,0x8a9992,-33);
  b.terrain(50,10,6,3,()=>-.065,0x3b817f,-3.9,2);
  for(let i=0;i<54;i++){
    const x=(i%15-7)*1.98+b.random(),z=-1.25-Math.floor(i/15)*4.6-b.random()*2;
    if(x>-3.2&&x<4.8&&z>-15)continue;
    evergreen(b,x,bank(x,z)-.04,z,1.7+b.random()*3.7);
  }
  for(let i=0;i<24;i++){
    const x=(i%10-5)*4.2+b.random(),z=-18-Math.floor(i/10)*4.5-b.random()*3;
    evergreen(b,x,ridge(x,z)-.075,z,1.4+b.random()*2.1);
  }
  for(let i=0;i<11;i++){
    const x=(i-5)*.7,z=-2.6+.31*Math.sin(i);
    b.shape('stone',[x,bank(x,z),z],[.31+b.random()*.39,.19+b.random()*.26,.37],0x8a8b80,i);
  }
}

const scenery={garden,fields,city,mountains};
export function mountExterior(skyImage=null){
  const group=new Group();group.name='Cảnh ngoài cửa sổ';
  const horizon={value:new Color(0xa6bcc2)},uniforms={
    horizon,daylight:{value:1},cloud:{value:.15},season:{value:0},rain:{value:0},elapsed:{value:0}
  };
  if(skyImage){
    const map=new TextureLoader().load(skyImage);map.colorSpace=SRGBColorSpace;map.wrapS=RepeatWrapping;
    uniforms.skyPhoto={value:map};
  }
  const sky=new Mesh(new SphereGeometry(78,24,12),skyMaterial(uniforms));
  if(uniforms.skyPhoto)sky.material.addEventListener('dispose',()=>uniforms.skyPhoto.value.dispose());
  sky.renderOrder=-5;group.add(sky);
  const landscape=new Group();group.add(landscape);
  let selected=null;
  function setEnvironment(id){
    const next=Object.hasOwn(scenery,id)?id:'garden';
    if(selected===next)return;
    for(const mesh of [...landscape.children]){
      mesh.geometry.dispose();mesh.material.dispose();mesh.removeFromParent();
    }
    const b=builder(62885+next.length*149);
    scenery[next](b);b.finish(landscape,uniforms);
    landscape.name=exteriorNames[next];selected=next;
  }
  const fogDay=new Color(),fogNight=new Color(0x24334f);
  function setClimate(view){
    const light=view.light,cloud=view.cloud;
    uniforms.daylight.value=light;
    uniforms.cloud.value=cloud;
    uniforms.rain.value=Number(view.rainy);
    uniforms.season.value=view.season==='autumn'?1:view.season==='winter'?.55:0;
    horizon.value.copy(fogNight).lerp(fogDay.setHex(view.rainy?0x80949e:0xa6bdc5),light);
  }
  return {group,setEnvironment,setClimate,step(dt){uniforms.elapsed.value=(uniforms.elapsed.value+dt)%2048;}};
}
